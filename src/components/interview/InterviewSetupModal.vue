<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="modal">
      <button class="close-btn" @click="emit('close')">✕</button>

      <!-- 步骤一：上传资料 -->
      <template v-if="step === 1">
        <h2 class="modal-title">模拟面试设置</h2>

        <!-- CV -->
        <section class="section">
          <label class="section-label">简历 CV <span class="required">*</span></label>

          <!-- 已有 CV：展示信息 + 重新上传按钮 -->
          <div v-if="cvIsReusing && existingCv" class="existing-cv-box">
            <div class="existing-cv-info">
              <span class="existing-icon">✅</span>
              <div class="existing-text">
                <p class="existing-name">{{ existingCv.name }}</p>
                <p class="existing-meta">更新于 {{ formatDate(existingCv.updated_at) }}</p>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" @click="resetCv">重新上传</button>
          </div>

          <!-- 上传区：首次上传或点击"重新上传"后 -->
          <template v-else>
            <div class="file-zone" @click="!cvUploading && cvInput.click()" :class="{ filled: cvId, uploading: cvUploading }">
              <span v-if="cvUploading && cvPhase === 'uploading'" class="file-name">⏳ 上传中…</span>
              <span v-else-if="cvUploading && cvPhase === 'parsing'" class="file-name">🔍 AI 解析中，请稍候…</span>
              <span v-else-if="cvId" class="file-name">✅ {{ cv?.name }}</span>
              <span v-else class="file-placeholder">点击上传 PDF / DOCX / TXT</span>
            </div>
          </template>

          <p v-if="cvError" class="field-error">{{ cvError }}</p>
          <input ref="cvInput" type="file" accept=".pdf,.docx,.txt" class="hidden-input" @change="onCvChange" />
        </section>

        <!-- 申请记录 -->
        <section class="section">
          <div class="section-header">
            <label class="section-label">申请记录 <span class="required">*</span></label>
            <button class="btn btn-ghost add-btn" @click="addApp">+ 添加</button>
          </div>

          <div v-if="apps.length === 0" class="empty-hint">至少添加一条申请记录才能开始面试</div>

          <div v-for="(app, i) in apps" :key="i" class="app-card" :class="{ 'is-existing': app.isExisting }">
            <div class="app-card-header">
              <span class="app-num">{{ i + 1 }}</span>
              <button class="remove-btn" :disabled="app.deleting" @click="removeApp(i)">
                {{ app.deleting ? '…' : '✕' }}
              </button>
            </div>

            <!-- 已有 PS：只读展示 -->
            <template v-if="app.isExisting">
              <div class="existing-ps">
                <div class="existing-ps-tags">
                  <span class="ps-tag school-tag">{{ app.school_name }}</span>
                  <span class="ps-tag prog-tag">{{ app.program_name }}</span>
                </div>
                <p v-if="app.ps_summary" class="ps-summary">{{ app.ps_summary }}</p>
                <p class="existing-meta">上传于 {{ formatDate(app.created_at) }}</p>
              </div>
            </template>

            <!-- 新增 PS：完整上传表单 -->
            <template v-else>
              <div class="field-row">
                <!-- 学校下拉 -->
                <div class="field">
                  <label>学校</label>
                  <div class="select-wrap">
                    <select
                      class="input select"
                      :value="app.school_id"
                      :disabled="schoolsLoading"
                      @change="e => onSchoolChange(i, e.target.value)"
                    >
                      <option value="" disabled selected>
                        {{ schoolsLoading ? '加载中…' : '请选择学校' }}
                      </option>
                      <option v-for="s in schools" :key="s.school_id" :value="s.school_id">
                        {{ s.official_name }}
                      </option>
                    </select>
                    <span class="select-arrow">▾</span>
                  </div>
                </div>

                <!-- 专业下拉 -->
                <div class="field">
                  <label>专业</label>
                  <div class="select-wrap">
                    <select
                      class="input select"
                      :value="app.route_id"
                      :disabled="!app.school_id || app.routesLoading"
                      @change="e => onRouteChange(i, e.target.value)"
                    >
                      <option value="" disabled selected>
                        {{ !app.school_id ? '请先选择学校' : app.routesLoading ? '加载中…' : '请选择专业' }}
                      </option>
                      <option v-for="r in app.routes" :key="r.route_id" :value="r.route_id">
                        {{ r.display_name }}
                      </option>
                    </select>
                    <span class="select-arrow">▾</span>
                  </div>
                </div>
              </div>

              <!-- PS 上传 -->
              <div class="field">
                <label>Personal Statement <span class="required">*</span></label>
                <div class="file-zone small" @click="triggerPs(i)" :class="{ filled: app.ps_id, uploading: app.psUploading }">
                  <span v-if="app.psUploading && app.psPhase === 'uploading'" class="file-name">⏳ 上传中…</span>
                  <span v-else-if="app.psUploading && app.psPhase === 'parsing'" class="file-name">🔍 AI 解析中，请稍候…</span>
                  <span v-else-if="app.ps_id" class="file-name">✅ {{ app.ps?.name }}</span>
                  <span v-else class="file-placeholder">
                    {{ !app.school_id || !app.program_id ? '请先选择学校和专业' : '点击上传 PS（PDF / DOCX / TXT）' }}
                  </span>
                </div>
                <p v-if="app.psError" class="field-error">{{ app.psError }}</p>
                <input :ref="el => psInputs[i] = el" type="file" accept=".pdf,.docx,.txt"
                  class="hidden-input" @change="e => onPsChange(e, i)" />
              </div>
            </template>
          </div>
        </section>

        <div class="modal-footer">
          <button class="btn btn-ghost" @click="emit('close')">取消</button>
          <button class="btn btn-primary" :disabled="!canProceed" @click="proceed">
            {{ validApps.length > 1 ? '下一步' : '开始面试' }}
          </button>
        </div>
      </template>

      <!-- 步骤二：多条申请时选学校 -->
      <template v-else>
        <h2 class="modal-title">选择本次练习的学校和专业</h2>
        <div class="school-list">
          <div
            v-for="(app, i) in validApps"
            :key="i"
            class="school-item"
            :class="{ selected: chosenIndex === i }"
            @click="chosenIndex = i"
          >
            <div class="school-radio" :class="{ active: chosenIndex === i }" />
            <div>
              <p class="school-name">{{ app.school_name }}</p>
              <p class="school-prog">{{ app.program_name }}</p>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="step = 1">返回</button>
          <button class="btn btn-primary" :disabled="chosenIndex === null" @click="confirm">
            开始面试
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../../stores/session'
import api from '../../api/http'

