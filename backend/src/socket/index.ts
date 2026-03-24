import { Server, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { prisma } from '../models/prisma'
import { redis, Keys } from '../models/redis'
import {
  getRoom, saveRoom, getAllRooms, joinRoomAsPlayer,
  joinRoomAsSpectator, leaveRoom, startGame, resetRoom,
} from '../services/roomService'
import { handleMove, settleGame } from '../services/gameService'
import { joinMatchQueue, cancelMatchQueue, tryMatch, findFreeRoom } from '../services/matchService'

interface AuthPayload { id: string; phone: string }

// Socket 认证中间件
async function authenticateSocket(socket: Socket): Promise<AuthPayload | null> {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1]
  if (!token) return null
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'gomoku-secret') as AuthPayload
  } catch {
    return null
  }
}

export function registerSocketHandlers(io: Server) {
  // 全局认证中间件
  io.use(async (socket, next) => {
    const payload = await authenticateSocket(socket)
    if (!payload) return next(new Error('Unauthorized'))
    ;(socket as any).user = payload
    next()
  })

  io.on('connection', async (socket) => {
    const user = (socket as any).user as AuthPayload

    // 记录在线用户
    await redis.sadd(Keys.onlineUsers(), user.id)
    await redis.set(Keys.userSocket(user.id), socket.id)

    console.log(`🟢 User ${user.id} connected [${socket.id}]`)

    // ────────────────────────────────────────────────────────
    //  房间大厅
    // ────────────────────────────────────────────────────────

    // 获取房间列表
    socket.on('room:list', async () => {
      const rooms = await getAllRooms()
      socket.emit('room:list', rooms.map(sanitizeRoom))
    })

    // 加入房间（玩家）
    socket.on('room:join', async ({ roomId, asSpectator = false }: { roomId: string; asSpectator?: boolean }) => {
      const userInfo = await prisma.user.findUnique({
        where: { id: BigInt(user.id) },
        select: { id: true, nickname: true, avatar: true, rank: true, score: true },
      })
      if (!userInfo) return

      const player = {
        userId: String(userInfo.id),
        nickname: userInfo.nickname,
        avatar: userInfo.avatar,
        rank: userInfo.rank,
        score: userInfo.score,
        socketId: socket.id,
      }

      // 离开旧房间
      const currentRoom = await getCurrentRoom(socket.id)
      if (currentRoom && currentRoom !== roomId) {
        await handleLeaveRoom(io, socket, currentRoom, user.id)
      }

      socket.join(roomId)

      if (asSpectator) {
        const result = await joinRoomAsSpectator(roomId, socket.id)
        if (result.success && result.room) {
          socket.emit('room:joined', { roomId, role: 'spectator', room: sanitizeRoom(result.room) })
          io.to(roomId).emit('room:updated', sanitizeRoom(result.room))
        }
        return
      }

      const result = await joinRoomAsPlayer(roomId, player)
      if (!result.success) {
        // 房间已满，自动转为观战
        const specResult = await joinRoomAsSpectator(roomId, socket.id)
        if (specResult.success && specResult.room) {
          socket.emit('room:joined', { roomId, role: 'spectator', room: sanitizeRoom(specResult.room) })
        }
        return
      }

      const room = await getRoom(roomId)
      if (!room) return

      socket.emit('room:joined', { roomId, role: 'player', color: result.color, room: sanitizeRoom(room) })
      io.to(roomId).emit('room:updated', sanitizeRoom(room))

      // 双方就位，自动开始游戏
      if (room.black && room.white && room.status === 'waiting') {
        const started = await startGame(roomId)
        if (started) {
          io.to(roomId).emit('game:start', {
            board:       started.board,
            black:       started.black,
            white:       started.white,
            currentTurn: started.currentTurn,
          })
          scheduleTimeout(io, roomId, 'black')
        }
      }
    })

    // 离开房间
    socket.on('room:leave', async ({ roomId }: { roomId: string }) => {
      await handleLeaveRoom(io, socket, roomId, user.id)
    })

    // ────────────────────────────────────────────────────────
    //  游戏对局
    // ────────────────────────────────────────────────────────

    // 落子
    socket.on('game:move', async ({ roomId, x, y }: { roomId: string; x: number; y: number }) => {
      const room = await getRoom(roomId)
      if (!room) return

      // 确认是本方落子
      const color = room.black?.socketId === socket.id ? 'black'
                  : room.white?.socketId === socket.id ? 'white'
                  : null
      if (!color) return socket.emit('game:error', '你不是该房间玩家')

      const result = await handleMove(room, x, y, color)
      if (!result.valid) return socket.emit('game:error', result.error)

      // 取消超时计时器，保存棋盘
      await redis.del(Keys.gameTimeout(roomId, color))
      await saveRoom(room)

      // 广播落子
      io.to(roomId).emit('game:moved', {
        x, y, color,
        nextTurn: room.currentTurn,
        movesCount: room.moves.length,
      })

      if (result.winningCells) {
        // 有人赢了
        room.status = 'finished'
        await saveRoom(room)

        const settled = await settleGame(room, 'normal', color, result.winningCells)
        io.to(roomId).emit('game:end', { ...settled, roomId })

        setTimeout(() => resetRoom(roomId), 10000)
      } else if (result.isDraw) {
        // 平局
        room.status = 'finished'
        await saveRoom(room)

        const settled = await settleGame(room, 'draw', null, null)
        io.to(roomId).emit('game:end', { ...settled, roomId })

        setTimeout(() => resetRoom(roomId), 10000)
      } else {
        // 继续，设置下一方超时计时
        scheduleTimeout(io, roomId, room.currentTurn as 'black' | 'white')
      }
    })

    // 认输
    socket.on('game:surrender', async ({ roomId }: { roomId: string }) => {
      const room = await getRoom(roomId)
      if (!room || room.status !== 'playing') return

      const color = room.black?.socketId === socket.id ? 'black'
                  : room.white?.socketId === socket.id ? 'white'
                  : null
      if (!color) return

      const winnerColor = color === 'black' ? 'white' : 'black'
      room.status = 'finished'
      await saveRoom(room)

      const settled = await settleGame(room, 'surrender', winnerColor, null)
      io.to(roomId).emit('game:end', { ...settled, roomId, surrenderedBy: color })

      setTimeout(() => resetRoom(roomId), 10000)
    })

    // 求和
    socket.on('game:requestDraw', async ({ roomId }: { roomId: string }) => {
      const room = await getRoom(roomId)
      if (!room || room.status !== 'playing') return

      const color = room.black?.socketId === socket.id ? 'black'
                  : room.white?.socketId === socket.id ? 'white'
                  : null
      if (!color) return

      const opponentSocketId = color === 'black' ? room.white?.socketId : room.black?.socketId
      if (opponentSocketId) {
        io.to(opponentSocketId).emit('game:drawRequest', { from: color })
      }
    })

    // 接受和棋
    socket.on('game:acceptDraw', async ({ roomId }: { roomId: string }) => {
      const room = await getRoom(roomId)
      if (!room || room.status !== 'playing') return

      room.status = 'finished'
      await saveRoom(room)

      const settled = await settleGame(room, 'draw', null, null)
      io.to(roomId).emit('game:end', { ...settled, roomId })

      setTimeout(() => resetRoom(roomId), 10000)
    })

    // 拒绝和棋
    socket.on('game:rejectDraw', async ({ roomId }: { roomId: string }) => {
      const room = await getRoom(roomId)
      if (!room) return
      const color = room.black?.socketId === socket.id ? 'black'
                  : room.white?.socketId === socket.id ? 'white'
                  : null
      if (!color) return
      const opponentSocketId = color === 'black' ? room.white?.socketId : room.black?.socketId
      if (opponentSocketId) {
        io.to(opponentSocketId).emit('game:drawRejected')
      }
    })

    // ────────────────────────────────────────────────────────
    //  自动匹配
    // ────────────────────────────────────────────────────────

    socket.on('match:join', async () => {
      const userInfo = await prisma.user.findUnique({
        where: { id: BigInt(user.id) },
        select: { id: true, nickname: true, avatar: true, rank: true, score: true },
      })
      if (!userInfo) return

      const entry = {
        userId:   String(userInfo.id),
        socketId: socket.id,
        score:    userInfo.score,
        rank:     userInfo.rank,
        nickname: userInfo.nickname,
        avatar:   userInfo.avatar,
        joinedAt: Date.now(),
      }

      await joinMatchQueue(entry)
      socket.emit('match:searching')

      // 尝试立即匹配
      const matched = await tryMatch(userInfo.rank)
      if (matched) {
        const [a, b] = matched
        const roomId = await findFreeRoom()
        if (!roomId) {
          // 没有空房间，重新入队
          await joinMatchQueue(a)
          await joinMatchQueue(b)
          return
        }

        const socketA = io.sockets.sockets.get(a.socketId)
        const socketB = io.sockets.sockets.get(b.socketId)

        if (!socketA || !socketB) return

        // 通知双方
        socketA.emit('match:found', { roomId, opponent: { nickname: b.nickname, avatar: b.avatar, rank: b.rank } })
        socketB.emit('match:found', { roomId, opponent: { nickname: a.nickname, avatar: a.avatar, rank: a.rank } })
      }
    })

    socket.on('match:cancel', async () => {
      const userInfo = await prisma.user.findUnique({
        where: { id: BigInt(user.id) },
        select: { rank: true },
      })
      if (userInfo) await cancelMatchQueue(user.id, userInfo.rank)
      socket.emit('match:cancelled')
    })

    // ────────────────────────────────────────────────────────
    //  断线处理
    // ────────────────────────────────────────────────────────

    socket.on('disconnect', async () => {
      console.log(`🔴 User ${user.id} disconnected [${socket.id}]`)

      await redis.srem(Keys.onlineUsers(), user.id)
      await redis.del(Keys.userSocket(user.id))

      // 尝试从匹配队列移除
      const userInfo = await prisma.user.findUnique({ where: { id: BigInt(user.id) }, select: { rank: true } })
      if (userInfo) await cancelMatchQueue(user.id, userInfo.rank)

      // 通知所在房间
      const rooms = await getAllRooms()
      for (const room of rooms) {
        if (
          room.black?.socketId === socket.id ||
          room.white?.socketId === socket.id ||
          room.spectators.includes(socket.id)
        ) {
          if (room.status === 'playing' && (room.black?.socketId === socket.id || room.white?.socketId === socket.id)) {
            // 对局中断线，给 30s 重连机会
            const color = room.black?.socketId === socket.id ? 'black' : 'white'
            io.to(room.id).emit('game:playerDisconnected', { color, reconnectTimeout: 30 })
            // 30s 后若未重连，判负
            setTimeout(async () => {
              const r = await getRoom(room.id)
              if (r && r.status === 'playing') {
                const winnerColor = color === 'black' ? 'white' : 'black'
                r.status = 'finished'
                await saveRoom(r)
                const settled = await settleGame(r, 'timeout', winnerColor, null)
                io.to(room.id).emit('game:end', { ...settled, roomId: room.id })
                setTimeout(() => resetRoom(room.id), 10000)
              }
            }, 30000)
          } else {
            await handleLeaveRoom(io, socket, room.id, user.id)
          }
        }
      }
    })
  })
}

