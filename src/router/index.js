import { createRouter, createWebHistory } from 'vue-router'
import { useSessionStore } from '../stores/session'

const routes = [
  { path: '/',          name: 'Chat',      component: () => import('../views/ChatView.vue') },
  { path: '/interview', name: 'Interview', component: () => import('../views/InterviewView.vue') },
  { path: '/report',    name: 'Report',    component: () => import('../views/ReportView.vue') },
  { path: '/join',      name: 'Join',      component: () => import('../views/JoinView.vue') },
  { path: '/start',     name: 'Start',     component: () => import('../views/StartView.vue') },
  { path: '/error',     name: 'Error',     component: () => import('../views/ErrorView.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, from) => {
  if (to.name === 'Error' || to.name === 'Join' || to.name === 'Start') return true

  const session = useSessionStore()

  // 首次进入时从 URL 读取 userId（优先当前路由，其次来源路由）
  const rawId = to.query.userId ?? from.query.userId
  if (rawId) session.setUserId(String(rawId))

  if (!session.userId) {
    return { name: 'Error' }
  }
})

export default router
