<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="modal-card card" :class="resultClass">
      <!-- 胜负标题 -->
      <div class="result-header">
        <div class="result-icon">{{ resultIcon }}</div>
        <h2 class="result-title">{{ resultTitle }}</h2>
        <p class="result-sub">{{ resultSub }}</p>
      </div>

      <!-- 积分变化 -->
      <div class="score-section" v-if="myScoreChange !== null">
        <div class="score-row">
          <span class="score-label">积分变化</span>
          <span :class="['score-change', myScoreChange >= 0 ? 'gain' : 'lose']">
            {{ myScoreChange >= 0 ? '+' : '' }}{{ myScoreChange }}
          </span>
        </div>
        <div class="score-row">
          <span class="score-label">新积分</span>
          <span class="score-new" ref="scoreCountEl">{{ myNewScore }}</span>
        </div>
        <!-- 段位变化 -->
        <div v-if="myRankChanged" class="rank-change">
          <span class="rank-up-icon">⬆️</span>
          <span>段位提升！升至 <strong>{{ myNewRankName }}</strong></span>
        </div>
      </div>

      <!-- 结束原因 -->
      <div class="end-reason">
        <span>{{ endReasonText }}</span>
      </div>

      <!-- 按钮 -->
      <div class="actions">
        <button class="btn btn-primary" @click="emit('play-again')">再来一局</button>
        <button class="btn btn-ghost" @click="emit('close')">返回大厅</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { GameEndData, Color } from '@/stores/game'

const props = defineProps<{
  data: GameEndData | null
  myColor: Color | null
  myUserId?: string
}>()

const emit = defineEmits<{
  close: []
  'play-again': []
}>()

const RANK_NAMES = ['棋童','学徒','入门','进阶','精英','高手','大师','宗师','棋圣','棋王']

const isWin  = computed(() => props.myUserId && props.data?.winnerId === props.myUserId)
const isDraw = computed(() => !props.data?.winnerId && props.data?.endReason === 'draw')

const resultClass = computed(() => {
  if (isDraw.value) return 'draw'
  return isWin.value ? 'win' : 'lose'
})

const resultIcon = computed(() => {
  if (isDraw.value) return '🤝'
  return isWin.value ? '🏆' : '😔'
})

const resultTitle = computed(() => {
  if (isDraw.value) return '平  局'
  return isWin.value ? '胜  利' : '落  败'
})

const resultSub = computed(() => {
  const subs = {
    win:  ['漂亮！实力碾压！', '妙手连珠，再接再厉！', '段位稳了！'],
    lose: ['别灰心，胜败乃兵家常事', '再来一局，一定能赢！', '分析复盘，下次更强！'],
    draw: ['势均力敌，棋逢对手！', '高手过招，难分高下！'],
  }
  const key = isWin.value ? 'win' : isDraw.value ? 'draw' : 'lose'
  const arr = subs[key]
  return arr[Math.floor(Math.random() * arr.length)]
})

const endReasonText = computed(() => {
  const map = { normal: '正常对局结束', surrender: '对方认输', timeout: '对方超时', draw: '双方同意和棋' }
  return map[props.data?.endReason ?? 'normal']
})

const myScoreChange = computed(() => {
  if (!props.data || !props.myColor) return null
  return props.myColor === 'black' ? props.data.blackScoreChange : props.data.whiteScoreChange
})

const myNewScore = computed(() => {
  if (!props.data || !props.myColor) return 0
  return props.myColor === 'black' ? props.data.blackNewScore : props.data.whiteNewScore
})

const myRankChanged = computed(() => {
  if (!props.data || !props.myColor) return false
  return props.myColor === 'black' ? props.data.blackRankChanged : props.data.whiteRankChanged
})

const myNewRankName = computed(() => {
  if (!props.data || !props.myColor) return ''
  const rank = props.myColor === 'black' ? props.data.blackNewRank : props.data.whiteNewRank
  return RANK_NAMES[rank - 1]
})
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.75);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 200;
  padding-bottom: 20px;
}

.modal-card {
  width: 100%;
  max-width: 380px;
  padding: 28px 24px 24px;
  text-align: center;
  border-top: 3px solid;
}
.modal-card.win  { border-top-color: var(--color-gold); }
.modal-card.lose { border-top-color: #555; }
.modal-card.draw { border-top-color: #9e9e9e; }

.result-header { margin-bottom: 24px; }
.result-icon {
  font-size: 52px;
  margin-bottom: 8px;
  animation: pop-in 0.5s var(--ease-spring);
}
@keyframes pop-in {
  0%   { transform: scale(0); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

.result-title {
  font-size: 28px;
  font-weight: 900;
  letter-spacing: 6px;
}
.win  .result-title { color: var(--color-gold); text-shadow: 0 0 20px rgba(255,215,0,0.5); }
.lose .result-title { color: var(--color-text-dim); }
.draw .result-title { color: #9e9e9e; }

.result-sub {
  font-size: 13px;
  color: var(--color-text-dim);
  margin-top: 6px;
}

.score-section {
  background: var(--color-surface-2);
  border-radius: 10px;
  padding: 14px 18px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.score-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.score-label { font-size: 13px; color: var(--color-text-dim); }
.score-change {
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.score-change.gain { color: #4CAF50; }
.score-change.lose { color: #f44336; }
.score-new {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
}

.rank-change {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 14px;
  color: var(--color-gold);
  padding: 6px;
  background: rgba(255, 215, 0, 0.08);
  border-radius: 6px;
  animation: rank-glow 1s ease-in-out infinite alternate;
}
@keyframes rank-glow {
  from { box-shadow: 0 0 6px rgba(255,215,0,0.2); }
  to   { box-shadow: 0 0 16px rgba(255,215,0,0.5); }
}

.end-reason {
  font-size: 12px;
  color: var(--color-text-mute);
  margin-bottom: 20px;
}

.actions {
  display: flex;
  gap: 10px;
  justify-content: center;
}
.actions .btn { flex: 1; }
</style>
