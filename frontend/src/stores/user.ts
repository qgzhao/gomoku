import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { http } from '@/api/http'

export interface UserInfo {
  id: string
  phone: string
  nickname: string
  avatar: string | null
  score: number
  rank: number
  rankName: string
  winCount: number
  loseCount: number
  drawCount: number
  streakWin: number
}

export const useUserStore = defineStore('user', () => {
  const token   = ref<string | null>(localStorage.getItem('token'))
  const profile = ref<UserInfo | null>(null)

  const isLoggedIn = computed(() => !!token.value)

  function setAuth(t: string, user: UserInfo) {
    token.value   = t
    profile.value = user
    localStorage.setItem('token', t)
  }

  async function fetchProfile() {
    if (!token.value) return
    try {
      const data = await http.get('/user/me') as UserInfo
      profile.value = data
    } catch {
      logout()
    }
  }

  function logout() {
    token.value   = null
    profile.value = null
    localStorage.removeItem('token')
  }

  function updateScore(newScore: number, newRank: number, rankName: string) {
    if (profile.value) {
      profile.value.score    = newScore
      profile.value.rank     = newRank
      profile.value.rankName = rankName
    }
  }

  return { token, profile, isLoggedIn, setAuth, fetchProfile, logout, updateScore }
})
