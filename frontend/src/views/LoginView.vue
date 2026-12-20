<template>
  <div
    class="h-full w-full flex items-center justify-center p-4 overflow-y-auto"
    style="background-color: var(--bg-app); color: var(--text-primary);"
  >
    <div
      class="w-full max-w-md border p-8 rounded-[16px] shadow-panel space-y-6"
      style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
    >
      <!-- Header -->
      <div class="text-center space-y-2">
        <div class="w-14 h-14 mx-auto rounded-[16px] brand-gradient flex items-center justify-center shadow-xl shadow-indigo-500/25">
          <Navigation class="w-7 h-7 text-white" />
        </div>
        <h1 class="font-display text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
          AutoTrack <span class="text-indigo-400">LIVE</span>
        </h1>
        <p class="text-xs" style="color: var(--text-secondary);">
          Suivi GPS de flotte en temps réel
        </p>
      </div>

      <!-- Error message -->
      <div
        v-if="authStore.error"
        class="p-3 rounded-[12px] bg-[#F43F5E]/15 border border-[#F43F5E]/30 text-[#F43F5E] text-xs flex items-center gap-2"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{ authStore.error }}</span>
      </div>

      <!-- Form -->
      <form @submit.prevent="handleSubmit" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider mb-1.5" style="color: var(--text-secondary);">
            Email
          </label>
          <div class="relative">
            <Mail class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style="color: var(--text-secondary);" />
            <input
              v-model="email"
              type="email"
              required
              placeholder="exemple@domaine.com"
              class="w-full h-10 pl-10 pr-4 rounded-[12px] border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold uppercase tracking-wider mb-1.5" style="color: var(--text-secondary);">
            Mot de passe
          </label>
          <div class="relative">
            <Lock class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style="color: var(--text-secondary);" />
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              placeholder="••••••••"
              class="w-full h-10 pl-10 pr-10 rounded-[12px] border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute right-3 top-1/2 -translate-y-1/2 hover:opacity-80 transition"
              style="color: var(--text-secondary);"
              :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
            >
              <EyeOff v-if="showPassword" class="w-4 h-4" />
              <Eye v-else class="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          :disabled="authStore.loading"
          class="w-full h-11 px-4 rounded-[12px] font-semibold text-sm brand-gradient text-white shadow-lg shadow-indigo-600/25 transition hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <span v-if="authStore.loading" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          <span>{{ authStore.loading ? 'Connexion…' : 'Se connecter' }}</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { Navigation, Mail, Lock, AlertCircle, Eye, EyeOff } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();

const email = ref('');
const password = ref('');
const showPassword = ref(false);

async function handleSubmit() {
  const success = await authStore.login(email.value, password.value);
  if (success) {
    router.push('/');
  }
}
</script>
