<template>
  <div class="lobby">
    <!-- 顶栏 -->
    <header class="header">
      <div class="header-left">
        <h1 class="logo">五子天下</h1>
        <span class="online-count">
          <i class="dot" />在线 {{ onlineCount }} 人
        </span>
      </div>
      <div class="header-right">
        <button class="btn btn-ghost icon-btn" @click="goRanking">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
          排行榜
        </button>
        <div class="avatar-btn" @click="goProfile">
          <AvatarCard :user="userStore.profile" size="sm" />
        </div>
      </div>
    </header>

    <!-- 匹配区 -->
    <section class="match-section">
      <div v-if="!matching" class="match-idle">
        <button class="btn btn-primary match-btn" @click="startMatch">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M13 2.05V4.05C17.39 4.59 20.5 8.58 19.96 12.97C19.5 16.61 16.64 19.5 13 19.93V21.93C18.5 21.38 22.5 16.5 21.95 11C21.5 6.25 17.73 2.5 13 2.05M11 2.06C9.05 2.25 7.19 3 5.67 4.26L7.1 5.74C8.22 4.84 9.57 4.26 11 4.06V2.06M4.26 5.67C3 7.19 2.25 9.04 2.05 11H4.05C4.24 9.58 4.8 8.23 5.69 7.1L4.26 5.67M2.06 13C2.26 14.96 3.03 16.81 4.27 18.33L5.69 16.9C4.81 15.77 4.24 14.42 4.06 13H2.06M7.1 18.37L5.67 19.74C7.18 21 9.04 21.79 11 22V20C9.58 19.82 8.23 19.25 7.1 18.37M12 8L9 11H11V16H13V11H15L12 8Z"/>
          </svg>
          快速匹配
        </button>
        <p class="match-hint">按段位自动匹配对手</p>
      </div>

      <div v-else class="match-searching">
        <div class="search-anim">
          <div class="ring ring-1" />
          <div class="ring ring-2" />
          <div class="ring ring-3" />
          <div class="search-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="var(--color-primary)">
              <path d="M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27h.79l5 5-1.5 1.5-5-5v-.79l-.27-.27A6.516 6.516 0 0 1 9.5 16 6.5 6.5 0 0 1 3 9.5 6.5 6.5 0 0 1 9.5 3m0 2C7 5 5 7 5 9.5S7 14 9.5 14 14 12 14 9.5 12 5 9.5 5z"/>
            </svg>
          </div>
        </div>
        <p class="match-status">正在匹配中 <span class="dots">{{ dotAnim }}</span></p>
        <p class="match-time">已等待 {{ matchSeconds }}s</p>
        <button class="btn btn-ghost cancel-btn" @click="cancelMatch">取消匹配</button>
      </div>
    </section>

    <!-- 房间列表 -->
    <section class="rooms-section">
      <div class="section-header">
        <h2>在线房间</h2>
        <span class="room-count">{{ rooms.length }} 个房间</span>
      </div>

      <div class="rooms-grid">
        <TransitionGroup name="room-item">
          <RoomCard
            v-for="room in rooms"
            :key="room.id"
            :room="room"
            :my-user-id="userStore.profile?.id"
            @join="joinRoom"
            @spectate="spectateRoom"
          />
        </TransitionGroup>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useGameStore } from '@/stores/game'
import { getSocket } from '@/socket'
import AvatarCard from '@/components/AvatarCard.vue'
import RoomCard from '@/components/RoomCard.vue'

const router    = useRouter()
const userStore = useUserStore()
const gameStore = useGameStore()

const rooms       = ref<any[]>([])
const onlineCount = ref(0)
const matching    = ref(false)
const matchSeconds = ref(0)
let matchTimer: ReturnType<typeof setInterval> | null = null

// 省略号动画
const dotAnim = ref('.')
let dotTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  const socket = getSocket()

  socket.emit('room:list')

  socket.on('room:list',    (data: any[]) => {
    rooms.value = data.sort((a, b) => {
      // 排序：对战中 > 等待中 > 空闲
      const order = { playing: 0, waiting: 1 }
      return (order[a.status as keyof typeof order] ?? 2) - (order[b.status as keyof typeof order] ?? 2)
    })
  })
  socket.on('room:updated', (room: any) => {
    const idx = rooms.value.findIndex(r => r.id === room.id)
    if (idx >= 0) rooms.value[idx] = room
    else rooms.value.push(room)
  })

  socket.on('match:found', ({ roomId, opponent }: any) => {
    stopMatch()
    gameStore.setRoom(roomId)
    router.push({ name: 'Room', params: { id: roomId } })
  })

  socket.on('match:cancelled', () => stopMatch())

  dotTimer = setInterval(() => {
    dotAnim.value = dotAnim.value.length >= 3 ? '.' : dotAnim.value + '.'
  }, 500)
})

