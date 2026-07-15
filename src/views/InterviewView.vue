<template>
  <div class="interview-page">
    <AppHeader mode="interview" @endInterview="confirmEnd" />

    <!-- 初始化加载中 -->
    <div v-if="initializing" class="init-loading">
      <div class="init-card">
        <div class="spinner-ring" />
        <p class="init-title">面试准备中</p>
        <p class="init-step">{{ initStep }}</p>
        <ul class="step-list">
          <li v-for="(s, i) in STEPS" :key="i" class="step-item" :class="stepClass(i)">
            <span class="step-icon">
              <span v-if="stepClass(i) === 'done'">✓</span>
              <span v-else-if="stepClass(i) === 'active'" class="dot-spin" />
              <span v-else class="dot-wait" />
            </span>
            {{ s }}
          </li>
        </ul>
      </div>
    </div>

    <!-- 初始化失败提示 -->
    <div v-else-if="initError" class="init-error">
      <p>{{ initError }}</p>
      <div style="display:flex;gap:10px;">
        <button v-if="canRetry" class="btn btn-primary" @click="startInit">重试</button>
        <button class="btn btn-ghost" @click="goChat">返回主页</button>
      </div>
    </div>

    <main v-else class="main-area">
      <!-- AI 面试官区域 -->
      <div class="ai-panel card">
        <div class="ai-avatar" :class="{ speaking: state === 'ai' }">
          <div class="avatar-ring" />
          <span class="avatar-icon">🤖</span>
        </div>
        <p class="ai-label">{{ stateLabel }}</p>
        <WaveForm
          :level="waveLevel"
          :active="state === 'ai'"
          :color="state === 'ai' ? '#60a5fa' : '#374151'"
          :width="320"
          :height="72"
        />
      </div>

      <!-- 对话记录 -->
      <div class="transcript-panel card" ref="transcriptEl">
        <div v-if="transcript.length === 0" class="empty-transcript">
          面试开始后，对话内容将显示在这里
        </div>
        <div v-for="(msg, i) in transcript" :key="i" class="msg" :class="msg.role">
          <span class="msg-role">{{ msg.role === 'ai' ? '面试官' : '你' }}</span>
          <p class="msg-text">{{ msg.text }}</p>
        </div>
      </div>
    </main>

    <!-- 底部用户操作区 -->
    <footer v-if="!initializing && !initError" class="bottom-bar">
      <div class="user-wave-wrap">
        <WaveForm
          :level="waveLevel"
          :active="state === 'user'"
          color="#22c55e"
          :width="200"
          :height="48"
        />
        <span class="mic-label">{{ state === 'user' ? '正在说话…' : '等待回答' }}</span>
      </div>
      <div class="controls">
        <button class="btn btn-ghost" @click="toggleMute">
          {{ muted ? '🔇 已静音' : '🎙️ 麦克风' }}
        </button>
        <div class="timer" :class="{ warning: elapsed > 1500 }">{{ formatTime(elapsed) }}</div>
      </div>
    </footer>

    <!-- 结束确认弹窗 -->
    <div v-if="showEndModal" class="modal-overlay" @click.self="showEndModal = false">
      <div class="modal card">
        <h3>结束本次面试？</h3>
        <p>确认后将结束语音连接并返回主页。</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="showEndModal = false">继续面试</button>
          <button class="btn btn-danger" @click="endInterview">确认结束</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import WaveForm from '../components/interview/WaveForm.vue'
import { useAgora } from '../composables/useAgora'
import { useSessionStore } from '../stores/session'
import api from '../api/http'
import sessionApi from '../api/session'

const router  = useRouter()
const session = useSessionStore()

const { state, waveLevel, transcript, join, leave, setMuted, disableMic, enableMic, setAgentRtcUid, onAgentLeft } = useAgora()


const elapsed            = ref(0)
const muted              = ref(false)
const showEndModal       = ref(false)
const transcriptEl       = ref(null)
const interviewSessionId = ref(null)
const initError          = ref(null)
const canRetry           = ref(false)
const initializing       = ref(false)
const currentStep        = ref(-1)

const STEPS = ['生成面试题目', '创建语音会话', '连接语音频道', '启动 AI 助手']

const initStep = computed(() => currentStep.value >= 0 ? STEPS[currentStep.value] + '…' : '准备中…')

function stepClass(i) {
  if (i < currentStep.value) return 'done'
  if (i === currentStep.value) return 'active'
  return 'pending'
}

let timer = null
let eventSource = null

const stateLabel = computed(() => ({
  ai:   'AI 面试官正在说话',
  user: '请回答问题',
  idle: '思考中…',
}[state.value] ?? '初始化中…'))

function formatTime(s) {
  const m   = Math.floor(s / 60).toString().padStart(2, '0')
  const sec = (s % 60).toString().padStart(2, '0')
  return `${m}:${sec}`
}

function toggleMute() {
  muted.value = !muted.value
  setMuted(muted.value)
}

function confirmEnd() { showEndModal.value = true }

function goChat() {
  router.push({ name: 'Chat', query: { userId: session.userId } })
}

async function endInterview() {
  clearInterval(timer)
  eventSource?.close()
  await leave()
  try { await sessionApi.post('/session/stop', { user_id: session.userId }) } catch {}
  session.clearInterview()
  router.push({ name: 'Chat', query: { userId: session.userId } })
}

watch(transcript, async () => {
  await nextTick()
  if (transcriptEl.value) transcriptEl.value.scrollTop = transcriptEl.value.scrollHeight
}, { deep: true })

