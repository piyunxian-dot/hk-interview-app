<template>
  <div class="user-menu-wrap" ref="wrapEl">
    <button class="user-badge" @click="menuOpen = !menuOpen">
      <span class="user-avatar">{{ avatarChar }}</span>
      <span class="user-label">{{ displayName }}</span>
      <span class="menu-chevron" :class="{ rotated: menuOpen }">▾</span>
    </button>

    <Transition name="menu">
      <div v-if="menuOpen" class="popup-menu">
        <button class="menu-item" @click="open('info')">👤 用户信息</button>
        <button class="menu-item" @click="open('invite')">✉️ 定向邀请</button>
        <div class="menu-divider" />
        <button class="menu-item muted" @click="open('wechat')">💬 绑定微信</button>
      </div>
    </Transition>
  </div>

  <Teleport to="body">
    <div v-if="dialog" class="dialog-overlay" @click.self="dialog = null">
      <div class="dialog">
        <button class="dialog-close" @click="dialog = null">✕</button>

        <!-- 用户信息 -->
        <template v-if="dialog === 'info'">
          <h3 class="dialog-title">用户信息</h3>
          <div v-if="userInfo" class="info-rows">
            <div class="info-row" style="flex-wrap: wrap; gap: 8px;">
              <span class="info-label">昵称</span>
              <p v-if="nicknameError" class="nickname-error">{{ nicknameError }}</p>
              <template v-if="editingNickname">
                <input
                  class="nickname-input input"
                  v-model="nicknameInput"
                  placeholder="输入昵称"
                  maxlength="20"
                  autofocus
                  @keyup.enter="saveNickname"
                  @keyup.esc="editingNickname = false"
                />
                <button class="nick-action-btn" @click="editingNickname = false" :disabled="nicknameSaving">取消</button>
                <button class="nick-action-btn primary" @click="saveNickname" :disabled="nicknameSaving || !nicknameInput.trim()">
                  {{ nicknameSaving ? '…' : '保存' }}
                </button>
              </template>
              <template v-else>
                <span class="info-value">{{ userInfo.nickname || '未设置' }}</span>
                <button class="edit-nick-btn" @click="editingNickname = true" title="设置昵称">✏️</button>
              </template>
            </div>
            <div class="info-row">
              <span class="info-label">用户 ID</span>
              <span class="info-value mono">{{ userInfo.user_id }}</span>
            </div>
            <div class="referral-section">
              <p class="referral-label">推荐链接</p>
              <p class="referral-desc">把此链接放到文章或视频中，好友通过链接进入后将自动成为你的推荐用户</p>
              <div class="referral-link-row">
                <span class="referral-url">{{ userInfo.referral_link }}</span>
              </div>
              <button class="referral-copy-btn" @click="copy(userInfo.referral_link)">
                {{ copied === 'referral' ? '✓ 已复制' : '复制链接' }}
              </button>
            </div>
          </div>
          <p v-else class="dialog-loading">加载中…</p>
        </template>

        <!-- 推荐链接 -->
        <template v-else-if="dialog === 'referral'">
          <h3 class="dialog-title">推荐链接</h3>
          <p class="dialog-sub">将此链接分享给好友，对方注册时会自动关联到你。</p>
          <div v-if="userInfo" class="link-box">
            <span class="link-text">{{ userInfo.referral_link }}</span>
            <button class="copy-btn" @click="copy(userInfo.referral_link)">
              {{ copied === 'referral' ? '已复制 ✓' : '复制' }}
            </button>
          </div>
          <p v-else class="dialog-loading">加载中…</p>
        </template>

        <!-- 定向邀请 -->
        <template v-else-if="dialog === 'invite'">
          <h3 class="dialog-title">定向邀请</h3>
          <p class="dialog-sub">为特定好友生成专属邀请链接，对方点击后直接进入系统，无需注册。</p>
          <div v-if="inviteLink" class="referral-section" style="margin-top:0;padding-top:0;border-top:none;">
            <div class="referral-link-row">
              <span class="referral-url">{{ inviteLink }}</span>
            </div>
            <button class="referral-copy-btn" @click="copy(inviteLink)">
              {{ copied === 'invite' ? '✓ 已复制' : '复制链接' }}
            </button>
          </div>
          <button v-else class="btn btn-primary generate-btn" :disabled="inviteLoading" @click="generateInvite">
            {{ inviteLoading ? '生成中…' : '生成邀请链接' }}
          </button>
          <p v-if="inviteError" class="dialog-error">{{ inviteError }}</p>
        </template>

        <!-- 设置昵称（暂未开放） -->
        <template v-else-if="dialog === 'nickname'">
          <h3 class="dialog-title">设置昵称</h3>
          <div class="coming-soon-box">
            <span class="coming-soon-icon">🚧</span>
            <p>此功能即将上线，敬请期待。</p>
          </div>
        </template>

        <!-- 绑定微信（暂未开放） -->
        <template v-else-if="dialog === 'wechat'">
          <h3 class="dialog-title">绑定微信</h3>
          <div class="coming-soon-box">
            <span class="coming-soon-icon">🚧</span>
            <p>此功能即将上线，敬请期待。</p>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useSessionStore } from '../stores/session'
