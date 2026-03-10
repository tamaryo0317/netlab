import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import LessonView from '@/views/LessonView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/free',
      name: 'free',
      component: WorkbenchView,
    },
    {
      path: '/lesson',
      name: 'lesson',
      component: LessonView,
    },
  ],
})

export default router
