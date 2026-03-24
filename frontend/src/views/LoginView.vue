<template>
  <div class="login-page">
    <!-- 背景棋盘装饰 -->
    <div class="bg-deco" aria-hidden="true">
      <div v-for="i in 15" :key="i" class="bg-line h" />
      <div v-for="i in 15" :key="'v'+i" class="bg-line v" />
    </div>

    <transition name="slide-up" appear>
      <div class="login-card card">
        <!-- Logo -->
        <div class="logo">
          <div class="logo-stones">
            <span class="stone black" />
            <span class="stone white" />
          </div>
          <h1>五子天下</h1>
          <p>在线五子棋对战平台</p>
        </div>

        <!-- Tab 切换 -->
        <div class="tabs">
          <button
            v-for="tab in tabs" :key="tab.id"
            :class="['tab', { active: activeTab === tab.id }]"
            @click="activeTab = tab.id"
          >{{ tab.label }}</button>
        </div>

        <!-- 登录表单 -->
        <transition name="fade" mode="out-in">
          <form v-if="activeTab === 'login'" key="login" @submit.prevent="handleLogin" class="form">
            <div class="field">
              <label>手机号</label>
              <input v-model="form.phone" type="tel" placeholder="请输入手机号" maxlength="11" />
            </div>
            <div class="field">
              <label>密码</label>
              <input v-model="form.password" type="password" placeholder="请输入密码" />
            </div>
            <div v-if="error" class="error-msg">{{ error }}</div>
            <button type="submit" class="btn btn-primary submit-btn" :disabled="loading">
              <span v-if="loading" class="spinner" />
              {{ loading ? '登录中...' : '登 录' }}
            </button>
          </form>

          <!-- 注册表单 -->
          <form v-else key="register" @submit.prevent="handleRegister" class="form">
            <div class="field">
              <label>手机号</label>
              <input v-model="form.phone" type="tel" placeholder="请输入手机号" maxlength="11" />
            </div>
            <div class="field">
              <label>昵称</label>
              <input v-model="form.nickname" type="text" placeholder="2-20个字符" maxlength="20" />
            </div>
            <div class="field">
              <label>密码</label>
              <input v-model="form.password" type="password" placeholder="6-32位密码" />
            </div>
            <div v-if="error" class="error-msg">{{ error }}</div>
            <button type="submit" class="btn btn-primary submit-btn" :disabled="loading">
              <span v-if="loading" class="spinner" />
              {{ loading ? '注册中...' : '立即注册' }}
            </button>
          </form>
        </transition>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { authApi } from '@/api/auth'
import { initSocket } from '@/socket'

const router    = useRouter()
const userStore = useUserStore()

const tabs = [
  { id: 'login',    label: '登录' },
  { id: 'register', label: '注册' },
]
const activeTab = ref<'login' | 'register'>('login')

const form = ref({ phone: '', password: '', code: '', nickname: '' })
const error       = ref('')
const loading     = ref(false)
const codeLoading = ref(false)
const codeCooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null

async function sendCode() {
  if (!form.value.phone.match(/^1[3-9]\d{9}$/)) {
    error.value = '请输入正确的手机号'
    return
  }
  codeLoading.value = true
  error.value = ''
  try {
    await authApi.sendCode(form.value.phone)
    codeCooldown.value = 60
    cooldownTimer = setInterval(() => {
      codeCooldown.value--
      if (codeCooldown.value <= 0 && cooldownTimer) {
        clearInterval(cooldownTimer)
        cooldownTimer = null
      }
    }, 1000)
  } catch (e: any) {
    error.value = e.message
  } finally {
    codeLoading.value = false
  }
}

async function handleLogin() {
  error.value = ''
  if (!form.value.phone || !form.value.password) {
    error.value = '请填写手机号和密码'
    return
  }
  loading.value = true
  try {
    const res: any = await authApi.login({ phone: form.value.phone, password: form.value.password })
    userStore.setAuth(res.token, res.user)
    initSocket(res.token)
    router.replace({ name: 'Lobby' })
  } catch (e: any) {
    error.value = e.message
    shakeCard()
  } finally {
    loading.value = false
  }
}

