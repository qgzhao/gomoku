import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../models/prisma'
import { authenticate } from '../middleware/auth'
import { getRankName } from '../utils/rank'

export async function userRoutes(app: FastifyInstance) {
  // 获取自己的信息
  app.get('/me', { preHandler: authenticate }, async (req) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: BigInt(req.user.id) },
      select: {
        id: true, phone: true, nickname: true, avatar: true,
        score: true, rank: true,
        winCount: true, loseCount: true, drawCount: true, streakWin: true,
        createdAt: true, lastLoginAt: true,
      },
    })
    return { ...user, id: String(user.id), rankName: getRankName(user.rank) }
  })

  // 修改昵称/头像
  app.patch('/me', { preHandler: authenticate }, async (req, reply) => {
    const schema = z.object({
      nickname: z.string().min(2).max(20).optional(),
      avatar:   z.string().url().optional(),
    })
    const result = schema.safeParse(req.body)
    if (!result.success) return reply.code(400).send({ error: result.error.errors[0].message })

    const user = await prisma.user.update({
      where: { id: BigInt(req.user.id) },
      data: result.data,
    })
    return { ...user, id: String(user.id), rankName: getRankName(user.rank) }
  })

  // 获取对局记录
  app.get('/me/records', { preHandler: authenticate }, async (req) => {
    const schema = z.object({
      page:  z.coerce.number().min(1).default(1),
      limit: z.coerce.number().min(1).max(50).default(20),
    })
    const query = schema.parse(req.query)
    const userId = BigInt(req.user.id)
    const skip = (query.page - 1) * query.limit

    const [records, total] = await prisma.$transaction([
      prisma.gameRecord.findMany({
        where: { OR: [{ blackId: userId }, { whiteId: userId }] },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          blackPlayer: { select: { id: true, nickname: true, avatar: true, rank: true } },
          whitePlayer: { select: { id: true, nickname: true, avatar: true, rank: true } },
        },
      }),
      prisma.gameRecord.count({
        where: { OR: [{ blackId: userId }, { whiteId: userId }] },
      }),
    ])

    return {
      records: records.map(r => ({
        ...r,
        id: String(r.id),
        blackId: String(r.blackId),
        whiteId: String(r.whiteId),
        winnerId: r.winnerId ? String(r.winnerId) : null,
        blackPlayer: { ...r.blackPlayer, id: String(r.blackPlayer.id) },
        whitePlayer: { ...r.whitePlayer, id: String(r.whitePlayer.id) },
      })),
      pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    }
  })

  // 获取段位历史
  app.get('/me/rank-history', { preHandler: authenticate }, async (req) => {
    const records = await prisma.rankHistory.findMany({
      where: { userId: BigInt(req.user.id) },
      orderBy: { changedAt: 'desc' },
      take: 20,
    })
    return records.map(r => ({ ...r, id: String(r.id), userId: String(r.userId) }))
  })
}
