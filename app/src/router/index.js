import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'
import LessonView from '../views/LessonView.vue'
import { cancelSpeech } from '../composables/useSpeech'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'KanaMenu',
      component: () => import('../views/KanaMenuView.vue'),
    },
    {
      path: '/lessons',
      name: 'Home',
      component: Home,
    },
    {
      path: '/chart',
      name: 'KanaChart',
      component: () => import('../views/KanaChartView.vue'),
    },
    {
      path: '/practice',
      name: 'KanaPractice',
      component: () => import('../views/KanaPracticeView.vue'),
    },
    {
      path: '/mnemonics',
      name: 'KanaMnemonics',
      component: () => import('../views/KanaMnemonicsView.vue'),
    },
    {
      path: '/order',
      name: 'KanaOrder',
      component: () => import('../views/KanaOrderView.vue'),
    },
    {
      path: '/lesson/:category/:id',
      name: 'LessonView',
      component: LessonView,
    },
  ],
})

router.beforeEach(() => {
  cancelSpeech()
})

export default router
