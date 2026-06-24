<template>
  <div class="chat-layout">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="sidebar-top">
        <div class="brand">
          <span class="brand-icon">🎓</span>
          <span class="brand-name">港硕升学助手</span>
        </div>
        <button class="new-chat-btn" @click="newChat">
          <span class="new-chat-icon">+</span> 新对话
        </button>
      </div>

      <div class="sidebar-history">
        <p class="history-label">历史对话</p>
        <p v-if="sessions.length === 0" class="history-empty">暂无历史记录</p>
        <div
          v-for="s in sessions"
          :key="s.session_id"
          class="history-item"
          :class="{ active: s.session_id === activeSessionId }"
          @click="openSession(s.session_id)"
        >{{ s.title }}</div>
      </div>

      <div class="sidebar-bottom">
        <UserMenu />
      </div>
    </aside>

    <!-- 主区域 -->
    <div class="main">
      <!-- 顶栏 -->
      <div class="topbar">
        <button class="interview-btn" @click="showModal = true">🎤 模拟面试</button>
      </div>

      <!-- 欢迎屏 -->
      <div v-if="messages.length === 0" class="welcome-screen">
        <div class="welcome-content">
          <div class="welcome-icon">🎓</div>
          <h1 class="welcome-title">你好，我是港硕升学助手</h1>
          <p class="welcome-sub">专注香港院校研究生申请，解答选校、文书、面试等一切问题</p>

          <div class="suggestions">
            <button
              v-for="s in suggestions"
              :key="s"
              class="suggestion-card"
              @click="onSend(s)"
            >{{ s }}</button>
          </div>
        </div>

        <!-- 输入框放在欢迎屏下方 -->
        <div class="welcome-input">
          <ChatInput :disabled="pending" @send="onSend" />
        </div>
      </div>

      <!-- 对话中 -->
      <template v-else>
        <MessageList :messages="messages" :pending="pending" />
        <ChatInput :disabled="pending" @send="onSend" />
      </template>
    </div>

    <InterviewSetupModal v-if="showModal" @close="showModal = false" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useSessionStore } from '../stores/session'
import MessageList from '../components/chat/MessageList.vue'
import ChatInput from '../components/chat/ChatInput.vue'
import InterviewSetupModal from '../components/interview/InterviewSetupModal.vue'
import UserMenu from '../components/UserMenu.vue'
import api from '../api/http'

const session           = useSessionStore()
const showModal         = ref(false)
const messages          = ref([])
const pending           = ref(false)
const advisorySessionId = ref(null)
const activeSessionId   = ref(null)
const sessions          = ref([])

const suggestions = [
  'HKU 计算机科学硕士申请要求是什么？',
  '如何写一篇出色的 Personal Statement？',
  '港校面试一般会问哪些问题？',
  'GPA 3.5 申请港科大金融科技有希望吗？',
]

async function loadSessions() {
  try {
    const res = await api.get('/advisory/sessions', { params: { user_id: session.userId } })
    sessions.value = res.data
  } catch {}
}

async function openSession(sessionId) {
  if (sessionId === activeSessionId.value) return
  pending.value = true
  try {
    const res = await api.get(`/advisory/sessions/${sessionId}/messages`)
    messages.value = res.data
    advisorySessionId.value = sessionId
    activeSessionId.value   = sessionId
  } catch {
    messages.value = []
  } finally {
    pending.value = false
  }
}

async function newChat() {
  messages.value          = []
  advisorySessionId.value = null
  activeSessionId.value   = null
  await loadSessions()
}

onMounted(loadSessions)

