<template>
  <div class="player-slot">
    <div v-if="player" class="player-info">
      <div class="stone-icon" :class="color" />
      <span class="player-name">{{ player.nickname }}</span>
    </div>
    <div v-else class="empty-slot">
      <div class="stone-icon empty" :class="color" />
      <span class="waiting-text">等待...</span>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  player: { nickname: string; rank: number } | null
  color: 'black' | 'white'
}>()
</script>

<style scoped>
.player-slot { flex: 1; min-width: 0; }

.player-info, .empty-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stone-icon {
  width: 20px; height: 20px;
  border-radius: 50%;
  flex-shrink: 0;
}
.stone-icon.black {
  background: radial-gradient(circle at 35% 35%, #666, #000);
  box-shadow: 0 1px 4px rgba(0,0,0,0.5);
}
.stone-icon.white {
  background: radial-gradient(circle at 35% 35%, #fff, #bbb);
  box-shadow: 0 1px 4px rgba(0,0,0,0.3);
  border: 1px solid rgba(0,0,0,0.1);
}
.stone-icon.empty {
  opacity: 0.25;
  border: 2px dashed var(--color-text-mute);
  background: transparent !important;
  box-shadow: none !important;
}

.player-name {
  font-size: 11px;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 60px;
  text-align: center;
}
.waiting-text { font-size: 10px; color: var(--color-text-mute); }
</style>
