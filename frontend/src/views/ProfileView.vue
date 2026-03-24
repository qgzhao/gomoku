<template>
  <div class="profile-page">
    <header class="page-header">
      <button class="btn-back" @click="router.back()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
      </button>
      <h2>个人中心</h2>
      <button class="btn btn-ghost logout-btn" @click="logout">退出</button>
    </header>

    <div class="content" v-if="userStore.profile">
      <!-- 用户信息卡 -->
      <div class="user-hero card">
        <div class="hero-avatar">{{ userStore.profile.nickname.slice(0, 1) }}</div>
        <div class="hero-info">
          <h3>{{ userStore.profile.nickname }}</h3>
          <span class="rank-badge" :style="{ background: rankColor + '22', color: rankColor }">
            {{ userStore.profile.rankName }}
          </span>
          <p class="phone">{{ userStore.profile.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') }}</p>
        </div>
        <div class="hero-score">
          <div class="score-num">{{ userStore.profile.score }}</div>
          <div class="score-label">积分</div>
        </div>
      </div>

      <!-- 战绩统计 -->
      <div class="stats card">
        <div class="stat-item">
          <div class="stat-num win">{{ userStore.profile.winCount }}</div>
          <div class="stat-label">胜</div>
        </div>
        <div class="stat-divider" />
        <div class="stat-item">
          <div class="stat-num">{{ userStore.profile.drawCount }}</div>
          <div class="stat-label">和</div>
        </div>
        <div class="stat-divider" />
        <div class="stat-item">
          <div class="stat-num lose">{{ userStore.profile.loseCount }}</div>
          <div class="stat-label">负</div>
        </div>
        <div class="stat-divider" />
        <div class="stat-item">
          <div class="stat-num">{{ winRate }}%</div>
          <div class="stat-label">胜率</div>
        </div>
        <div class="stat-divider" />
        <div class="stat-item">
          <div class="stat-num streak">{{ userStore.profile.streakWin }}</div>
          <div class="stat-label">连胜</div>
        </div>
      </div>

      <!-- 对局记录（懒加载） -->
      <div class="records-section">
        <h3 class="section-title">最近对局</h3>
        <div v-if="loading" class="loading">加载中...</div>
        <div v-else-if="records.length === 0" class="empty">暂无对局记录</div>
        <div v-else class="records-list">
          <div
            v-for="r in records" :key="r.id"
            :class="['record-item', getRecordResult(r)]"
          >
            <div class="record-result-tag">{{ getRecordLabel(r) }}</div>
            <div class="record-vs">
              <span>{{ getOpponent(r).nickname }}</span>
            </div>
            <div class="record-score" :class="getRecordResult(r)">
              {{ getScoreChange(r) }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { http } from '@/api/http'
import { disconnectSocket } from '@/socket'

const router    = useRouter()
const userStore = useUserStore()
const records   = ref<any[]>([])
const loading   = ref(true)

const RANK_COLORS = [
  '#8B7355','#A0A0A0','#7EC8E3','#4CAF50',
  '#2196F3','#9C27B0','#FF5722','#E91E63','#FF9800','#FFD700',
]
const rankColor = computed(() => RANK_COLORS[(userStore.profile?.rank ?? 1) - 1])

const winRate = computed(() => {
  const u = userStore.profile
  if (!u) return 0
  const total = u.winCount + u.loseCount
  return total > 0 ? Math.round(u.winCount / total * 100) : 0
})

onMounted(async () => {
  try {
    const res: any = await http.get('/user/me/records', { params: { limit: 20 } })
    records.value = res.records
  } finally {
    loading.value = false
  }
})

function getOpponent(r: any) {
  return r.blackPlayer.id === userStore.profile?.id ? r.whitePlayer : r.blackPlayer
}

function getScoreChange(r: any) {
  const isBlack = r.blackPlayer.id === userStore.profile?.id
  const change  = isBlack ? r.blackScoreChange : r.whiteScoreChange
  return change >= 0 ? `+${change}` : `${change}`
}

function getRecordResult(r: any) {
  if (!r.winnerId) return 'draw'
  return r.winnerId === userStore.profile?.id ? 'win' : 'lose'
}

function getRecordLabel(r: any) {
  const result = getRecordResult(r)
  return { win: '胜', lose: '负', draw: '和' }[result]
}

function logout() {
  disconnectSocket()
  userStore.logout()
  router.replace({ name: 'Login' })
}
</script>

<style scoped>
.profile-page { height: 100vh; display: flex; flex-direction: column; background: var(--color-bg); overflow: hidden; }

.page-header {
  display: flex; align-items: center; gap: 12px; padding: 10px 16px;
  background: var(--color-surface); border-bottom: 1px solid var(--color-border);
}
.btn-back { background: transparent; border: none; color: var(--color-text-dim); cursor: pointer; display: flex; }
.page-header h2 { flex: 1; font-size: 15px; }
.logout-btn { font-size: 13px; padding: 6px 12px; }

.content { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }

.user-hero {
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.hero-avatar {
  width: 56px; height: 56px;
  border-radius: 50%;
  background: var(--color-primary-dim);
  display: flex; align-items: center; justify-content: center;
  font-size: 24px; font-weight: 700;
  color: #1a0a00;
  flex-shrink: 0;
}
.hero-info { flex: 1; }
.hero-info h3 { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
.hero-info .rank-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 12px; font-weight: 700; }
.hero-info .phone { font-size: 12px; color: var(--color-text-mute); margin-top: 4px; }
.hero-score { text-align: center; }
.score-num { font-size: 26px; font-weight: 800; color: var(--color-primary); }
.score-label { font-size: 11px; color: var(--color-text-mute); }

.stats { display: flex; align-items: center; padding: 16px; }
.stat-item { flex: 1; text-align: center; }
.stat-num { font-size: 20px; font-weight: 800; }
.stat-num.win    { color: var(--color-win); }
.stat-num.lose   { color: var(--color-lose); }
.stat-num.streak { color: var(--color-primary); }
.stat-label { font-size: 11px; color: var(--color-text-mute); margin-top: 2px; }
.stat-divider { width: 1px; height: 30px; background: var(--color-border); }

.section-title { font-size: 14px; font-weight: 700; margin-bottom: 10px; color: var(--color-text-dim); }
.loading, .empty { text-align: center; color: var(--color-text-mute); padding: 20px; font-size: 13px; }

.records-list { display: flex; flex-direction: column; gap: 6px; }
.record-item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 14px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  border-left: 3px solid;
}
.record-item.win  { border-left-color: var(--color-win); }
.record-item.lose { border-left-color: var(--color-lose); }
.record-item.draw { border-left-color: #9e9e9e; }

.record-result-tag { font-size: 12px; font-weight: 700; min-width: 20px; }
.record-item.win  .record-result-tag { color: var(--color-win); }
.record-item.lose .record-result-tag { color: var(--color-lose); }
.record-item.draw .record-result-tag { color: #9e9e9e; }

.record-vs { flex: 1; font-size: 13px; color: var(--color-text-dim); }
.record-score { font-size: 14px; font-weight: 700; }
.record-score.win  { color: var(--color-win); }
.record-score.lose { color: var(--color-lose); }
.record-score.draw { color: #9e9e9e; }
</style>
