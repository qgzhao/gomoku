import Redis from 'ioredis'

export const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  retryStrategy: (times) => Math.min(times * 100, 3000),
  enableOfflineQueue: true,
  lazyConnect: false,
})

redis.on('connect', () => console.log('✅ Redis connected'))
redis.on('error', (err) => console.error('❌ Redis error:', err.message))

// Key 生成工具
export const Keys = {
  smsCode:      (phone: string) => `sms:code:${phone}`,
  onlineUsers:  () => 'online:users',
  room:         (id: string) => `room:${id}`,
  roomList:     () => 'room:list',
  matchQueue:   (rank: number) => `match:queue:${rank}`,
  gameTimeout:  (roomId: string, color: 'black' | 'white') => `game:timeout:${roomId}:${color}`,
  userSocket:   (userId: string) => `user:socket:${userId}`,
}
