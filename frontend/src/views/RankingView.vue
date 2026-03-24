<template>
  <div class="ranking-page">
    <header class="page-header">
      <button class="btn-back" @click="router.back()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
      </button>
      <h2>排行榜</h2>
    </header>

    <div class="top3" v-if="ranking.length >= 3">
      <div class="podium-item rank2">
        <div class="podium-avatar">{{ ranking[1].nickname.slice(0, 1) }}</div>
        <div class="podium-name">{{ ranking[1].nickname }}</div>
        <div class="podium-score">{{ ranking[1].score }}</div>
        <div class="podium-block">2</div>
      </div>
      <div class="podium-item rank1">
        <div class="crown">👑</div>
        <div class="podium-avatar gold">{{ ranking[0].nickname.slice(0, 1) }}</div>
        <div class="podium-name">{{ ranking[0].nickname }}</div>
        <div class="podium-score">{{ ranking[0].score }}</div>
        <div class="podium-block">1</div>
      </div>
      <div class="podium-item rank3">
        <div class="podium-avatar">{{ ranking[2].nickname.slice(0, 1) }}</div>
        <div class="podium-name">{{ ranking[2].nickname }}</div>
        <div class="podium-score">{{ ranking[2].score }}</div>
        <div class="podium-block">3</div>
      </div>
    </div>

    <div class="list-section">
      <div v-if="loading" class="loading">加载中...</div>
      <TransitionGroup v-else name="rank-item" tag="div" class="rank-list">
        <div
          v-for="(item, i) in ranking.slice(3)" :key="item.id"
          :class="['rank-item', { 'is-me': item.id === myId }]"
        >
          <span class="position">{{ i + 4 }}</span>
          <div class="rank-avatar">{{ item.nickname.slice(0, 1) }}</div>
          <div class="rank-info">
            <span class="rank-name">{{ item.nickname }}</span>
            <span class="rank-tag" :style="{ color: RANK_COLORS[item.rank - 1] }">{{ item.rankName }}</span>
          </div>
          <div class="rank-stats">
            <span class="rank-score">{{ item.score }}</span>
            <span class="rank-rate">{{ item.winRate }}%</span>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { http } from '@/api/http'

const router    = useRouter()
const userStore = useUserStore()
const ranking   = ref<any[]>([])
const loading   = ref(true)
const myId      = computed(() => userStore.profile?.id)

const RANK_COLORS = [
  '#8B7355','#A0A0A0','#7EC8E3','#4CAF50',
  '#2196F3','#9C27B0','#FF5722','#E91E63','#FF9800','#FFD700',
]

onMounted(async () => {
  try {
    ranking.value = await http.get('/rank/leaderboard') as any[]
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.ranking-page { height: 100vh; display: flex; flex-direction: column; background: var(--color-bg); overflow: hidden; }
.page-header {
  display: flex; align-items: center; gap: 12px; padding: 10px 16px;
  background: var(--color-surface); border-bottom: 1px solid var(--color-border);
}
.btn-back { background: transparent; border: none; color: var(--color-text-dim); cursor: pointer; display: flex; }
.page-header h2 { flex: 1; font-size: 15px; }

.top3 {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 8px;
  padding: 20px 16px 10px;
  background: linear-gradient(to bottom, var(--color-surface-2), transparent);
  flex-shrink: 0;
}
.podium-item { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.crown { font-size: 20px; }
.podium-avatar {
  width: 44px; height: 44px;
  border-radius: 50%;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; font-weight: 700;
  color: var(--color-text);
}
.podium-avatar.gold { border-color: var(--color-gold); box-shadow: 0 0 12px rgba(255,215,0,0.4); }
.podium-name { font-size: 12px; color: var(--color-text-dim); }
.podium-score { font-size: 13px; font-weight: 700; color: var(--color-text); }
.podium-block {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 13px; font-weight: 800;
}
.rank1 .podium-block { background: var(--color-gold); color: #1a0a00; min-width: 50px; text-align: center; }
.rank2 .podium-block { background: #a0a0a0; color: #111; min-width: 44px; text-align: center; }
.rank3 .podium-block { background: #cd7f32; color: #111; min-width: 44px; text-align: center; }
.rank1 { order: 2; }
.rank2 { order: 1; }
.rank3 { order: 3; }

.list-section { flex: 1; overflow-y: auto; padding: 8px 16px 16px; }
.loading { text-align: center; color: var(--color-text-mute); padding: 20px; font-size: 13px; }

.rank-list { display: flex; flex-direction: column; gap: 6px; }
.rank-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  transition: all var(--dur-normal) var(--ease-out);
}
.rank-item.is-me { border-color: var(--color-primary); background: rgba(232,160,32,0.06); }

.position { width: 24px; text-align: center; font-size: 13px; font-weight: 700; color: var(--color-text-dim); }
.rank-avatar {
  width: 34px; height: 34px; border-radius: 50%;
  background: var(--color-surface-2);
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700;
  flex-shrink: 0;
}
.rank-info { flex: 1; }
.rank-name { font-size: 13px; font-weight: 600; display: block; }
.rank-tag  { font-size: 11px; font-weight: 600; }
.rank-stats { text-align: right; }
.rank-score { font-size: 15px; font-weight: 700; color: var(--color-primary); display: block; }
.rank-rate  { font-size: 11px; color: var(--color-text-mute); }

.rank-item-enter-active { transition: all 0.3s var(--ease-spring); }
.rank-item-enter-from   { opacity: 0; transform: translateX(20px); }
.rank-item-move         { transition: transform 0.3s var(--ease-out); }
</style>
