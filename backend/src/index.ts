import Fastify from 'fastify'
import fastifyCors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifyRateLimit from '@fastify/rate-limit'
import { Server as SocketIOServer } from 'socket.io'
import dotenv from 'dotenv'
import { prisma } from './models/prisma'
import { redis } from './models/redis'
import { authRoutes } from './routes/auth'
import { userRoutes } from './routes/user'
import { rankRoutes } from './routes/rank'
import { registerSocketHandlers } from './socket'
import { initRooms } from './services/roomService'

dotenv.config()

const PORT = Number(process.env.PORT) || 3001

async function bootstrap() {
  const app = Fastify({
    logger: false,  // 关闭 pino 日志避免乱码
  })

  // 插件
  await app.register(fastifyCors, {
    origin: true,
    credentials: true,
  })

  await app.register(fastifyJwt, {
    secret: process.env.JWT_SECRET || 'gomoku-secret',
    sign: { expiresIn: '30d' },
  })

  await app.register(fastifyRateLimit, {
    max: 200,
    timeWindow: '1 minute',
  })

  // 路由
  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(userRoutes, { prefix: '/api/user' })
  await app.register(rankRoutes, { prefix: '/api/rank' })

  app.get('/health', async () => ({ status: 'ok', time: new Date().toISOString() }))

  // 先启动 Fastify（占用端口）
  await app.listen({ port: PORT, host: '0.0.0.0' })
  console.log(`Server running at http://localhost:${PORT}`)

  // 将 Socket.io 附加到 Fastify 的内置 HTTP server
  const io = new SocketIOServer(app.server, {
    cors: { origin: true, credentials: true },
    pingTimeout: 10000,
    pingInterval: 5000,
    transports: ['websocket', 'polling'],
  })

  registerSocketHandlers(io)
  console.log('Socket.io ready')

  // Redis 就绪后初始化 50 个房间
  if (redis.status === 'ready') {
    await initRooms()
  } else {
    redis.once('ready', () => initRooms())
  }

  // 优雅关闭
  const shutdown = async () => {
    await prisma.$disconnect()
    redis.disconnect()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

bootstrap().catch(err => {
  console.error('Start failed:', err)
  process.exit(1)
})
