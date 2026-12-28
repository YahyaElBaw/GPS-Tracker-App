import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiClient } from '../api/client';
import { RentalUser } from '../types';
import { applyServerPreferences } from '../utils/user-prefs';

const SEVEN_HOURS_MS = 7 * 60 * 60 * 1000;

function readValidSession(): { token: string | null; user: RentalUser | null; expiresAt: number | null } {
  const savedToken = localStorage.getItem('auth_token');
  const savedUser = localStorage.getItem('auth_user');
  const savedExp = localStorage.getItem('auth_expires_at');
  const expiresAt = savedExp ? Number(savedExp) : null;

  if (!savedToken || !savedUser || !expiresAt || !Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_expires_at');
    localStorage.removeItem('autotrack_car_alerts');
    return { token: null, user: null, expiresAt: null };
  }

  try {
    return { token: savedToken, user: JSON.parse(savedUser), expiresAt };
  } catch {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_expires_at');
    localStorage.removeItem('autotrack_car_alerts');
    return { token: null, user: null, expiresAt: null };
  }
}

export const useAuthStore = defineStore('auth', () => {
  const initial = readValidSession();
  const token = ref<string | null>(initial.token);
  const user = ref<RentalUser | null>(initial.user);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let expiryTimer: ReturnType<typeof setTimeout> | null = null;

  const isAuthenticated = computed(() => !!token.value && !!user.value);
  const userRole = computed(() => user.value?.role || 'customer');

  function scheduleExpiry(expiresAt: number) {
    if (expiryTimer) {
      clearTimeout(expiryTimer);
      expiryTimer = null;
    }
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      logout();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return;
    }
    expiryTimer = setTimeout(() => {
      logout();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }, remaining);
  }

  if (initial.expiresAt) {
    scheduleExpiry(initial.expiresAt);
  }

  async function login(emailOrCin: string, passwordOrPhone: string) {
    loading.value = true;
    error.value = null;
    try {
      const response = await apiClient.post('/auth/login', {
        email: emailOrCin,
        password: passwordOrPhone,
      });

      token.value = response.data.accessToken;
      user.value = response.data.user;
      const ttlMs =
        typeof response.data.expiresIn === 'number' && response.data.expiresIn > 0
          ? response.data.expiresIn * 1000
          : SEVEN_HOURS_MS;
      const expiresAt = Date.now() + ttlMs;

      localStorage.setItem('auth_token', token.value!);
      localStorage.setItem('auth_user', JSON.stringify(user.value));
      localStorage.setItem('auth_expires_at', String(expiresAt));
      applyServerPreferences((response.data.user as any)?.preferences);
      scheduleExpiry(expiresAt);

      return true;
    } catch (err: any) {
      if (!err.response) {
        error.value = 'Impossible de joindre le serveur API (port 4000)';
      } else {
        error.value = err.response?.data?.message || 'Email ou mot de passe incorrect';
      }
      return false;
    } finally {
      loading.value = false;
    }
  }

  function logout() {
    if (expiryTimer) {
      clearTimeout(expiryTimer);
      expiryTimer = null;
    }
    token.value = null;
    user.value = null;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_expires_at');
    localStorage.removeItem('autotrack_car_alerts');
  }

  return {
    token,
    user,
    loading,
    error,
    isAuthenticated,
    userRole,
    login,
    logout,
  };
});
