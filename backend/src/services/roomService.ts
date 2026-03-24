import { redis, Keys } from '../models/redis'
import { v4 as uuidv4 } from 'uuid'
import { createBoard, Board, serializeBoard, deserializeBoard, Move } from '../utils/gomoku'

export type RoomStatus = 'waiting' | 'playing' | 'finished'

export interface RoomPlayer {
  userId: string
  nickname: string
  avatar: string | null
  rank: number
  score: number
  socketId: string
}

export interface RoomData {
  id: string
  name: string
  status: RoomStatus
  black: RoomPlayer | null
  white: RoomPlayer | null
  spectators: string[]       // socket ids
  currentTurn: 'black' | 'white'
  board: Board
  moves: Move[]
  startedAt: number | null
  blackTimeLeft: number      // 秒，每方总时间
  whiteTimeLeft: number
  lastMoveAt: number | null
}

const TURN_TIMEOUT = 120  // 每手超时秒数
const TOTAL_ROOMS  = 50

// 初始化50个固定房间
export async function initRooms() {
  const pipeline = redis.pipeline()
  for (let i = 1; i <= TOTAL_ROOMS; i++) {
    const roomId = `room-${String(i).padStart(2, '0')}`
    const exists = await redis.exists(Keys.room(roomId))
    if (!exists) {
      const room: RoomData = {
        id: roomId,
        name: `房间 ${i}`,
        status: 'waiting',
        black: null,
        white: null,
        spectators: [],
        currentTurn: 'black',
        board: createBoard(),
        moves: [],
        startedAt: null,
        blackTimeLeft: 600,
        whiteTimeLeft: 600,
        lastMoveAt: null,
      }
      pipeline.set(Keys.room(roomId), JSON.stringify(room))
    }
  }
  await pipeline.exec()
  console.log('🏠 50 rooms initialized')
}

export async function getRoom(roomId: string): Promise<RoomData | null> {
  const data = await redis.get(Keys.room(roomId))
  return data ? JSON.parse(data) : null
}

export async function saveRoom(room: RoomData): Promise<void> {
  await redis.set(Keys.room(room.id), JSON.stringify(room))
}

export async function getAllRooms(): Promise<RoomData[]> {
  const pipeline = redis.pipeline()
  for (let i = 1; i <= TOTAL_ROOMS; i++) {
    const roomId = `room-${String(i).padStart(2, '0')}`
    pipeline.get(Keys.room(roomId))
  }
  const results = await pipeline.exec()
  return (results ?? [])
    .map(([err, val]) => (!err && val ? JSON.parse(val as string) : null))
    .filter(Boolean) as RoomData[]
}

// 加入房间（作为玩家）
export async function joinRoomAsPlayer(
  roomId: string,
  player: RoomPlayer,
): Promise<{ success: boolean; color?: 'black' | 'white'; error?: string }> {
  const room = await getRoom(roomId)
  if (!room) return { success: false, error: '房间不存在' }
  if (room.status === 'playing') return { success: false, error: '对局进行中，只能观战' }

  // 检查是否已在房间
  if (room.black?.userId === player.userId) return { success: true, color: 'black' }
  if (room.white?.userId === player.userId) return { success: true, color: 'white' }

  let color: 'black' | 'white'
  if (!room.black) {
    color = 'black'
    room.black = player
  } else if (!room.white) {
    color = 'white'
    room.white = player
  } else {
    return { success: false, error: '房间已满' }
  }

  // 移除观战列表中的该 socket
  room.spectators = room.spectators.filter(s => s !== player.socketId)
  await saveRoom(room)
  return { success: true, color }
}

// 作为观战者加入
export async function joinRoomAsSpectator(roomId: string, socketId: string): Promise<{ success: boolean; room?: RoomData }> {
  const room = await getRoom(roomId)
  if (!room) return { success: false }
  if (!room.spectators.includes(socketId)) {
    room.spectators.push(socketId)
    await saveRoom(room)
  }
  return { success: true, room }
}

// 离开房间
export async function leaveRoom(roomId: string, socketId: string): Promise<RoomData | null> {
  const room = await getRoom(roomId)
  if (!room) return null

  if (room.black?.socketId === socketId) room.black = null
  if (room.white?.socketId === socketId) room.white = null
  room.spectators = room.spectators.filter(s => s !== socketId)

  // 如果对局中有人离开，重置房间
  if (room.status === 'playing' && (!room.black || !room.white)) {
    await resetRoom(room.id)
    return await getRoom(room.id)
  }

  if (room.status === 'waiting') await saveRoom(room)
  return room
}

// 开始游戏
export async function startGame(roomId: string): Promise<RoomData | null> {
  const room = await getRoom(roomId)
  if (!room || !room.black || !room.white) return null

  room.status = 'playing'
  room.board = createBoard()
  room.moves = []
  room.currentTurn = 'black'
  room.startedAt = Date.now()
  room.blackTimeLeft = 600
  room.whiteTimeLeft = 600
  room.lastMoveAt = Date.now()

  await saveRoom(room)
  return room
}

// 重置房间
export async function resetRoom(roomId: string): Promise<void> {
  const room: RoomData = {
    id: roomId,
    name: `房间 ${parseInt(roomId.split('-')[1])}`,
    status: 'waiting',
    black: null,
    white: null,
    spectators: [],
    currentTurn: 'black',
    board: createBoard(),
    moves: [],
    startedAt: null,
    blackTimeLeft: 600,
    whiteTimeLeft: 600,
    lastMoveAt: null,
  }
  await saveRoom(room)
}