async function startInit() {
  if (!session.selected?.ps_id) {
    initError.value = '未选择申请记录，请从主页重新进入面试设置'
    canRetry.value = false
    return
  }
  initError.value  = null
  canRetry.value   = false
  initializing.value = true
  currentStep.value  = 0
  clearInterval(timer)
  transcript.value = []

  try {
    // 1. 生成面试题目
    const initRes = await api.post('/interview/init', {
      user_id: session.userId,
      ps_id:   session.selected.ps_id,
    }, { timeout: 90000 })
    const { session_id, professor_text } = initRes.data
    interviewSessionId.value = session_id

    // 2. 创建语音会话
    currentStep.value = 1
    const createRes = await sessionApi.post('/session/create', { user_id: session.userId })
    const { uid, channel_name, token, app_id } = createRes.data

    // 3. 连接声网频道
    currentStep.value = 2
    await join({ appId: app_id, channel: channel_name, token, uid })

    // 4. 启动 AI Agent
    currentStep.value = 3
    const startRes = await sessionApi.post('/session/start', {
      user_id:    session.userId,
      session_id: session_id,
      greeting:   professor_text,
    })
    setAgentRtcUid(startRes.data.agent_rtc_uid)

    initializing.value = false
    currentStep.value  = -1

    // 5. 订阅字幕 SSE
    eventSource?.close()
    eventSource = new EventSource(`${import.meta.env.VITE_API_URL}/session/transcript-stream?session_id=${session_id}`)
    eventSource.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.role === 'mic' && msg.text === 'off') {
          disableMic()
        } else if (msg.role && msg.text) {
          transcript.value.push({ role: msg.role, text: msg.text })
        }
      } catch {}
    }

    // 6. Agent 离开后跳报告页
    onAgentLeft(() => {
      clearInterval(timer)
      eventSource?.close()
      router.push({
        name:  'Report',
        query: { sessionId: session_id, userId: session.userId },
      })
    })

    timer = setInterval(() => elapsed.value++, 1000)
  } catch (err) {
    initializing.value = false
    currentStep.value  = -1
    canRetry.value = true
    if (err.code === 'ECONNABORTED') {
      initError.value = '初始化超时，请重试（AI 题目生成需要约 30 秒）'
    } else {
      initError.value = err.response?.data?.detail ?? '面试初始化失败，请检查网络后重试'
    }
  }
}

onMounted(startInit)

onUnmounted(() => {
  clearInterval(timer)
  eventSource?.close()
  leave()
})
</script>

<style scoped>
.interview-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.init-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.init-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 48px;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  min-width: 300px;
}

.spinner-ring {
  width: 48px;
  height: 48px;
  border: 3px solid var(--c-border);
  border-top-color: var(--c-accent);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.init-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--c-text);
}

.init-step {
  font-size: 13px;
  color: var(--c-accent);
  min-height: 18px;
}

.step-list {
  list-style: none;
  padding: 0;
  margin: 4px 0 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.step-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--c-text-muted);
  transition: color 0.2s;
}

.step-item.done   { color: var(--c-text); }
.step-item.active { color: var(--c-accent); font-weight: 500; }

.step-icon {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: inherit;
  flex-shrink: 0;
}

.step-item.done .step-icon { color: #22c55e; }

.dot-spin {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

.dot-wait {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-border);
}

.init-error {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: var(--c-danger);
  font-size: 15px;
}

.main-area {
  flex: 1;
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 20px;
  padding: 20px 24px;
  overflow: hidden;
}

.ai-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px 24px;
}
.ai-avatar {
  position: relative;
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.avatar-ring {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 2px solid var(--c-border);
  transition: border-color 0.3s, box-shadow 0.3s;
}
.ai-avatar.speaking .avatar-ring {
  border-color: var(--c-wave);
  box-shadow: 0 0 20px rgba(96,165,250,0.4);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 20px rgba(96,165,250,0.4); }
  50%       { box-shadow: 0 0 36px rgba(96,165,250,0.7); }
}
.avatar-icon { font-size: 40px; }
.ai-label { font-size: 13px; color: var(--c-text-muted); }

.transcript-panel {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
}
.empty-transcript {
  color: var(--c-text-muted);
  font-size: 14px;
  text-align: center;
  margin: auto;
}
.msg { display: flex; flex-direction: column; gap: 4px; }
.msg.ai   { align-items: flex-start; }
.msg.user { align-items: flex-end; }
.msg-role { font-size: 12px; color: var(--c-text-muted); }
.msg-text {
  max-width: 85%;
  padding: 10px 14px;
  border-radius: var(--r-md);
  font-size: 14px;
  line-height: 1.6;
}
.msg.ai   .msg-text { background: var(--c-surface); border: 1px solid var(--c-border); }
.msg.user .msg-text { background: var(--c-accent); color: #fff; }

.bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
  border-top: 1px solid var(--c-border);
  flex-shrink: 0;
}
.user-wave-wrap { display: flex; align-items: center; gap: 12px; }
.mic-label { font-size: 13px; color: var(--c-text-muted); }
.controls { display: flex; align-items: center; gap: 16px; }
.timer {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 2px;
  color: var(--c-text-muted);
}
.timer.warning { color: var(--c-danger); }

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.modal { max-width: 380px; width: 100%; }
.modal h3 { font-size: 18px; margin-bottom: 10px; }
.modal p  { color: var(--c-text-muted); font-size: 14px; margin-bottom: 24px; }
.modal-actions { display: flex; gap: 10px; justify-content: flex-end; }
</style>
