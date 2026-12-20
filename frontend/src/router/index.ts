import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import LoginView from '../views/LoginView.vue';
import LiveMapView from '../views/LiveMapView.vue';
import AdminConsoleView from '../views/AdminConsoleView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { requiresGuest: true },
    },
    {
      path: '/',
      name: 'live-map',
      component: LiveMapView,
      meta: { requiresAuth: true },
    },
    {
      path: '/console',
      name: 'admin-console',
      component: AdminConsoleView,
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next({ name: 'login' });
  } else if (to.meta.requiresAdmin && authStore.userRole !== 'admin') {
    next({ name: 'live-map' });
  } else if (to.meta.requiresGuest && authStore.isAuthenticated) {
    next({ name: 'live-map' });
  } else {
    next();
  }
});

export default router;