const emit   = defineEmits(['close'])
const store  = useSessionStore()
const router = useRouter()

const step        = ref(1)
const cv          = ref(null)
const cvId        = ref(null)
const cvUploading = ref(false)
const cvPhase     = ref('uploading')
const cvError     = ref(null)
const apps        = ref([])
const psInputs    = ref([])
const cvInput     = ref(null)
const chosenIndex = ref(null)

const schools        = ref([])
const schoolsLoading = ref(false)
const routeCache     = ref({})   // school_id → routes[]

const existingCv  = ref(null)    // { cv_id, name, updated_at, ... }
const cvIsReusing = ref(false)   // true = using existing CV

const validApps = computed(() =>
  apps.value.filter(a => a.school_id && a.program_id && a.ps_id)
)
const canProceed = computed(() => !!cvId.value && validApps.value.length > 0)

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getSchoolName(schoolId) {
  const s = schools.value.find(s => s.school_id === schoolId)
  return s?.official_name ?? schoolId
}

function getRouteName(schoolId, programId) {
  const routes = routeCache.value[schoolId]
  if (!routes) return programId
  const r = routes.find(r => r.program_id === programId)
  return r?.display_name ?? programId
}

onMounted(async () => {
  const userId = store.userId
  schoolsLoading.value = true

  const [schoolsRes, cvRes, psRes] = await Promise.allSettled([
    api.get('/schools'),
    api.get('/profile/cv', { params: { user_id: userId } }),
    api.get('/profile/ps', { params: { user_id: userId } }),
  ])

  schoolsLoading.value = false

  if (schoolsRes.status === 'fulfilled') {
    schools.value = schoolsRes.value.data
  }

  if (cvRes.status === 'fulfilled' && cvRes.value.data?.cv_id) {
    existingCv.value = cvRes.value.data
    cvId.value = cvRes.value.data.cv_id
    cvIsReusing.value = true
  }

  if (psRes.status === 'fulfilled' && Array.isArray(psRes.value.data) && psRes.value.data.length > 0) {
    const psList = psRes.value.data
    // Fetch routes for all unique schools to get program display names
    const schoolIds = [...new Set(psList.map(p => p.school_id))]
    await Promise.all(schoolIds.map(async sid => {
      try {
        const res = await api.get('/routes', { params: { school_id: sid } })
        routeCache.value[sid] = res.data
      } catch {}
    }))
    // Add each existing PS as a pre-filled app card
    for (const ps of psList) {
      apps.value.push({
        isExisting:   true,
        school_id:    ps.school_id,
        school_name:  getSchoolName(ps.school_id),
        program_id:   ps.program_id,
        program_name: getRouteName(ps.school_id, ps.program_id),
        ps_id:        ps.ps_id,
        ps_summary:   ps.ps_summary,
        created_at:   ps.created_at,
        deleting:     false,
      })
    }
  }
})

