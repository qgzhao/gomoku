import { FastifyInstance } from 'fastify'
import { prisma } from '../models/prisma'
import { getRankName } from '../utils/rank'

export async function rankRoutes(app: FastifyInstance) {
  // 全服积分榜 Top 100
  app.get('/leaderboard', async (req) => {
    const users = await prisma.user.findMany({
      orderBy: [{ score: 'desc' }, { winCount: 'desc' }],
      take: 100,
      select: {
        id: true, nickname: true, avatar: true,
        score: true, rank: true,
        winCount: true, loseCount: true,
      },
    })
    return users.map((u, i) => ({
      position: i + 1,
      ...u,
      id: String(u.id),
      rankName: getRankName(u.rank),
      winRate: u.winCount + u.loseCount > 0
        ? Math.round(u.winCount / (u.winCount + u.loseCount) * 100)
        : 0,
    }))
  })

  // 按段位榜单
  app.get('/by-rank/:rank', async (req) => {
    const { rank } = req.params as { rank: string }
    const rankNum = parseInt(rank)
    if (isNaN(rankNum) || rankNum < 1 || rankNum > 10) {
      return { error: '段位参数无效' }
    }

    const users = await prisma.user.findMany({
      where: { rank: rankNum },
      orderBy: { score: 'desc' },
      take: 50,
      select: { id: true, nickname: true, avatar: true, score: true, winCount: true, loseCount: true },
    })
    return users.map((u, i) => ({
      position: i + 1,
      ...u,
      id: String(u.id),
      rankName: getRankName(rankNum),
    }))
  })
}