import api from '../api/http'

const store   = useSessionStore()
const wrapEl  = ref(null)
const menuOpen = ref(false)
const dialog   = ref(null)

const userInfo       = ref(null)
const inviteLink     = ref(null)
const inviteLoading  = ref(false)
const inviteError    = ref(null)
const copied         = ref(null)
const editingNickname = ref(false)
const nicknameInput   = ref('')
const nicknameSaving  = ref(false)
const nicknameError   = ref(null)

const avatarChar = computed(() => {
  const name = userInfo.value?.nickname || String(store.userId)
  return name.charAt(0).toUpperCase()
})

const displayName = computed(() =>
  userInfo.value?.nickname || `用户 ${String(store.userId).slice(0, 8)}`
)

onMounted(async () => {
  try {
    const res = await api.get(`/users/${store.userId}`)
    userInfo.value = res.data
  } catch {
    // 拉取失败时不报错，仅使用 userId 显示
  }
  document.addEventListener('click', onOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', onOutsideClick)
})

function onOutsideClick(e) {
  if (wrapEl.value && !wrapEl.value.contains(e.target)) {
    menuOpen.value = false
  }
}

function open(action) {
  menuOpen.value        = false
  inviteLink.value      = null
  inviteError.value     = null
  copied.value          = null
  editingNickname.value = false
  nicknameInput.value   = ''
  nicknameError.value   = null
  dialog.value = action
}

async function saveNickname() {
  const name = nicknameInput.value.trim()
  if (!name || nicknameSaving.value) return
  nicknameSaving.value = true
  nicknameError.value  = null
  try {
    const res = await api.patch(`/users/${store.userId}`, { nickname: name })
    userInfo.value.nickname = res.data.nickname
    editingNickname.value   = false
    nicknameInput.value     = ''
  } catch (err) {
    nicknameError.value = err.response?.data?.detail ?? '保存失败，请重试'
  } finally {
    nicknameSaving.value = false
  }
}

async function generateInvite() {
  inviteLoading.value = true
  inviteError.value   = null
  try {
    const res = await api.post('/users/invite', null, {
      params: { caller_user_id: store.userId },
    })
    inviteLink.value = res.data.invite_link
  } catch (err) {
    inviteError.value = err.response?.data?.detail ?? '生成失败，请重试'
  } finally {
    inviteLoading.value = false
  }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    const key = dialog.value === 'referral' ? 'referral' : 'invite'
    copied.value = key
    setTimeout(() => { copied.value = null }, 2000)
  } catch {
    // clipboard API 不可用时不处理
  }
}
</script>

<style scoped>
/* ── Badge ── */
.user-menu-wrap { position: relative; }

.user-badge {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  transition: background 0.15s;
  cursor: pointer;
}
.user-badge:hover { background: var(--c-bg); }

