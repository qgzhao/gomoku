<template>
  <div :class="['room-card', `status-${room.status}`]" @click="handleClick">
    <div class="status-bar" />
    <div class="room-header">
      <span class="room-name">{{ room.name }}</span>
      <span :class="['status-dot', room.status]" />
    </div>

    <div class="players">
      <PlayerSlot :player="room.black" color="black" />
      <div class="vs">VS</div>
      <PlayerSlot :player="room.white" color="white" />
    </div>

    <div class="room-footer">
      <span class="spectator-count" v-if="room.spectators?.length">
        👁 {{ room.spectators.length }}
      </span>
      <span :class="['status-label', room.status]">
        {{ statusLabel }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import PlayerSlot from './PlayerSlot.vue'

const props = defineProps<{
  room: any
  myUserId?: string
}>()

const emit = defineEmits<{
  join: [id: string]
  spectate: [id: string]
}>()

const statusLabel = computed(() => {
  if (props.room.status === 'playing')  return '对战中'
  if (props.room.status === 'waiting' && props.room.black) return '等待中'
  return '空闲'
})

function handleClick() {
  if (props.room.status === 'playing') {
    emit('spectate', props.room.id)
  } else {
    emit('join', props.room.id)
  }
}
</script>

<style scoped>
.room-card {
  position: relative;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  transition: all var(--dur-normal) var(--ease-out);
  overflow: hidden;
}
.room-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 20px rgba(0,0,0,0.3);
  border-color: rgba(255, 200, 100, 0.3);
}
.room-card:active { transform: translateY(0) scale(0.98); }

.status-bar {
  position: absolute;
  left: 0; top: 0; bottom: 0;
  width: 3px;
  border-radius: 10px 0 0 10px;
}
.status-playing  .status-bar { background: var(--color-primary); }
.status-waiting  .status-bar { background: #4CAF50; }

.room-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.room-name { font-size: 13px; font-weight: 600; color: var(--color-text); }

.status-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
}
.status-dot.playing { background: var(--color-primary); box-shadow: 0 0 6px var(--color-primary); animation: pulse 2s infinite; }
.status-dot.waiting { background: #4CAF50; }

.players {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.vs {
  font-size: 11px;
  font-weight: 800;
  color: var(--color-text-mute);
  flex-shrink: 0;
}

.room-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
}
.spectator-count { font-size: 11px; color: var(--color-text-mute); }
.status-label {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 8px;
}
.status-label.playing { background: rgba(232,160,32,0.15); color: var(--color-primary); }
.status-label.waiting { background: rgba(76,175,80,0.15);  color: #4CAF50; }
</style>