async function handleRegister() {
  error.value = ''
  if (!form.value.phone || !form.value.nickname || !form.value.password) {
    error.value = '请填写所有必填项'
    return
  }
  loading.value = true
  try {
    const res: any = await authApi.register({
      phone:    form.value.phone,
      nickname: form.value.nickname,
      password: form.value.password,
    })
    userStore.setAuth(res.token, res.user)
    initSocket(res.token)
    router.replace({ name: 'Lobby' })
  } catch (e: any) {
    error.value = e.message
    shakeCard()
  } finally {
    loading.value = false
  }
}

// 错误抖动动画
const cardShaking = ref(false)
function shakeCard() {
  cardShaking.value = true
  setTimeout(() => { cardShaking.value = false }, 500)
}

onUnmounted(() => {
  if (cooldownTimer) clearInterval(cooldownTimer)
})
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--color-bg);
  position: relative;
  overflow: hidden;
}

/* 背景棋盘装饰 */
.bg-deco {
  position: absolute;
  inset: 0;
  opacity: 0.04;
  pointer-events: none;
}
.bg-line { position: absolute; background: var(--color-primary); }
.bg-line.h { height: 1px; width: 100%; top: calc(var(--i, 0) * 6.67%); }
.bg-line.v { width: 1px;  height: 100%; left: calc(var(--i, 0) * 6.67%); }

.login-card {
  width: 100%;
  max-width: 400px;
  padding: 32px 28px 28px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.logo {
  text-align: center;
  margin-bottom: 28px;
}

.logo-stones {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-bottom: 12px;
}

.stone {
  display: block;
  width: 28px;
  height: 28px;
  border-radius: 50%;
}
.stone.black {
  background: radial-gradient(circle at 35% 35%, #666, #000);
  box-shadow: 0 2px 6px rgba(0,0,0,0.5);
}
.stone.white {
  background: radial-gradient(circle at 35% 35%, #fff, #ccc);
  box-shadow: 0 2px 6px rgba(0,0,0,0.3);
}

.logo h1 {
  font-size: 26px;
  font-weight: 800;
  color: var(--color-primary);
  letter-spacing: 3px;
  text-shadow: 0 0 20px rgba(232, 160, 32, 0.4);
}
.logo p {
  font-size: 12px;
  color: var(--color-text-dim);
  margin-top: 4px;
  letter-spacing: 1px;
}

.tabs {
  display: flex;
  gap: 0;
  margin-bottom: 24px;
  background: var(--color-surface-2);
  border-radius: 8px;
  padding: 3px;
}
.tab {
  flex: 1;
  padding: 8px;
  border: none;
  background: transparent;
  color: var(--color-text-dim);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 6px;
  transition: all var(--dur-normal) var(--ease-out);
}
.tab.active {
  background: var(--color-primary);
  color: #1a0a00;
}

.form { display: flex; flex-direction: column; gap: 16px; }

.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-size: 13px; color: var(--color-text-dim); }
.field input {
  width: 100%;
  padding: 11px 14px;
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text);
  font-size: 15px;
  outline: none;
  transition: border-color var(--dur-fast);
}
.field input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(232, 160, 32, 0.1);
}
.field input::placeholder { color: var(--color-text-mute); }

.code-field { position: relative; }
.code-field input { padding-right: 110px; }
.btn-code {
  position: absolute;
  right: 6px; bottom: 6px;
  padding: 5px 10px;
  background: rgba(232, 160, 32, 0.12);
  border: 1px solid rgba(232, 160, 32, 0.3);
  border-radius: 6px;
  color: var(--color-primary);
  font-size: 12px;
  cursor: pointer;
  transition: all var(--dur-fast);
  white-space: nowrap;
}
.btn-code:hover:not(:disabled) { background: rgba(232, 160, 32, 0.2); }
.btn-code:disabled { opacity: 0.5; cursor: not-allowed; }

.error-msg {
  font-size: 13px;
  color: #f44336;
  padding: 8px 12px;
  background: rgba(244, 67, 54, 0.08);
  border-radius: 6px;
  border: 1px solid rgba(244, 67, 54, 0.2);
}

.submit-btn {
  width: 100%;
  padding: 13px;
  font-size: 16px;
  letter-spacing: 2px;
  margin-top: 4px;
}

.spinner {
  display: inline-block;
  width: 14px; height: 14px;
  border: 2px solid rgba(26,10,0,0.3);
  border-top-color: #1a0a00;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }
</style>
