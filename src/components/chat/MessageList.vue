<template>
  <div class="message-list" ref="listEl">
    <div class="messages-inner">
      <div v-if="messages.length === 0" class="welcome">
        <p class="welcome-title">你好，我是港硕升学助手 👋</p>
        <p class="welcome-sub">有任何关于香港院校申请的问题，都可以问我。</p>
      </div>

      <div v-for="(msg, i) in messages" :key="i" class="message" :class="msg.role">
        <div class="bubble">
          <div v-if="msg.role === 'assistant'" class="md-body" v-html="marked(msg.content)" />
          <p v-else>{{ msg.content }}</p>
        </div>
      </div>

      <div v-if="pending" class="message assistant">
        <div class="bubble typing">
          <span /><span /><span />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import { marked } from 'marked'

marked.setOptions({ breaks: true })

const props = defineProps({
  messages: { type: Array, default: () => [] },
  pending:  { type: Boolean, default: false },
})

const listEl = ref(null)

watch(() => [props.messages.length, props.pending], async () => {
  await nextTick()
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight
})
</script>

<style scoped>
.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 24px 0;
}
.messages-inner {
  max-width: 720px;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.welcome { text-align: center; padding: 60px 0 20px; }
.welcome-title { font-size: 20px; font-weight: 600; margin-bottom: 8px; }
.welcome-sub { color: var(--c-text-muted); font-size: 15px; }

.message { display: flex; }
.message.user     { justify-content: flex-end; }
.message.assistant { justify-content: flex-start; }

.bubble {
  max-width: 72%;
  padding: 12px 16px;
  border-radius: var(--r-md);
  font-size: 15px;
  line-height: 1.65;
}
.message.user .bubble {
  background: var(--c-accent);
  color: #fff;
  border-bottom-right-radius: 4px;
}
.message.assistant .bubble {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-bottom-left-radius: 4px;
}

/* Markdown 内容 */
.md-body { line-height: 1.65; }
.md-body :deep(p)  { margin: 0 0 10px; }
.md-body :deep(p:last-child) { margin-bottom: 0; }
.md-body :deep(ul),
.md-body :deep(ol) { margin: 0 0 10px; padding-left: 20px; }
.md-body :deep(li) { margin-bottom: 4px; }
.md-body :deep(strong) { font-weight: 600; }
.md-body :deep(code)   { font-family: monospace; font-size: 0.9em; background: rgba(0,0,0,0.08); padding: 1px 4px; border-radius: 3px; }

/* 打字动画 */
.bubble.typing {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 14px 18px;
}
.bubble.typing span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--c-text-muted);
  animation: blink 1.2s infinite;
}
.bubble.typing span:nth-child(2) { animation-delay: 0.2s; }
.bubble.typing span:nth-child(3) { animation-delay: 0.4s; }
@keyframes blink {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.9); }
  40%           { opacity: 1;   transform: scale(1.1); }
}
</style>
