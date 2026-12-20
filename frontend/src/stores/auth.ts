import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiClient } from '../api/client';
import { RentalUser } from '../types';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('auth_token'));
  const user = ref<RentalUser | null>(
    localStorage.getItem('auth_user') ? JSON.parse(localStorage.getItem('auth_user')!) : null,
  );
  const loading = ref(false);
  const error = ref<string | null>(null);

  const isAuthenticated = computed(() => !!token.value && !!user.value);
  const userRole = computed(() => user.value?.role || 'customer');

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

      localStorage.setItem('auth_token', token.value!);
      localStorage.setItem('auth_user', JSON.stringify(user.value));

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
    token.value = null;
    user.value = null;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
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
