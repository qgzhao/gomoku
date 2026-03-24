<template>
  <router-view v-slot="{ Component, route }">
    <transition :name="route.meta.transition as string || 'fade'" mode="out-in">
      <component :is="Component" :key="route.path" />
    </transition>
  </router-view>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useUserStore } from '@/stores/user'
import { initSocket } from '@/socket'

const userStore = useUserStore()

onMounted(async () => {
  if (userStore.token) {
    await userStore.fetchProfile()
    initSocket(userStore.token)
  }
})
</script>
