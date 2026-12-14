import { createRouter, createWebHistory } from 'vue-router';
import MainLayout from '@/layouts/MainLayout.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      component: () => import('@/views/LoginPage.vue'),
    },
    // 👇 把打印路由放到这里，脱离 MainLayout，它就是一张纯白纸
    {
      path: '/f/:formId/:id/print',
      component: () => import('@/views/PrintPage.vue'),
    },
    {
      path: '/',
      component: MainLayout,
      redirect: '/home',
      children: [
        {
          path: 'home',
          component: () => import('@/views/HomePage.vue'),
        },
        {
          path: 'f/:formId',
          component: () => import('@/views/DynamicFormPage.vue'),
        },
        {
          path: 'admin/forms',
          component: () => import('@/views/FormAdminPage.vue'),
        },
		{
          path: 'admin/data',
          component: () => import('@/views/DataAdminPage.vue'),
        },
      ],
    },
  ],
});

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token');
  if (to.path === '/login') {
    next();
  } else {
    if (!token) next('/login');
    else next();
  }
});

export default router;