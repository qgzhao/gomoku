<template>
  <div class="room-page">
    <!-- 顶栏 -->
    <header class="room-header">
      <button class="btn-back" @click="goBack">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
        </svg>
      </button>
      <h2>{{ gameStore.roomId }}</h2>
      <span v-if="gameStore.role === 'spectator'" class="spectator-badge">观战中</span>
    </header>

    <!-- 玩家信息栏 -->
    <div class="players-bar">
      <PlayerInfo
        :player="gameStore.blackPlayer"
        color="black"
        :is-my-turn="gameStore.currentTurn === 'black' && gameStore.status === 'playing'"
        :is-me="gameStore.myColor === 'black'"
        :time-left="gameStore.blackTimeLeft"
        :status="gameStore.status"
      />
      <div class="center-info">
        <div v-if="gameStore.status === 'playing'" class="turn-indicator">
          <span :class="['turn-stone', gameStore.currentTurn]" />
          <span>{{ gameStore.currentTurn === 'black' ? '黑方' : '白方' }}落子</span>
        </div>
        <div v-else-if="gameStore.status === 'waiting'" class="waiting-text">
          等待玩家加入
        </div>
        <div v-else class="finished-text">对局结束</div>
        <span class="moves-count" v-if="gameStore.movesCount > 0">
          第 {{ gameStore.movesCount }} 手
        </span>
      </div>
      <PlayerInfo
        :player="gameStore.whitePlayer"
        color="white"
        :is-my-turn="gameStore.currentTurn === 'white' && gameStore.status === 'playing'"
        :is-me="gameStore.myColor === 'white'"
        :time-left="gameStore.whiteTimeLeft"
        :status="gameStore.status"
      />
    </div>

    <!-- 棋盘 -->
    <div class="board-area">
      <GomokuBoard
        ref="boardRef"
        :board="gameStore.board"
        :current-turn="gameStore.currentTurn"
        :last-move="gameStore.lastMove"
        :winning-cells="winningCells"
        :is-my-turn="gameStore.isMyTurn"
        :my-color="gameStore.myColor"
        :disabled="gameStore.status !== 'playing'"
        @move="onMove"
      />
    </div>

    <!-- 操作按钮（玩家） -->
    <div v-if="gameStore.role === 'player' && gameStore.status === 'playing'" class="action-bar">
      <button class="btn btn-ghost action-btn" @click="requestDraw" :disabled="drawRequested">
        {{ drawRequested ? '已求和...' : '求和' }}
      </button>
      <button class="btn btn-danger action-btn" @click="confirmSurrender">
        认输
      </button>
    </div>

    <!-- 观战信息 -->
    <div v-if="gameStore.role === 'spectator'" class="spectator-bar">
      <span>👁 观战模式</span>
    </div>

    <!-- 结算弹窗 -->
    <transition name="settle-anim">
      <GameEndModal
        v-if="showEndModal"
        :data="gameStore.gameEndData"
        :my-color="gameStore.myColor"
        :my-user-id="userStore.profile?.id"
        @close="closeEndModal"
        @play-again="playAgain"
      />
    </transition>

    <!-- 超时警告 -->
    <transition name="fade">
      <div v-if="timeoutWarning" class="timeout-warning">
        ⚠️ 注意！你只剩 {{ timeoutSecondsLeft }}秒 落子
      </div>
    </transition>

    <!-- 求和请求 -->
    <transition name="slide-up">
      <div v-if="drawRequest" class="draw-request card">
        <p>对方请求和棋</p>
        <div class="draw-actions">
          <button class="btn btn-primary" @click="acceptDraw">接受</button>
          <button class="btn btn-ghost"   @click="rejectDraw">拒绝</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useGameStore } from '@/stores/game'
import { getSocket } from '@/socket'
import GomokuBoard from '@/components/GomokuBoard.vue'
import PlayerInfo  from '@/components/PlayerInfo.vue'
import GameEndModal from '@/components/GameEndModal.vue'

