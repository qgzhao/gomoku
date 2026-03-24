import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export type Cell = 0 | 1 | 2
export type Color = 'black' | 'white'

export interface Player {
  userId: string
  nickname: string
  avatar: string | null
  rank: number
  score: number
}

export interface GameEndData {
  winnerId: string | null
  endReason: 'normal' | 'surrender' | 'timeout' | 'draw'
  winnerColor: Color | null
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

export const useGameStore = defineStore('game', () => {
  const roomId       = ref<string | null>(null)
  const myColor      = ref<Color | null>(null)
  const role         = ref<'player' | 'spectator'>('spectator')
  const board        = ref<Cell[][]>(createEmptyBoard())
  const currentTurn  = ref<Color>('black')
  const blackPlayer  = ref<Player | null>(null)
  const whitePlayer  = ref<Player | null>(null)
  const status       = ref<'waiting' | 'playing' | 'finished'>('waiting')
  const lastMove     = ref<{ x: number; y: number; color: Color } | null>(null)
  const movesCount   = ref(0)
  const gameEndData  = ref<GameEndData | null>(null)

  // 超时计时
  const blackTimeLeft = ref(600)
  const whiteTimeLeft = ref(600)

  const isMyTurn = computed(() => myColor.value === currentTurn.value && role.value === 'player')

  const myPlayer = computed(() => myColor.value === 'black' ? blackPlayer.value : whitePlayer.value)
  const opPlayer = computed(() => myColor.value === 'black' ? whitePlayer.value : blackPlayer.value)

  function initGame(data: {
    board: Cell[][]
    black: Player
    white: Player
    currentTurn: Color
  }) {
    board.value       = data.board
    blackPlayer.value = data.black
    whitePlayer.value = data.white
    currentTurn.value = data.currentTurn
    status.value      = 'playing'
    movesCount.value  = 0
    gameEndData.value = null
    lastMove.value    = null
    blackTimeLeft.value = 600
    whiteTimeLeft.value = 600
  }

  function applyMove(x: number, y: number, color: Color, nextTurn: Color, count: number) {
    board.value[y][x] = color === 'black' ? 1 : 2
    currentTurn.value = nextTurn
    lastMove.value    = { x, y, color }
    movesCount.value  = count
  }

  function endGame(data: GameEndData) {
    status.value      = 'finished'
    gameEndData.value = data
  }

  function resetGame() {
    board.value        = createEmptyBoard()
    currentTurn.value  = 'black'
    blackPlayer.value  = null
    whitePlayer.value  = null
    status.value       = 'waiting'
    lastMove.value     = null
    movesCount.value   = 0
    gameEndData.value  = null
    myColor.value      = null
    role.value         = 'spectator'
  }

  function setRoom(id: string) { roomId.value = id }
  function setRole(r: 'player' | 'spectator', color?: Color) {
    role.value = r
    if (color) myColor.value = color
  }

  return {
    roomId, myColor, role, board, currentTurn,
    blackPlayer, whitePlayer, status, lastMove, movesCount,
    gameEndData, blackTimeLeft, whiteTimeLeft,
    isMyTurn, myPlayer, opPlayer,
    initGame, applyMove, endGame, resetGame, setRoom, setRole,
  }
})

function createEmptyBoard(): Cell[][] {
  return Array.from({ length: 15 }, () => Array(15).fill(0))
}
