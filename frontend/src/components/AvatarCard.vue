<template>
  <div :class="['avatar-card', `size-${size}`]">
    <div class="avatar" :style="{ background: avatarBg }">
      <img v-if="user?.avatar" :src="user.avatar" alt="" />
      <span v-else class="initials">{{ initials }}</span>
    </div>
    <div v-if="size !== 'sm'" class="info">
      <span class="nickname">{{ user?.nickname ?? '---' }}</span>
      <span class="rank-badge" :style="{ background: rankColor + '22', color: rankColor }">
        {{ user?.rankName ?? '棋童' }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { UserInfo } from '@/stores/user'

const props = defineProps<{
  user: UserInfo | null | undefined
  size?: 'sm' | 'md' | 'lg'
}>()

const RANK_COLORS = [
  '#8B7355','#A0A0A0','#7EC8E3','#4CAF50',
  '#2196F3','#9C27B0','#FF5722','#E91E63','#FF9800','#FFD700',
]

const initials   = computed(() => props.user?.nickname?.slice(0, 1) ?? '?')
const rankColor  = computed(() => RANK_COLORS[(props.user?.rank ?? 1) - 1])
const avatarBg   = computed(() => {
  const colors = ['#c8a060','#7a5a30','#5a3a20','#9a7040']
  const hash   = (props.user?.id ?? '0').split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return colors[hash % colors.length]
})
</script>

<style scoped>
.avatar-card {
  display: flex;
  align-items: center;
  gap: 8px;
}
.avatar {
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: rgba(255,255,255,0.9);
}
.avatar img { width: 100%; height: 100%; object-fit: cover; }

.size-sm .avatar { width: 32px; height: 32px; font-size: 14px; }
.size-md .avatar { width: 40px; height: 40px; font-size: 16px; }
.size-lg .avatar { width: 52px; height: 52px; font-size: 20px; }

.info { display: flex; flex-direction: column; gap: 2px; }
.nickname { font-size: 14px; font-weight: 600; color: var(--color-text); }

.rank-badge {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  width: fit-content;
}
</style>