const route     = useRoute()
const router    = useRouter()
const userStore = useUserStore()
const gameStore = useGameStore()

const boardRef       = ref<InstanceType<typeof GomokuBoard> | null>(null)
const showEndModal   = ref(false)
const drawRequest    = ref(false)
const drawRequested  = ref(false)
const timeoutWarning = ref(false)
const timeoutSecondsLeft = ref(30)
const winningCells   = ref<[number, number][] | null>(null)

let timeoutCountdown: ReturnType<typeof setInterval> | null = null
let turnTimer: ReturnType<typeof setInterval> | null = null

const roomId = route.params.id as string
const asSpectator = route.query.spectate === '1'

onMounted(() => {
  const socket = getSocket()
  gameStore.setRoom(roomId)

  // 加入房间
  socket.emit('room:join', { roomId, asSpectator })

  socket.on('room:joined', ({ role, color, room }: any) => {
    gameStore.setRole(role, color)
    if (room.black && room.white && room.status === 'playing') {
      // 观战进入时同步棋盘状态
    }
  })

  socket.on('game:start', (data: any) => {
    winningCells.value = null
    showEndModal.value = false
    gameStore.initGame(data)
  })

  socket.on('game:moved', ({ x, y, color, nextTurn, movesCount }: any) => {
    gameStore.applyMove(x, y, color, nextTurn, movesCount)
    resetTurnTimer()
  })

  socket.on('game:end', (data: any) => {
    winningCells.value = data.winningCells ?? null
    gameStore.endGame(data)

    if (data.winnerColor && boardRef.value) {
      // 触发粒子（500ms 后，等待连线动画）
      setTimeout(() => {
        boardRef.value?.triggerWinEffect(data.winnerColor)
      }, 500)
    }

    setTimeout(() => {
      showEndModal.value = true
    }, 2000)
  })

  socket.on('game:timeout:warning', ({ color, secondsLeft }: any) => {
    if (gameStore.myColor === color) {
      timeoutWarning.value    = true
      timeoutSecondsLeft.value = secondsLeft
      if (timeoutCountdown) clearInterval(timeoutCountdown)
      timeoutCountdown = setInterval(() => {
        timeoutSecondsLeft.value--
        if (timeoutSecondsLeft.value <= 0) {
          clearInterval(timeoutCountdown!)
          timeoutWarning.value = false
        }
      }, 1000)
    }
  })

  socket.on('game:drawRequest', () => { drawRequest.value = true })
  socket.on('game:drawRejected', () => { drawRequested.value = false })

  socket.on('game:playerDisconnected', ({ color, reconnectTimeout }: any) => {
    // 可以展示断线提示
    console.log(`${color} player disconnected, ${reconnectTimeout}s to reconnect`)
  })

  socket.on('room:updated', (room: any) => {
    if (!room.black || !room.white) {
      // 有人离开了
    }
  })
})

onUnmounted(() => {
  const socket = getSocket()
  socket.emit('room:leave', { roomId })
  socket.off('room:joined')
  socket.off('game:start')
  socket.off('game:moved')
  socket.off('game:end')
  socket.off('game:timeout:warning')
  socket.off('game:drawRequest')
  socket.off('game:drawRejected')
  socket.off('game:playerDisconnected')
  socket.off('room:updated')

  if (timeoutCountdown) clearInterval(timeoutCountdown)
  if (turnTimer)        clearInterval(turnTimer)
  gameStore.resetGame()
})

function onMove(x: number, y: number) {
  const socket = getSocket()
  socket.emit('game:move', { roomId, x, y })
  timeoutWarning.value = false
}

function requestDraw() {
  drawRequested.value = true
  getSocket().emit('game:requestDraw', { roomId })
}

function acceptDraw() {
  drawRequest.value = false
  getSocket().emit('game:acceptDraw', { roomId })
}

function rejectDraw() {
  drawRequest.value = false
  getSocket().emit('game:rejectDraw', { roomId })
}