onUnmounted(() => {
  const socket = getSocket()
  socket.off('room:list')
  socket.off('room:updated')
  socket.off('match:found')
  socket.off('match:cancelled')
  if (matchTimer) clearInterval(matchTimer)
  if (dotTimer)   clearInterval(dotTimer)
})

function startMatch() {
  matching.value    = true
  matchSeconds.value = 0
  matchTimer = setInterval(() => matchSeconds.value++, 1000)
  getSocket().emit('match:join')
}

function cancelMatch() {
  getSocket().emit('match:cancel')
  stopMatch()
}

function stopMatch() {
  matching.value = false
  if (matchTimer) { clearInterval(matchTimer); matchTimer = null }
}

function joinRoom(roomId: string) {
  gameStore.setRoom(roomId)
  router.push({ name: 'Room', params: { id: roomId } })
}

function spectateRoom(roomId: string) {
  gameStore.setRoom(roomId)
  router.push({ name: 'Room', params: { id: roomId, spectate: '1' } })
}

function goRanking() { router.push({ name: 'Ranking' }) }
function goProfile()  { router.push({ name: 'Profile' }) }
</script>

<style scoped>
.lobby {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--color-bg);
}

/* 顶栏 */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}
.header-left { display: flex; align-items: center; gap: 12px; }
.logo {
  font-size: 20px;
  font-weight: 800;
  color: var(--color-primary);
  letter-spacing: 2px;
}
.online-count {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--color-text-dim);
}
.dot {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4CAF50;
  box-shadow: 0 0 6px #4CAF50;
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.4; }
}

.header-right { display: flex; align-items: center; gap: 8px; }
.icon-btn { padding: 7px 12px; font-size: 13px; }
.avatar-btn { cursor: pointer; }

/* 匹配区 */
.match-section {
  padding: 20px 16px;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
  background: linear-gradient(to bottom, var(--color-surface-2), transparent);
}

.match-idle { text-align: center; }
.match-btn {
  width: 180px;
  padding: 14px;
  font-size: 16px;
  letter-spacing: 2px;
  gap: 8px;
}
.match-hint { font-size: 12px; color: var(--color-text-mute); margin-top: 8px; }

/* 匹配动画 */
.match-searching { display: flex; flex-direction: column; align-items: center; gap: 10px; }

.search-anim {
  position: relative;
  width: 80px; height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ring {
  position: absolute;
  border-radius: 50%;
  border: 2px solid var(--color-primary);
  animation: expand 2.4s ease-out infinite;
}
.ring-1 { width: 40px;  height: 40px;  opacity: 0.6; animation-delay: 0s; }
.ring-2 { width: 60px;  height: 60px;  opacity: 0.4; animation-delay: 0.6s; }
.ring-3 { width: 80px;  height: 80px;  opacity: 0.2; animation-delay: 1.2s; }

@keyframes expand {
  0%   { transform: scale(0.6); opacity: 0.8; }
  100% { transform: scale(1.3); opacity: 0; }
}

.search-center {
  z-index: 1;
  width: 44px; height: 44px;
  background: var(--color-surface);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
}

.match-status { font-size: 14px; font-weight: 600; color: var(--color-text); }
.dots { color: var(--color-primary); letter-spacing: 2px; }
.match-time   { font-size: 12px; color: var(--color-text-dim); }
.cancel-btn   { padding: 7px 20px; font-size: 13px; }

/* 房间列表 */
.rooms-section {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 16px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  position: sticky;
  top: 0;
  background: var(--color-bg);
  padding: 12px 0 8px;
  z-index: 10;
}
.section-header h2 { font-size: 15px; font-weight: 700; color: var(--color-text); }
.room-count { font-size: 12px; color: var(--color-text-dim); }

.rooms-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
}

/* 房间卡片过场 */
.room-item-enter-active { transition: all 0.3s var(--ease-spring); }
.room-item-leave-active { transition: all 0.2s var(--ease-in); }
.room-item-enter-from   { opacity: 0; transform: translateY(16px); }
.room-item-leave-to     { opacity: 0; transform: scale(0.9); }
.room-item-move         { transition: transform 0.3s var(--ease-out); }
</style>
