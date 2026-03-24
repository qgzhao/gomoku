import { FastifyInstance } from 'fastify'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../models/prisma'

export async function authRoutes(app: FastifyInstance) {
  // 注册（无短信验证，仅校验格式与唯一性）
  app.post('/register', async (req, reply) => {
    const schema = z.object({
      phone:    z.string().regex(/^1[3-9]\d{9}$/, '手机号格式错误'),
      nickname: z.string().min(2, '昵称至少2个字符').max(20, '昵称最多20个字符'),
      password: z.string().min(6, '密码至少6位').max(32),
    })
    const result = schema.safeParse(req.body)
    if (!result.success) return reply.code(400).send({ error: result.error.errors[0].message })

    const { phone, nickname, password } = result.data

    const exists = await prisma.user.findUnique({ where: { phone } })
    if (exists) return reply.code(409).send({ error: '该手机号已注册' })

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await prisma.user.create({
      data: { phone, nickname, passwordHash },
    })

    const token = app.jwt.sign({ id: String(user.id), phone: user.phone })
    return { token, user: sanitizeUser(user) }
  })

  // 登录（手机号 + 密码）
  app.post('/login', async (req, reply) => {
    const schema = z.object({
      phone:    z.string().regex(/^1[3-9]\d{9}$/, '手机号格式错误'),
      password: z.string(),
    })
    const result = schema.safeParse(req.body)
    if (!result.success) return reply.code(400).send({ error: result.error.errors[0].message })

    const { phone, password } = result.data
    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user) return reply.code(401).send({ error: '手机号或密码错误' })

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) return reply.code(401).send({ error: '手机号或密码错误' })

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })

    const token = app.jwt.sign({ id: String(user.id), phone: user.phone })
    return { token, user: sanitizeUser(user) }
  })
}

function sanitizeUser(user: any) {
  const { passwordHash, ...safe } = user
  return { ...safe, id: String(safe.id) }
}
