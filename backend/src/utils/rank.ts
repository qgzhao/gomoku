// 段位配置
export const RANK_CONFIG = [
  { rank: 1,  name: '棋童', minScore: 0,    maxScore: 199,  winGain: 20, loseLoss: 10 },
  { rank: 2,  name: '学徒', minScore: 200,  maxScore: 499,  winGain: 22, loseLoss: 12 },
  { rank: 3,  name: '入门', minScore: 500,  maxScore: 899,  winGain: 24, loseLoss: 14 },
  { rank: 4,  name: '进阶', minScore: 900,  maxScore: 1399, winGain: 26, loseLoss: 16 },
  { rank: 5,  name: '精英', minScore: 1400, maxScore: 1999, winGain: 28, loseLoss: 18 },
  { rank: 6,  name: '高手', minScore: 2000, maxScore: 2699, winGain: 30, loseLoss: 20 },
  { rank: 7,  name: '大师', minScore: 2700, maxScore: 3499, winGain: 32, loseLoss: 22 },
  { rank: 8,  name: '宗师', minScore: 3500, maxScore: 4399, winGain: 34, loseLoss: 24 },
  { rank: 9,  name: '棋圣', minScore: 4400, maxScore: 5499, winGain: 36, loseLoss: 26 },
  { rank: 10, name: '棋王', minScore: 5500, maxScore: Infinity, winGain: 40, loseLoss: 30 },
]

export function getRankByScore(score: number): number {
  for (let i = RANK_CONFIG.length - 1; i >= 0; i--) {
    if (score >= RANK_CONFIG[i].minScore) return RANK_CONFIG[i].rank
  }
  return 1
}

export function getRankName(rank: number): string {
  return RANK_CONFIG[rank - 1]?.name ?? '棋童'
}

export interface ScoreResult {
  winnerScoreChange: number
  loserScoreChange: number
  winnerNewScore: number
  loserNewScore: number
  winnerNewRank: number
  loserNewRank: number
  winnerRankChanged: boolean
  loserRankChanged: boolean
}

export function calculateScore(
  winnerScore: number,
  winnerRank: number,
  loserScore: number,
  loserRank: number,
  winnerStreak: number,
): ScoreResult {
  const winnerConfig = RANK_CONFIG[winnerRank - 1]
  const loserConfig  = RANK_CONFIG[loserRank - 1]

  let winGain  = winnerConfig.winGain
  let loseLoss = loserConfig.loseLoss

  // 跨段位加成
  if (winnerRank < loserRank)  winGain  += 5  // 赢高段
  if (winnerRank > loserRank)  loseLoss += 5  // 赢低段（惩罚被打低段）

  // 连胜加成
  if (winnerStreak >= 5)       winGain += 10
  else if (winnerStreak >= 3)  winGain += 5

  const winnerNewScore = Math.max(0, winnerScore + winGain)
  const loserNewScore  = Math.max(0, loserScore  - loseLoss)

  const winnerNewRank = getRankByScore(winnerNewScore)
  const loserNewRank  = getRankByScore(loserNewScore)

  return {
    winnerScoreChange: winGain,
    loserScoreChange: -loseLoss,
    winnerNewScore,
    loserNewScore,
    winnerNewRank,
    loserNewRank,
    winnerRankChanged: winnerNewRank !== winnerRank,
    loserRankChanged:  loserNewRank !== loserRank,
  }
}
