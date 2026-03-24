import { prisma } from '../models/prisma'
import { redis, Keys } from '../models/redis'
import { RoomData } from './roomService'
import { calculateScore, getRankByScore } from '../utils/rank'
import { checkWin, isBoardFull } from '../utils/gomoku'

export interface GameEndResult {
  winnerId: string | null
  loserId: string | null
  endReason: 'normal' | 'surrender' | 'timeout' | 'draw'
  winnerColor: 'black' | 'white' | null
  winningCells: [number, number][] | null
  blackScoreChange: number
  whiteScoreChange: number
  blackNewScore: number
  whiteNewScore: number
  blackNewRank: number
  whiteNewRank: number
  blackRankChanged: boolean
  whiteRankChanged: boolean
}

// 落子处理
export async function handleMove(
  room: RoomData,
  x: number,
  y: number,
  color: 'black' | 'white',
): Promise<{ valid: boolean; winningCells?: [number, number][]; isDraw?: boolean; error?: string }> {
  if (room.status !== 'playing') return { valid: false, error: '游戏未开始' }
  if (room.currentTurn !== color)  return { valid: false, error: '还没到你落子' }

  if (x < 0 || x >= 15 || y < 0 || y >= 15) return { valid: false, error: '坐标越界' }
  if (room.board[y][x] !== 0) return { valid: false, error: '该位置已有棋子' }

  const colorNum = color === 'black' ? 1 : 2
  room.board[y][x] = colorNum

  room.moves.push({ x, y, color: colorNum as 1 | 2, timestamp: Date.now() })
  room.currentTurn = color === 'black' ? 'white' : 'black'
  room.lastMoveAt = Date.now()

  // 检查胜负
  const winningCells = checkWin(room.board, x, y)
  if (winningCells) return { valid: true, winningCells }

  // 检查平局
  if (isBoardFull(room.board)) return { valid: true, isDraw: true }

  return { valid: true }
}

// 结算游戏
export async function settleGame(
  room: RoomData,
  endReason: GameEndResult['endReason'],
  winnerColor: 'black' | 'white' | null,
  winningCells: [number, number][] | null,
): Promise<GameEndResult> {
  const blackPlayer = room.black!
  const whitePlayer = room.white!

  const blackUser = await prisma.user.findUniqueOrThrow({ where: { id: BigInt(blackPlayer.userId) } })
  const whiteUser = await prisma.user.findUniqueOrThrow({ where: { id: BigInt(whitePlayer.userId) } })

  let scoreResult
  let winnerId: string | null = null
  let loserId: string | null = null

  if (winnerColor === 'black') {
    winnerId = blackPlayer.userId
    loserId  = whitePlayer.userId
    scoreResult = calculateScore(
      blackUser.score, blackUser.rank,
      whiteUser.score, whiteUser.rank,
      blackUser.streakWin,
    )
  } else if (winnerColor === 'white') {
    winnerId = whitePlayer.userId
    loserId  = blackPlayer.userId
    scoreResult = calculateScore(
      whiteUser.score, whiteUser.rank,
      blackUser.score, blackUser.rank,
      whiteUser.streakWin,
    )
  } else {
    // 平局，积分不变
    scoreResult = {
      winnerScoreChange: 0,
      loserScoreChange: 0,
      winnerNewScore: blackUser.score,
      loserNewScore: whiteUser.score,
      winnerNewRank: blackUser.rank,
      loserNewRank: whiteUser.rank,
      winnerRankChanged: false,
      loserRankChanged: false,
    }
  }

  const blackScoreChange = winnerColor === 'black' ? scoreResult.winnerScoreChange : scoreResult.loserScoreChange
  const whiteScoreChange = winnerColor === 'white' ? scoreResult.winnerScoreChange : scoreResult.loserScoreChange
  const blackNewScore = winnerColor === 'black' ? scoreResult.winnerNewScore : scoreResult.loserNewScore
  const whiteNewScore = winnerColor === 'white' ? scoreResult.winnerNewScore : scoreResult.loserNewScore
  const blackNewRank  = getRankByScore(blackNewScore)
  const whiteNewRank  = getRankByScore(whiteNewScore)

  const durationSec = room.startedAt ? Math.floor((Date.now() - room.startedAt) / 1000) : 0

  // 写入数据库（异步不阻塞响应）
  setImmediate(async () => {
    try {
      await prisma.$transaction(async (tx) => {
        // 更新黑方
        await tx.user.update({
          where: { id: BigInt(blackPlayer.userId) },
          data: {
            score:      blackNewScore,
            rank:       blackNewRank,
            winCount:   winnerColor === 'black' ? { increment: 1 } : undefined,
            loseCount:  winnerColor === 'white' ? { increment: 1 } : undefined,
            drawCount:  winnerColor === null    ? { increment: 1 } : undefined,
            streakWin:  winnerColor === 'black' ? { increment: 1 } : 0,
          },
        })

        // 更新白方
        await tx.user.update({
          where: { id: BigInt(whitePlayer.userId) },
          data: {
            score:      whiteNewScore,
            rank:       whiteNewRank,
            winCount:   winnerColor === 'white' ? { increment: 1 } : undefined,
            loseCount:  winnerColor === 'black' ? { increment: 1 } : undefined,
            drawCount:  winnerColor === null    ? { increment: 1 } : undefined,
            streakWin:  winnerColor === 'white' ? { increment: 1 } : 0,
          },
        })

        // 记录对局
        await tx.gameRecord.create({
          data: {
            roomId:           room.id,
            blackId:          BigInt(blackPlayer.userId),
            whiteId:          BigInt(whitePlayer.userId),
            winnerId:         winnerId ? BigInt(winnerId) : null,
            endReason,
            blackScoreBefore: blackUser.score,
            whiteScoreBefore: whiteUser.score,
            blackScoreChange,
            whiteScoreChange,
            movesCount:       room.moves.length,
            durationSec,
            boardReplay:      room.moves as any,
          },
        })

        // 段位变化记录
        if (blackNewRank !== blackUser.rank) {
          await tx.rankHistory.create({
            data: { userId: BigInt(blackPlayer.userId), fromRank: blackUser.rank, toRank: blackNewRank, scoreAt: blackNewScore },
          })
        }
        if (whiteNewRank !== whiteUser.rank) {
          await tx.rankHistory.create({
            data: { userId: BigInt(whitePlayer.userId), fromRank: whiteUser.rank, toRank: whiteNewRank, scoreAt: whiteNewScore },
          })
        }
      })
    } catch (err) {
      console.error('Game settle error:', err)
    }
  })

  return {
    winnerId,
    loserId,
    endReason,
    winnerColor,
    winningCells,
    blackScoreChange,
    whiteScoreChange,
    blackNewScore,
    whiteNewScore,
    blackNewRank,
    whiteNewRank,
    blackRankChanged: blackNewRank !== blackUser.rank,
    whiteRankChanged: whiteNewRank !== whiteUser.rank,
  }
}
