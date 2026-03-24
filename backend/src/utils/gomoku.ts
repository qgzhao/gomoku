export type Cell = 0 | 1 | 2  // 0=空, 1=黑, 2=白
export type Board = Cell[][]

export const BOARD_SIZE = 15

export function createBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0) as Cell[])
}

// 检查坐标是否合法
export function isValidPos(x: number, y: number): boolean {
  return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE
}

// 检查指定位置是否已有棋子
export function isEmpty(board: Board, x: number, y: number): boolean {
  return board[y][x] === 0
}

// 8个方向向量
const DIRECTIONS = [
  [1, 0], [-1, 0],  // 水平
  [0, 1], [0, -1],  // 垂直
  [1, 1], [-1, -1], // 对角 /
  [1, -1], [-1, 1], // 对角 \
]

// 检查落子后是否形成五连，返回获胜的五个坐标（用于前端高亮）
export function checkWin(board: Board, x: number, y: number): [number, number][] | null {
  const color = board[y][x]
  if (color === 0) return null

  // 逐对方向检查（4对）
  const pairDirs: [[number, number], [number, number]][] = [
    [[1, 0], [-1, 0]],
    [[0, 1], [0, -1]],
    [[1, 1], [-1, -1]],
    [[1, -1], [-1, 1]],
  ]

  for (const [d1, d2] of pairDirs) {
    const line: [number, number][] = [[x, y]]

    for (const [dx, dy] of [d1, d2]) {
      let cx = x + dx, cy = y + dy
      while (isValidPos(cx, cy) && board[cy][cx] === color) {
        line.push([cx, cy])
        cx += dx
        cy += dy
      }
    }

    if (line.length >= 5) {
      return line.slice(0, 5)
    }
  }

  return null
}

// 检查棋盘是否全满（平局）
export function isBoardFull(board: Board): boolean {
  return board.every(row => row.every(cell => cell !== 0))
}

// 序列化棋盘为 JSON 存储
export function serializeBoard(board: Board): string {
  return JSON.stringify(board)
}

export function deserializeBoard(s: string): Board {
  return JSON.parse(s)
}

// 落子记录序列化（用于棋谱回放）
export interface Move {
  x: number
  y: number
  color: 1 | 2
  timestamp: number
}
