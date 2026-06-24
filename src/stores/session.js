import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useSessionStore = defineStore('session', () => {
  const userId       = ref(null)  // 从 URL ?userId= 读取
  const cvId         = ref(null)  // POST /profile/cv 返回的 cv_id
  const applications = ref([])    // 已上传 PS 的申请记录列表
  const selected     = ref(null)  // 进入面试时选中的申请，含 ps_id

  function setUserId(id) {
    userId.value = id
  }

  function setInterviewConfig({ cvId: id, apps, chosen }) {
    cvId.value         = id
    applications.value = apps
    selected.value     = chosen
  }

  function clearInterview() {
    cvId.value         = null
    applications.value = []
    selected.value     = null
  }

  return { userId, cvId, applications, selected, setUserId, setInterviewConfig, clearInterview }
})
