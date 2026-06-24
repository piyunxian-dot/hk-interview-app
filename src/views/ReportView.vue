<template>
  <div class="report-page">
    <header class="report-header">
      <span class="brand-icon">🎓</span>
      <span class="brand-name">面试报告</span>
      <button class="btn btn-ghost back-btn" @click="goHome">返回主页</button>
    </header>

    <!-- 加载中 -->
    <div v-if="loading" class="status-center">
      <p class="status-text">报告生成中，请稍候…</p>
    </div>

    <!-- 面试未结束 / 评分未完成 -->
    <div v-else-if="notReady" class="status-center">
      <p class="status-text">面试评分尚未完成，请稍等片刻</p>
      <button class="btn btn-primary" @click="fetchReport">重新获取</button>
    </div>

    <!-- 报告内容 -->
    <main v-else-if="report" class="report-body">

      <!-- 概览 -->
      <section class="card overview-card">
        <h2 class="section-title">面试概览</h2>
        <div class="overview-grid">
          <div class="stat">
            <span class="stat-value">{{ report.conversation_turns }}</span>
            <span class="stat-label">对话轮次</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ report.round_scores.length }}</span>
            <span class="stat-label">考查题目数</span>
          </div>
          <div class="stat" v-if="overallScore !== null">
            <span class="stat-value">{{ overallScore.toFixed(1) }}</span>
            <span class="stat-label">综合得分（满分5）</span>
          </div>
        </div>
      </section>

      <!-- 综合维度评分 -->
      <section v-if="report.final_scores" class="card">
        <h2 class="section-title">综合维度评分</h2>
        <div class="score-list">
          <div
            v-for="(val, key) in report.final_scores"
            :key="key"
            class="score-row"
          >
            <div class="score-row-top">
              <span class="score-name">{{ dimensionLabel(key) }}</span>
              <span class="score-dots">
                <span
                  v-for="i in 5" :key="i"
                  class="dot"
                  :class="{ filled: i <= val.score }"
                />
              </span>
              <span class="score-num">{{ val.score }}/5</span>
            </div>
            <p v-if="val.evidence" class="score-evidence">{{ val.evidence }}</p>
          </div>
        </div>
      </section>

      <!-- 每题评分 -->
      <section v-if="report.round_scores.length > 0" class="card">
        <h2 class="section-title">各题评分详情</h2>
        <div
          v-for="(round, idx) in report.round_scores"
          :key="idx"
          class="round-block"
        >
          <div class="round-header" @click="toggleRound(idx)">
            <span class="round-label">题目 {{ idx + 1 }}
              <span class="template-id">{{ round.template_id }}</span>
            </span>
            <span class="round-avg">
              均分 {{ roundAvg(round).toFixed(1) }}
              <span class="collapse-icon">{{ expandedRounds.has(idx) ? '▲' : '▼' }}</span>
            </span>
          </div>
          <div v-if="expandedRounds.has(idx)" class="round-traits">
            <div
              v-for="(val, trait) in round.trait_scores"
              :key="trait"
              class="score-row"
            >
              <div class="score-row-top">
                <span class="score-name">{{ trait }}</span>
                <span class="score-dots">
                  <span
                    v-for="i in 5" :key="i"
                    class="dot"
                    :class="{ filled: i <= val.score }"
                  />
                </span>
                <span class="score-num">{{ val.score }}/5</span>
              </div>
              <p v-if="val.evidence" class="score-evidence">{{ val.evidence }}</p>
            </div>
          </div>
        </div>
      </section>

    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import api from '../api/http'

const route   = useRoute()
const router  = useRouter()
const session = useSessionStore()

const report       = ref(null)
const loading      = ref(true)
const notReady     = ref(false)
const expandedRounds = ref(new Set())

const sessionId = route.query.sessionId

const DIMENSION_LABELS = {
  communication: '沟通表达',
  personality:   '人格特质',
}

function dimensionLabel(key) {
  return DIMENSION_LABELS[key] ?? key
}

const overallScore = computed(() => {
  if (!report.value) return null
  const all = []
  report.value.round_scores.forEach(r => {
    Object.values(r.trait_scores ?? {}).forEach(v => all.push(v.score))
  })
  Object.values(report.value.final_scores ?? {}).forEach(v => all.push(v.score))
  if (!all.length) return null
  return all.reduce((a, b) => a + b, 0) / all.length
})

function roundAvg(round) {
  const vals = Object.values(round.trait_scores ?? {}).map(v => v.score)
  if (!vals.length) return 0
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

function toggleRound(idx) {
  const s = new Set(expandedRounds.value)
  s.has(idx) ? s.delete(idx) : s.add(idx)
  expandedRounds.value = s
}

async function fetchReport() {
  loading.value  = true
  notReady.value = false
  try {
    const res = await api.get('/interview/report', { params: { session_id: sessionId } })
    report.value = res.data
    if (report.value.round_scores?.length > 0) {
      expandedRounds.value = new Set([0])
    }
  } catch (err) {
    if (err.response?.status === 400) {
      notReady.value = true
    }
  } finally {
    loading.value = false
  }
}

function goHome() {
  session.clearInterview()
  router.push({ name: 'Chat', query: { userId: session.userId } })
}

onMounted(fetchReport)
</script>

<style scoped>
.report-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--c-bg);
}

.report-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 24px;
  border-bottom: 1px solid var(--c-border);
  flex-shrink: 0;
}
.brand-icon { font-size: 22px; }
.brand-name { font-size: 16px; font-weight: 600; color: var(--c-text); flex: 1; }
.back-btn   { font-size: 13px; }

.status-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}
.status-text { font-size: 15px; color: var(--c-text-muted); }

.report-body {
  flex: 1;
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
  padding: 24px 16px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--c-text);
  margin-bottom: 16px;
}

.overview-card {}
.overview-grid {
  display: flex;
  gap: 32px;
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--c-accent);
}
.stat-label {
  font-size: 12px;
  color: var(--c-text-muted);
}

.score-list { display: flex; flex-direction: column; gap: 16px; }

.score-row { display: flex; flex-direction: column; gap: 6px; }
.score-row-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.score-name {
  flex: 1;
  font-size: 13px;
  color: var(--c-text);
}
.score-dots { display: flex; gap: 4px; }
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--c-border);
}
.dot.filled { background: var(--c-accent); }
.score-num {
  font-size: 13px;
  color: var(--c-text-muted);
  min-width: 32px;
  text-align: right;
}
.score-evidence {
  font-size: 12px;
  color: var(--c-text-muted);
  line-height: 1.6;
  padding-left: 2px;
}

.round-block {
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  overflow: hidden;
  margin-bottom: 10px;
}
.round-block:last-child { margin-bottom: 0; }

.round-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  cursor: pointer;
  background: var(--c-surface);
  user-select: none;
}
.round-header:hover { background: var(--c-bg); }
.round-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--c-text);
  display: flex;
  align-items: center;
  gap: 8px;
}
.template-id {
  font-size: 12px;
  color: var(--c-text-muted);
  font-weight: 400;
}
.round-avg {
  font-size: 13px;
  color: var(--c-text-muted);
  display: flex;
  align-items: center;
  gap: 6px;
}
.collapse-icon { font-size: 10px; }

.round-traits {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  border-top: 1px solid var(--c-border);
}
</style>
