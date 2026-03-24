import { redis, Keys } from '../models/redis'
import { getRankByScore } from '../utils/rank'

export interface MatchEntry {
  userId: string
  socketId: string
  score: number
  rank: number
  nickname: string
  avatar: string | null
  joinedAt: number
}

const MATCH_TIMEOUT_MS = 60000  // 60秒超时

// 加入匹配队列
export async function joinMatchQueue(entry: MatchEntry): Promise<void> {
  const key = Keys.matchQueue(entry.rank)
  // 用 LPUSH 存入，值为 JSON 字符串
  await redis.lpush(key, JSON.stringify(entry))
}

// 尝试匹配（当前段位 ± 1 搜索）
export async function tryMatch(rank: number): Promise<[MatchEntry, MatchEntry] | null> {
  const ranks = [rank, rank - 1, rank + 1].filter(r => r >= 1 && r <= 10)

  for (const r of ranks) {
    const key = Keys.matchQueue(r)
    const len = await redis.llen(key)
    if (len >= 2) {
      // 使用 lpop 两次替代 lmpop（ioredis 兼容性更好）
      const rawA = await redis.lpop(key)
      const rawB = await redis.lpop(key)
      if (rawA && rawB) {
        const entryA: MatchEntry = JSON.parse(rawA)
        const entryB: MatchEntry = JSON.parse(rawB)
        const now = Date.now()
        if (now - entryA.joinedAt > MATCH_TIMEOUT_MS || now - entryB.joinedAt > MATCH_TIMEOUT_MS) {
          if (now - entryA.joinedAt <= MATCH_TIMEOUT_MS) await joinMatchQueue(entryA)
          if (now - entryB.joinedAt <= MATCH_TIMEOUT_MS) await joinMatchQueue(entryB)
          return null
        }
        return [entryA, entryB]
      }
    }
  }

  // 不同段位也没有，再扩大搜索（超时 30s 后 ±2 段）
  return null
}

// 取消匹配
export async function cancelMatchQueue(userId: string, rank: number): Promise<void> {
  // 遍历相邻段位队列，移除该用户
  const ranks = [rank - 1, rank, rank + 1].filter(r => r >= 1 && r <= 10)
  for (const r of ranks) {
    const key = Keys.matchQueue(r)
    const items = await redis.lrange(key, 0, -1)
    for (const item of items) {
      const entry: MatchEntry = JSON.parse(item)
      if (entry.userId === userId) {
        await redis.lrem(key, 1, item)
      }
    }
  }
}

// 查找空闲房间
export async function findFreeRoom(): Promise<string | null> {
  const { getAllRooms } = await import('./roomService')
  const rooms = await getAllRooms()
  const free = rooms.find(r => r.status === 'waiting' && !r.black && !r.white)
  return free?.id ?? null
}