function resetCv() {
  cvIsReusing.value = false
  cvId.value = null
  cv.value = null
  cvError.value = null
}

function addApp() {
  apps.value.push({
    isExisting:    false,
    school_id:     '',
    school_name:   '',
    route_id:      '',
    program_id:    '',
    program_name:  '',
    routes:        [],
    routesLoading: false,
    ps:            null,
    ps_id:         null,
    psUploading:   false,
    psPhase:       'uploading',
    psError:       null,
    deleting:      false,
  })
}

async function removeApp(i) {
  const app = apps.value[i]
  if (app.isExisting && app.ps_id) {
    app.deleting = true
    try {
      await api.delete(`/profile/ps/${app.ps_id}`)
    } catch {}
  }
  apps.value.splice(i, 1)
}

async function onSchoolChange(i, schoolId) {
  const app    = apps.value[i]
  const school = schools.value.find(s => s.school_id === schoolId)
  app.school_id    = schoolId
  app.school_name  = school?.official_name ?? ''
  app.route_id     = ''
  app.program_id   = ''
  app.program_name = ''
  app.routes       = []
  app.ps           = null
  app.ps_id        = null
  app.psError      = null

  if (routeCache.value[schoolId]) {
    app.routes = routeCache.value[schoolId]
    return
  }
  app.routesLoading = true
  try {
    const res = await api.get('/routes', { params: { school_id: schoolId } })
    routeCache.value[schoolId] = res.data
    app.routes = res.data
  } finally {
    app.routesLoading = false
  }
}

function onRouteChange(i, routeId) {
  const app   = apps.value[i]
  const route = app.routes.find(r => r.route_id === routeId)
  app.route_id     = routeId
  app.program_id   = route?.program_id   ?? ''
  app.program_name = route?.display_name ?? ''
  app.ps           = null
  app.ps_id        = null
  app.psError      = null
}

async function onCvChange(e) {
  const file = e.target.files[0]
  if (!file) return
  cv.value          = file
  cvId.value        = null
  cvError.value     = null
  cvPhase.value     = 'uploading'
  cvUploading.value = true
  const phaseTimer  = setTimeout(() => { cvPhase.value = 'parsing' }, 2000)
  try {
    const form = new FormData()
    form.append('user_id', store.userId)
    form.append('cv_file', file)
    const res  = await api.post('/profile/cv', form, { timeout: 60000 })
    cvId.value = res.data.cv_id
  } catch (err) {
    cvError.value = err.response?.data?.detail ?? (err.code === 'ECONNABORTED' ? '上传超时，请重试' : '上传失败，请重试')
    cv.value = null
  } finally {
    clearTimeout(phaseTimer)
    cvUploading.value = false
  }
}

function triggerPs(i) {
  const app = apps.value[i]
  if (!app.school_id || !app.program_id) {
    app.psError = '请先选择学校和专业'
    return
  }
  app.psError = null
  psInputs.value[i]?.click()
}

async function onPsChange(e, i) {
  const file = e.target.files[0]
  if (!file) return
  const app        = apps.value[i]
  app.ps           = file
  app.ps_id        = null
  app.psError      = null
  app.psPhase      = 'uploading'
  app.psUploading  = true
  const phaseTimer = setTimeout(() => { app.psPhase = 'parsing' }, 2000)
  try {
    const form = new FormData()
    form.append('user_id',    store.userId)
    form.append('school_id',  app.school_id)
    form.append('program_id', app.program_id)
    form.append('ps_file',    file)
    const res  = await api.post('/profile/ps', form, { timeout: 60000 })
    app.ps_id  = res.data.ps_id
  } catch (err) {
    app.psError = err.response?.data?.detail ?? (err.code === 'ECONNABORTED' ? '上传超时，请重试' : '上传失败，请重试')
    app.ps      = null
  } finally {
    clearTimeout(phaseTimer)
    app.psUploading = false
  }
}

function proceed() {
  if (validApps.value.length === 1) {
    startInterview(validApps.value[0])
  } else {
    step.value = 2
    chosenIndex.value = null
  }
}

function confirm() {
  if (chosenIndex.value === null) return
  startInterview(validApps.value[chosenIndex.value])
}