async function onSend(text) {
  messages.value.push({ role: 'user', content: text })
  pending.value = true

  let msgIndex = -1  // 助手消息在 messages 数组中的索引

  function getOrCreateMsg(fallbackContent) {
    if (msgIndex === -1) {
      msgIndex = messages.value.length
      messages.value.push({ role: 'assistant', content: fallbackContent ?? '' })
      pending.value = false
    }
    return messages.value[msgIndex]
  }

  try {
    const body = { message: text, user_id: session.userId }
    if (advisorySessionId.value) body.session_id = advisorySessionId.value

    const res = await fetch(`${import.meta.env.VITE_API_URL}/advisory/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const reader  = res.body.getReader()
    const decoder = new TextDecoder()
    let buf = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buf += decoder.decode(value, { stream: true })
      const lines = buf.split('\n')
      buf = lines.pop()  // 保留未完整的行

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const raw = line.slice(6).trim()
        if (!raw) continue

        let frame
        try { frame = JSON.parse(raw) } catch { continue }

        if (frame.type === 'session_id') {
          const isNew = !advisorySessionId.value
          advisorySessionId.value = frame.session_id
          activeSessionId.value   = frame.session_id
          if (isNew) loadSessions()
        } else if (frame.type === 'chunk') {
          getOrCreateMsg().content += frame.content
        } else if (frame.type === 'error') {
          getOrCreateMsg(`出错了：${frame.content}`)
        }
        // type === 'done'：忽略，reader.read() done=true 时自然结束
      }
    }
  } catch (err) {
    getOrCreateMsg('请求失败，请稍后重试。')
  } finally {
    pending.value = false
  }
}
</script>

<style scoped>
.chat-layout {
  height: 100vh;
  display: flex;
  overflow: hidden;
}

/* ── 侧边栏 ── */
.sidebar {
  width: 260px;
  flex-shrink: 0;
  background: var(--c-surface);
  border-right: 1px solid var(--c-border);
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
}

.sidebar-top { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
}
.brand-icon { font-size: 20px; }
.brand-name { font-size: 15px; font-weight: 600; color: var(--c-text); }

.new-chat-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: var(--r-sm);
  border: 1px solid var(--c-border);
  color: var(--c-text-muted);
  font-size: 14px;
  transition: all 0.15s;
  width: 100%;
}
.new-chat-btn:hover { background: var(--c-bg); color: var(--c-text); }
.new-chat-icon {
  font-size: 18px;
  line-height: 1;
  color: var(--c-text-muted);
}

.sidebar-history {
  flex: 1;
  overflow-y: auto;
  padding: 0 4px;
}
.history-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--c-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 0 8px;
  margin-bottom: 8px;
}
.history-empty {
  font-size: 13px;
  color: var(--c-text-muted);
  padding: 0 8px;
}

.history-item {
  font-size: 13px;
  color: var(--c-text-muted);
  padding: 7px 10px;
  border-radius: var(--r-sm);
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  transition: background 0.15s, color 0.15s;
}
.history-item:hover { background: var(--c-bg); color: var(--c-text); }
.history-item.active { background: var(--c-bg); color: var(--c-text); font-weight: 500; }

.sidebar-bottom {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--c-border);
  padding-top: 12px;
}


/* ── 主区域 ── */
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 24px;
  height: 52px;
  flex-shrink: 0;
}
.interview-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: var(--r-sm);
  background: var(--c-accent);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.15s;
}
.interview-btn:hover { background: var(--c-accent-dim); }

/* 欢迎屏 */
.welcome-screen {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

.welcome-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 24px 24px;
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
}

.welcome-icon { font-size: 48px; margin-bottom: 20px; }
.welcome-title {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 12px;
  text-align: center;
}
.welcome-sub {
  font-size: 15px;
  color: var(--c-text-muted);
  text-align: center;
  margin-bottom: 36px;
  line-height: 1.6;
  max-width: 480px;
}

.suggestions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
}
.suggestion-card {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 14px 16px;
  font-size: 14px;
  color: var(--c-text-muted);
  text-align: left;
  line-height: 1.5;
  transition: all 0.15s;
  cursor: pointer;
}
.suggestion-card:hover {
  border-color: var(--c-accent);
  color: var(--c-text);
  background: rgba(59, 130, 246, 0.06);
}

.welcome-input { flex-shrink: 0; }
</style>