// ────────────────────────────────────────────────────────────
//  工具函数
// ────────────────────────────────────────────────────────────

function sanitizeRoom(room: any) {
  // 不传输棋盘数据给大厅列表（仅对战时传）
  const { board, moves, ...rest } = room
  return rest
}

async function handleLeaveRoom(io: Server, socket: Socket, roomId: string, userId: string) {
  const updated = await leaveRoom(roomId, socket.id)
  socket.leave(roomId)
  if (updated) {
    io.to(roomId).emit('room:updated', sanitizeRoom(updated))
  }
}

async function getCurrentRoom(socketId: string): Promise<string | null> {
  const rooms = await getAllRooms()
  for (const room of rooms) {
    if (
      room.black?.socketId === socketId ||
      room.white?.socketId === socketId ||
      room.spectators.includes(socketId)
    ) {
      return room.id
    }
  }
  return null
}

// 超时计时器（服务端用 Redis TTL 实现，到期后判负）
function scheduleTimeout(io: Server, roomId: string, color: 'black' | 'white') {
  // 在 Redis 设置 TTL key，到期后通过轮询检测（简化实现）
  // 生产环境可用 Redis keyspace notifications 实现精确回调
  redis.setex(Keys.gameTimeout(roomId, color), 120, '1')

  // 警告：剩余 30 秒
  setTimeout(async () => {
    const key = Keys.gameTimeout(roomId, color)
    const exists = await redis.exists(key)
    if (exists) {
      io.to(roomId).emit('game:timeout:warning', { color, secondsLeft: 30 })
    }
  }, 90 * 1000)

  // 超时判负
  setTimeout(async () => {
    const key = Keys.gameTimeout(roomId, color)
    const exists = await redis.exists(key)
    if (exists) {
      await redis.del(key)
      const room = await getRoom(roomId)
      if (room && room.status === 'playing' && room.currentTurn === color) {
        const winnerColor = color === 'black' ? 'white' : 'black'
        room.status = 'finished'
        await saveRoom(room)
        const settled = await settleGame(room, 'timeout', winnerColor, null)
        io.to(roomId).emit('game:end', { ...settled, roomId })
        setTimeout(() => resetRoom(roomId), 10000)
      }
    }
  }, 120 * 1000)
}