function startInterview(chosen) {
  store.setInterviewConfig({
    cvId: cvId.value,
    apps: validApps.value,
    chosen: {
      school:     chosen.school_name,
      program:    chosen.program_name,
      school_id:  chosen.school_id,
      route_id:   chosen.route_id ?? '',
      ps_id:      chosen.ps_id,
    },
  })
  router.push({ name: 'Interview', query: { userId: store.userId } })
}
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 24px;
}
.modal {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  padding: 32px;
  width: 100%;
  max-width: 560px;
  max-height: 85vh;
  overflow-y: auto;
  position: relative;
}
.close-btn {
  position: absolute;
  top: 16px; right: 16px;
  font-size: 16px;
  color: var(--c-text-muted);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: color 0.15s;
}
.close-btn:hover { color: var(--c-text); }
.modal-title { font-size: 18px; font-weight: 600; margin-bottom: 24px; }

.section { margin-bottom: 24px; }
.section-header {
  display: flex; align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.section-label {
  font-size: 13px; font-weight: 500;
  color: var(--c-text-muted);
  display: block; margin-bottom: 10px;
}
.section-header .section-label { margin-bottom: 0; }
.required { color: var(--c-danger); }
.add-btn { font-size: 13px; padding: 6px 12px; }

/* 已有 CV 显示 */
.existing-cv-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border: 1px solid var(--c-accent);
  border-radius: var(--r-sm);
  background: rgba(59, 130, 246, 0.06);
}
.existing-cv-info {
  display: flex;
  align-items: center;
  gap: 10px;
}
.existing-icon { font-size: 18px; line-height: 1; }
.existing-text { display: flex; flex-direction: column; gap: 2px; }
.existing-name { font-size: 13px; font-weight: 500; color: var(--c-text); }
.existing-meta { font-size: 12px; color: var(--c-text-muted); }
.btn-sm { font-size: 12px; padding: 4px 10px; }

.file-zone {
  border: 1px dashed var(--c-border);
  border-radius: var(--r-sm);
  padding: 14px;
  cursor: pointer;
  text-align: center;
  transition: border-color 0.15s;
}
.file-zone:hover, .file-zone.filled { border-color: var(--c-accent); }
.file-zone.small { padding: 10px 14px; }
.file-name { font-size: 13px; color: var(--c-accent); }
.file-placeholder { font-size: 13px; color: var(--c-text-muted); }
.hidden-input { display: none; }

.empty-hint {
  font-size: 13px; color: var(--c-text-muted);
  text-align: center; padding: 20px;
  border: 1px dashed var(--c-border);
  border-radius: var(--r-sm);
}

.app-card {
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 16px; margin-bottom: 12px;
}
.app-card-header {
  display: flex; align-items: center;
  justify-content: space-between; margin-bottom: 12px;
}
.app-num {
  width: 22px; height: 22px; border-radius: 50%;
  background: var(--c-accent); color: #fff;
  font-size: 12px; font-weight: 600;
  display: flex; align-items: center; justify-content: center;
}
.remove-btn {
  font-size: 13px; color: var(--c-text-muted);
  cursor: pointer; padding: 2px 6px;
  border-radius: 4px; transition: color 0.15s;
}
.remove-btn:hover:not(:disabled) { color: var(--c-danger); }
.remove-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* 已有 PS 展示 */
.existing-ps { display: flex; flex-direction: column; gap: 8px; }
.existing-ps-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.ps-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 500;
}
.school-tag { background: rgba(59, 130, 246, 0.12); color: var(--c-accent); }
.prog-tag   { background: rgba(16, 185, 129, 0.12); color: #10b981; }
.ps-summary {
  font-size: 12px;
  color: var(--c-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.5;
}

.field-row {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 12px; margin-bottom: 12px;
}
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-size: 12px; color: var(--c-text-muted); }

.select-wrap { position: relative; }
.select {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  padding-right: 32px;
  cursor: pointer;
}
.select:disabled { opacity: 0.5; cursor: not-allowed; }
.select-arrow {
  position: absolute;
  right: 10px; top: 50%;
  transform: translateY(-50%);
  color: var(--c-text-muted);
  font-size: 12px;
  pointer-events: none;
}

/* 学校选择步骤 */
.school-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 24px; }
.school-item {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 16px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  cursor: pointer; transition: border-color 0.15s;
}
.school-item:hover { border-color: var(--c-accent); }
.school-item.selected {
  border-color: var(--c-accent);
  background: rgba(59,130,246,0.08);
}
.school-radio {
  width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid var(--c-border); flex-shrink: 0;
  transition: all 0.15s;
}
.school-radio.active { border-color: var(--c-accent); background: var(--c-accent); }
.school-name { font-size: 14px; font-weight: 500; }
.school-prog { font-size: 13px; color: var(--c-text-muted); margin-top: 2px; }

.field-error {
  font-size: 12px;
  color: var(--c-danger);
  margin-top: 4px;
}
.file-zone.uploading {
  opacity: 0.7;
  cursor: not-allowed;
}

.modal-footer {
  display: flex; justify-content: flex-end;
  gap: 10px; margin-top: 8px;
}
</style>
