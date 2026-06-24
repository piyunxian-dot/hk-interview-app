<template>
  <div class="start-page">
    <div class="start-card">
      <div class="brand">
        <span class="brand-icon">🎓</span>
        <span class="brand-name">港硕升学助手</span>
      </div>

      <template v-if="status === 'loading'">
        <p class="status-text">正在验证邀请链接…</p>
      </template>

      <template v-else-if="status === 'error'">
        <p class="status-text error">{{ errorMsg }}</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import api from '../api/http'

const route   = useRoute()
const router  = useRouter()
const session = useSessionStore()

const status   = ref('loading')
const errorMsg = ref('')

onMounted(async () => {
  const token = route.query.token
  if (!token) {
    errorMsg.value = '邀请链接无效，缺少 token 参数'
    status.value = 'error'
    return
  }
  try {
    const res = await api.get('/users/by-token', { params: { token } })
    const userId = res.data.user_id
    session.setUserId(userId)
    router.replace({ name: 'Chat', query: { userId } })
  } catch (err) {
    errorMsg.value = err.response?.status === 404
      ? '邀请链接无效或已失效'
      : '验证失败，请稍后重试'
    status.value = 'error'
  }
})
</script>

<style scoped>
.start-page {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-bg);
}
.start-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 48px 40px;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  min-width: 280px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
}
.brand-icon { font-size: 28px; }
.brand-name { font-size: 18px; font-weight: 600; color: var(--c-text); }

.status-text {
  font-size: 14px;
  color: var(--c-text-muted);
}
.status-text.error { color: var(--c-danger); }
</style>
