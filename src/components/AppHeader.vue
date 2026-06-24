<template>
  <header class="app-header">
    <div class="header-left">
      <span class="logo">🎓</span>
    </div>

    <div class="header-center">
      <span v-if="mode === 'chat'" class="title">港硕升学助手</span>
      <span v-else class="title interview-title">
        <span class="school-tag">{{ selected?.school }}</span>
        {{ selected?.program }} · 模拟面试进行中
      </span>
    </div>

    <div class="header-right">
      <template v-if="mode === 'chat'">
        <button class="btn btn-primary" @click="emit('startInterview')">模拟面试</button>
      </template>
      <template v-else>
        <button class="btn btn-danger" @click="emit('endInterview')">结束面试</button>
      </template>
      <span class="user-id">ID: {{ userId }}</span>
    </div>
  </header>
</template>

<script setup>
import { useSessionStore } from '../stores/session'

const props = defineProps({
  mode: { type: String, default: 'chat' }, // 'chat' | 'interview'
})
const emit = defineEmits(['startInterview', 'endInterview'])

const session  = useSessionStore()
const userId   = session.userId
const selected = session.selected
</script>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 20px;
  border-bottom: 1px solid var(--c-border);
  flex-shrink: 0;
  gap: 16px;
}

.header-left { flex-shrink: 0; }
.logo { font-size: 22px; }

.header-center {
  flex: 1;
  display: flex;
  justify-content: center;
}
.title {
  font-size: 15px;
  font-weight: 600;
  color: var(--c-text);
}
.interview-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.school-tag {
  background: var(--c-accent);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 20px;
}

.header-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
}
.user-id {
  font-size: 13px;
  color: var(--c-text-muted);
}
</style>
