<template>
  <div :class="['player-info', { 'is-turn': isMyTurn, 'is-me': isMe }]">
    <!-- 头像 + 段位光晕 -->
    <div class="avatar-wrap">
      <div class="avatar" :class="color">
        <span>{{ player?.nickname?.slice(0, 1) ?? '?' }}</span>
      </div>
      <div v-if="isMyTurn && status === 'playing'" class="turn-glow" />
    </div>

    <!-- 信息 -->
    <div class="info">
      <span class="name">{{ player?.nickname ?? '等待加入' }}</span>
      <div v-if="player" class="meta">
        <span class="rank-tag">{{ getRankName(player.rank) }}</span>
        <span class="score">{{ player.score }}</span>
      </div>
    </div>

    <!-- 倒计时 -->
    <div v-if="isMyTurn && status === 'playing'" class="timer" :class="{ urgent: timeLeft <= 15 }">
      {{ timeDisplay }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  player: { nickname: string; rank: number; score: number } | null
  color: 'black' | 'white'
  isMyTurn: boolean
  isMe: boolean
  timeLeft: number
  status: string
}>()

const RANK_NAMES = ['棋童','学徒','入门','进阶','精英','高手','大师','宗师','棋圣','棋王']
function getRankName(rank: number) { return RANK_NAMES[rank - 1] ?? '棋童' }

const timeDisplay = computed(() => {
  const m = Math.floor(props.timeLeft / 60)
  const s = props.timeLeft % 60
  return `${m}:${String(s).padStart(2, '0')}`
})
</script>

<style scoped>
.player-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  transition: all var(--dur-normal) var(--ease-out);
  min-width: 0;
}

.player-info.is-turn {
  background: rgba(232, 160, 32, 0.08);
  border: 1px solid rgba(232, 160, 32, 0.25);
}
.player-info.is-me { border-color: rgba(232, 160, 32, 0.5); }

.avatar-wrap { position: relative; flex-shrink: 0; }
.avatar {
  width: 36px; height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
}
.avatar.black {
  background: radial-gradient(circle at 35% 35%, #666, #111);
  color: rgba(255,255,255,0.8);
  box-shadow: 0 2px 8px rgba(0,0,0,0.5);
}
.avatar.white {
  background: radial-gradient(circle at 35% 35%, #fff, #ccc);
  color: rgba(0,0,0,0.6);
  box-shadow: 0 2px 8px rgba(0,0,0,0.3);
  border: 1px solid rgba(0,0,0,0.1);
}

.turn-glow {
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  border: 2px solid var(--color-primary);
  animation: turn-pulse 1.5s ease-in-out infinite;
}
@keyframes turn-pulse {
  0%, 100% { opacity: 1;   transform: scale(1); }
  50%       { opacity: 0.5; transform: scale(1.1); }
}

.info { flex: 1; min-width: 0; }
.name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}
.meta { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.rank-tag {
  font-size: 10px;
  padding: 1px 5px;
  background: rgba(232, 160, 32, 0.15);
  color: var(--color-primary);
  border-radius: 6px;
  font-weight: 600;
}
.score { font-size: 10px; color: var(--color-text-mute); }

.timer {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-dim);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  transition: color var(--dur-normal);
}
.timer.urgent {
  color: #f44336;
  animation: heartbeat 1s infinite;
}
@keyframes heartbeat {
  0%, 100% { transform: scale(1); }
  50%       { transform: scale(1.08); }
}
</style>