.user-avatar {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--c-accent);
  color: #fff;
  font-size: 13px; font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.user-label {
  flex: 1;
  font-size: 13px;
  color: var(--c-text-muted);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-chevron {
  font-size: 11px;
  color: var(--c-text-muted);
  transition: transform 0.2s;
  flex-shrink: 0;
}
.menu-chevron.rotated { transform: rotate(180deg); }

/* ── Popup menu ── */
.popup-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0; right: 0;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 4px;
  box-shadow: var(--shadow);
  z-index: 50;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px 12px;
  border-radius: var(--r-sm);
  font-size: 13px;
  color: var(--c-text);
  text-align: left;
  transition: background 0.12s;
}
.menu-item:hover { background: var(--c-bg); }
.menu-item.muted { color: var(--c-text-muted); }
.menu-divider {
  height: 1px;
  background: var(--c-border);
  margin: 4px 0;
}

/* menu transition */
.menu-enter-active, .menu-leave-active { transition: opacity 0.15s, transform 0.15s; }
.menu-enter-from, .menu-leave-to { opacity: 0; transform: translateY(6px); }

/* ── Dialog overlay ── */
.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  padding: 24px;
}
.dialog {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  padding: 28px;
  width: 100%;
  max-width: 420px;
  position: relative;
}
.dialog-close {
  position: absolute;
  top: 14px; right: 16px;
  font-size: 15px;
  color: var(--c-text-muted);
  padding: 4px 8px;
  border-radius: 4px;
  transition: color 0.15s;
}
.dialog-close:hover { color: var(--c-text); }
.dialog-title { font-size: 16px; font-weight: 600; margin-bottom: 16px; }
.dialog-sub { font-size: 13px; color: var(--c-text-muted); margin-bottom: 16px; line-height: 1.6; }
.dialog-loading { font-size: 13px; color: var(--c-text-muted); }
.dialog-error { font-size: 12px; color: var(--c-danger); margin-top: 10px; }

/* 用户信息 */
.info-rows { display: flex; flex-direction: column; gap: 10px; }
.info-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: var(--c-bg);
  border-radius: var(--r-sm);
}
.info-label {
  font-size: 12px;
  color: var(--c-text-muted);
  width: 56px;
  flex-shrink: 0;
}
.info-value {
  font-size: 13px;
  color: var(--c-text);
  word-break: break-all;
}
.mono { font-family: 'Courier New', monospace; font-size: 12px; }

.edit-nick-btn {
  margin-left: auto;
  font-size: 13px;
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--c-text-muted);
  transition: color 0.15s;
}
.edit-nick-btn:hover { color: var(--c-text); }

.nickname-input {
  flex: 1;
  padding: 4px 8px;
  font-size: 13px;
  height: 30px;
}
.nick-action-btn {
  flex-shrink: 0;
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 4px;
  border: 1px solid var(--c-border);
  color: var(--c-text-muted);
  transition: all 0.15s;
}
.nick-action-btn:not(.disabled):hover {
  border-color: var(--c-accent);
  color: var(--c-accent);
}
.nick-action-btn.primary {
  border-color: var(--c-accent);
  color: var(--c-accent);
}
.nick-action-btn.primary:hover:not(:disabled) {
  background: var(--c-accent);
  color: #fff;
}
.nick-action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.nickname-error {
  width: 100%;
  font-size: 12px;
  color: var(--c-danger);
  margin-top: -4px;
}

/* 推荐链接 */
.referral-section {
  margin-top: 4px;
  padding-top: 16px;
  border-top: 1px solid var(--c-border);
}
.referral-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--c-text-muted);
  margin-bottom: 4px;
}
.referral-desc {
  font-size: 12px;
  color: var(--c-text-muted);
  margin-bottom: 10px;
  opacity: 0.7;
}
.referral-link-row {
  padding: 8px 12px;
  background: var(--c-bg);
  border-radius: var(--r-sm);
  margin-bottom: 8px;
  overflow: hidden;
}
.referral-url {
  display: block;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  color: var(--c-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.referral-copy-btn {
  width: 100%;
  padding: 8px;
  border-radius: var(--r-sm);
  border: 1px solid var(--c-border);
  font-size: 13px;
  color: var(--c-text);
  transition: all 0.15s;
}
.referral-copy-btn:hover {
  border-color: var(--c-accent);
  color: var(--c-accent);
  background: rgba(59,130,246,0.06);
}

.generate-btn { width: 100%; justify-content: center; }

/* 即将上线 */
.coming-soon-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 32px 0;
  color: var(--c-text-muted);
  font-size: 14px;
}
.coming-soon-icon { font-size: 32px; }
</style>
