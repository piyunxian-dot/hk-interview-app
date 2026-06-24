<template>
  <div class="chat-input-wrap">
    <div class="input-box">
      <textarea
        ref="textareaEl"
        v-model="text"
        class="textarea"
        placeholder="输入消息…"
        rows="1"
        :disabled="disabled"
        @keydown.enter.exact.prevent="send"
        @input="resize"
      />
      <button class="send-btn" :disabled="!canSend" @click="send">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </div>
    <p class="hint">按 Enter 发送，Shift+Enter 换行</p>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'

const props = defineProps({
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['send'])

const text       = ref('')
const textareaEl = ref(null)

const canSend = computed(() => text.value.trim().length > 0 && !props.disabled)

function send() {
  if (!canSend.value) return
  emit('send', text.value.trim())
  text.value = ''
  nextTick(() => resize())
}

function resize() {
  const el = textareaEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 160) + 'px'
}
</script>

<style scoped>
.chat-input-wrap {
  padding: 12px 24px 16px;
  border-top: 1px solid var(--c-border);
  flex-shrink: 0;
}
.input-box {
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 10px;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 10px 14px;
  transition: border-color 0.15s;
}
.input-box:focus-within { border-color: var(--c-accent); }

.textarea {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  resize: none;
  color: var(--c-text);
  font-family: inherit;
  font-size: 15px;
  line-height: 1.6;
  max-height: 160px;
}
.textarea::placeholder { color: var(--c-text-muted); }
.textarea:disabled { opacity: 0.5; }

.send-btn {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: var(--r-sm);
  background: var(--c-accent);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, opacity 0.15s;
}
.send-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.send-btn:not(:disabled):hover { background: var(--c-accent-dim); }

.hint {
  max-width: 720px;
  margin: 6px auto 0;
  font-size: 12px;
  color: var(--c-text-muted);
  text-align: center;
}
</style>