function confirmSurrender() {
  if (confirm('确认认输？')) {
    getSocket().emit('game:surrender', { roomId })
  }
}

function closeEndModal()  { showEndModal.value = false }
function playAgain()      { showEndModal.value = false; winningCells.value = null }
function goBack()         { router.push({ name: 'Lobby' }) }

function resetTurnTimer() {
  if (turnTimer) clearInterval(turnTimer)
  const color = gameStore.currentTurn
  if (color === 'black') {
    gameStore.blackTimeLeft = 120
    turnTimer = setInterval(() => {
      if (gameStore.currentTurn !== 'black' || gameStore.status !== 'playing') {
        clearInterval(turnTimer!); return
      }
      gameStore.blackTimeLeft--
    }, 1000)
  } else {
    gameStore.whiteTimeLeft = 120
    turnTimer = setInterval(() => {
      if (gameStore.currentTurn !== 'white' || gameStore.status !== 'playing') {
        clearInterval(turnTimer!); return
      }
      gameStore.whiteTimeLeft--
    }, 1000)
  }
}
</script>

<style scoped>
.room-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  overflow: hidden;
}

.room-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}
.btn-back {
  background: transparent;
  border: none;
  color: var(--color-text-dim);
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  transition: color var(--dur-fast);
}
.btn-back:hover { color: var(--color-text); }

.room-header h2 { flex: 1; font-size: 15px; color: var(--color-text); }
.spectator-badge {
  font-size: 11px;
  padding: 3px 8px;
  background: rgba(100, 200, 255, 0.1);
  border: 1px solid rgba(100, 200, 255, 0.3);
  color: #7EC8E3;
  border-radius: 8px;
}

.players-bar {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  gap: 8px;
  background: var(--color-surface-2);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.center-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.turn-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-dim);
}
.turn-stone {
  width: 12px; height: 12px;
  border-radius: 50%;
}
.turn-stone.black {
  background: radial-gradient(circle at 35% 35%, #666, #000);
  box-shadow: 0 0 6px rgba(255,255,255,0.3);
}
.turn-stone.white {
  background: radial-gradient(circle at 35% 35%, #fff, #aaa);
  border: 1px solid rgba(0,0,0,0.2);
}
.waiting-text  { font-size: 12px; color: var(--color-text-mute); }
.finished-text { font-size: 12px; color: var(--color-text-dim); }
.moves-count   { font-size: 11px; color: var(--color-text-mute); }

.board-area {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  min-height: 0;
}

.action-bar {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid var(--color-border);
  justify-content: center;
  flex-shrink: 0;
}
.action-btn { min-width: 100px; }

.spectator-bar {
  padding: 10px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-mute);
  border-top: 1px solid var(--color-border);
  flex-shrink: 0;
}

.timeout-warning {
  position: fixed;
  top: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(244, 67, 54, 0.9);
  color: white;
  padding: 10px 20px;
  border-radius: 24px;
  font-size: 14px;
  font-weight: 600;
  z-index: 100;
  animation: heartbeat 1s ease-in-out infinite;
}
@keyframes heartbeat {
  0%, 100% { transform: translateX(-50%) scale(1); }
  50%       { transform: translateX(-50%) scale(1.05); }
}

.draw-request {
  position: fixed;
  bottom: 100px;
  left: 50%;
  transform: translateX(-50%);
  padding: 16px 24px;
  z-index: 100;
  text-align: center;
  min-width: 200px;
}
.draw-request p { font-size: 14px; margin-bottom: 12px; }
.draw-actions { display: flex; gap: 10px; justify-content: center; }

/* 结算弹窗过场 */
.settle-anim-enter-active { transition: all 0.5s var(--ease-spring); }
.settle-anim-leave-active { transition: all 0.3s var(--ease-in); }
.settle-anim-enter-from   { opacity: 0; transform: translateY(60px) scale(0.9); }
.settle-anim-leave-to     { opacity: 0; transform: translateY(20px); }
</style>
