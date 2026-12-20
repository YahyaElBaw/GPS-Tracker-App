<template>
  <header
    class="h-[60px] shrink-0 px-4 sm:px-5 flex items-center justify-between gap-3 z-30 border-b transition-colors"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Left: Brand + Live Indicator -->
    <div class="flex items-center gap-3 min-w-0">
      <div class="flex items-center gap-2.5 shrink-0">
        <div class="w-9 h-9 rounded-[12px] brand-gradient flex items-center justify-center shadow-md shadow-indigo-500/25">
          <Navigation class="w-4.5 h-4.5 text-white" />
        </div>
        <span class="font-display font-bold text-base sm:text-lg tracking-tight" style="color: var(--text-primary);">
          AutoTrack
        </span>
      </div>

      <!-- Live status & last update -->
      <div
        class="hidden sm:flex items-center gap-2 pl-3 border-l text-xs truncate"
        style="border-color: var(--border-subtle); color: var(--text-secondary);"
      >
        <span
          class="w-2 h-2 rounded-full shrink-0"
          :class="liveDotClass"
        />
        <span class="tabular-nums truncate">{{ liveText }}</span>
      </div>
    </div>

    <!-- Right: Update (Admin), Synchroniser, Fullscreen, Theme Toggle, User Menu -->
    <div class="flex items-center gap-2 shrink-0">
      <button
        v-if="authStore.userRole === 'admin'"
        type="button"
        @click="handleAppUpdate"
        :disabled="updatingApp"
        class="relative h-9 px-3 rounded-[12px] text-xs font-semibold flex items-center gap-1.5 border transition hover:opacity-90 disabled:opacity-50"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
        :title="updateAvailable ? `Nouvelle version v${latestVersion} disponible — cliquer pour mettre à jour` : `Version v${currentVersion} — vérifier / mettre à jour`"
      >
        <Download :class="['w-3.5 h-3.5 text-indigo-400', updatingApp ? 'animate-bounce' : '']" />
        <span class="hidden lg:inline">{{ updatingApp ? 'Mise à jour…' : 'Mise à jour' }}</span>
        <span
          v-if="updateAvailable"
          class="w-2 h-2 rounded-full bg-[#10B981] shrink-0"
        />
      </button>

      <button
        type="button"
        @click="handleSyncCars"
        :disabled="syncing"
        class="h-9 px-3 rounded-[12px] text-xs font-semibold flex items-center gap-1.5 border transition hover:opacity-90 disabled:opacity-50"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
        title="Actualiser la liste des véhicules"
      >
        <RefreshCw :class="['w-3.5 h-3.5', syncing ? 'animate-spin' : '']" />
        <span class="hidden sm:inline">{{ syncing ? 'Synchronisation…' : 'Synchroniser' }}</span>
      </button>

      <button
        type="button"
        @click="toggleFullscreen"
        class="w-9 h-9 rounded-[12px] flex items-center justify-center border transition hover:opacity-90"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        :title="isFullscreen ? 'Quitter le plein écran' : 'Plein écran'"
        aria-label="Basculer en plein écran"
      >
        <Minimize v-if="isFullscreen" class="w-4 h-4" />
        <Maximize v-else class="w-4 h-4" />
      </button>

      <button
        type="button"
        @click="toggleTheme"
        class="w-9 h-9 rounded-[12px] flex items-center justify-center border transition hover:opacity-90"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        :title="isDark ? 'Passer en mode clair' : 'Passer en mode sombre'"
        aria-label="Changer de thème"
      >
        <Sun v-if="isDark" class="w-4 h-4 text-amber-400" />
        <Moon v-else class="w-4 h-4" />
      </button>

      <!-- User Menu -->
      <div ref="menuRef" class="relative">
        <button
          type="button"
          @click="menuOpen = !menuOpen"
          class="h-9 pl-2.5 pr-2 rounded-[12px] flex items-center gap-2 border transition hover:opacity-90"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="w-6 h-6 rounded-full brand-gradient flex items-center justify-center text-[11px] font-bold text-white shrink-0">
            {{ userInitials }}
          </div>
          <div class="hidden md:flex flex-col items-start leading-tight text-left">
            <span class="text-xs font-semibold truncate max-w-[130px]" style="color: var(--text-primary);">
              {{ displayName }}
            </span>
            <span class="text-[10px]" style="color: var(--text-secondary);">
              {{ frenchRole }}
            </span>
          </div>
          <ChevronDown class="w-3.5 h-3.5 shrink-0" style="color: var(--text-secondary);" />
        </button>

        <div
          v-if="menuOpen"
          class="absolute right-0 mt-2 w-56 rounded-[16px] p-1.5 z-50 border shadow-panel"
          style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
        >
          <div class="px-3 py-2 border-b mb-1" style="border-color: var(--border-subtle);">
            <div class="text-xs font-semibold truncate" style="color: var(--text-primary);">
              {{ displayName }}
            </div>
            <div class="text-[11px] mt-0.5" style="color: var(--text-secondary);">
              {{ frenchRole }}
            </div>
          </div>
          <button
            type="button"
            @click="handleLogout"
            class="w-full px-3 py-2 rounded-[10px] text-xs font-medium flex items-center gap-2 text-[#F43F5E] hover:bg-[#F43F5E]/10 transition"
          >
            <LogOut class="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSocketStore } from '../stores/socket';
import { useCarsStore } from '../stores/cars';
import { apiClient } from '../api/client';
import { Navigation, Sun, Moon, LogOut, RefreshCw, ChevronDown, Maximize, Minimize, Download } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const socketStore = useSocketStore();
const carsStore = useCarsStore();

const isDark = ref(true);
const isFullscreen = ref(false);
const syncing = ref(false);
const updatingApp = ref(false);
const updateAvailable = ref(false);
const currentVersion = ref('1.0.0');
const latestVersion = ref('1.0.0');
const menuOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);
const nowTick = ref(Date.now());
let tickTimer: ReturnType<typeof setInterval> | null = null;
let mediaQuery: MediaQueryList | null = null;

function applyTheme(dark: boolean) {
  isDark.value = dark;
  document.documentElement.classList.toggle('dark', dark);
  window.dispatchEvent(new CustomEvent('autotrack-theme-change', { detail: { isDark: dark } }));
}

function handleSystemThemeChange(e: MediaQueryListEvent) {
  if (!localStorage.getItem('autotrack_theme')) {
    applyTheme(e.matches);
  }
}

function handleFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement);
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    // ignore if browser blocks fullscreen
  }
}

function handleClickOutside(e: MouseEvent) {
  if (menuRef.value && !menuRef.value.contains(e.target as Node)) {
    menuOpen.value = false;
  }
}

onMounted(() => {
  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const savedTheme = localStorage.getItem('autotrack_theme');
  applyTheme(savedTheme ? savedTheme === 'dark' : mediaQuery.matches);
  mediaQuery.addEventListener('change', handleSystemThemeChange);

  tickTimer = setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('fullscreenchange', handleFullscreenChange);

  if (authStore.userRole === 'admin') {
    apiClient
      .get('/admin/updates')
      .then((res) => {
        updateAvailable.value = Boolean(res.data?.updateAvailable);
        currentVersion.value = res.data?.currentVersion || '1.0.0';
        latestVersion.value = res.data?.latestVersion || currentVersion.value;
      })
      .catch(() => {});
  }
});

onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer);
  if (mediaQuery) mediaQuery.removeEventListener('change', handleSystemThemeChange);
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
});

function toggleTheme() {
  const next = !isDark.value;
  localStorage.setItem('autotrack_theme', next ? 'dark' : 'light');
  applyTheme(next);
}

async function handleAppUpdate() {
  updatingApp.value = true;
  try {
    const check = await apiClient.get('/admin/updates');
    updateAvailable.value = Boolean(check.data?.updateAvailable);
    currentVersion.value = check.data?.currentVersion || '1.0.0';
    latestVersion.value = check.data?.latestVersion || currentVersion.value;

    if (updateAvailable.value) {
      await apiClient.post('/admin/update-now');
      updateAvailable.value = false;
    }
  } catch {
    // ignore if offline or update hook not configured
  } finally {
    updatingApp.value = false;
  }
}

async function handleSyncCars() {
  syncing.value = true;
  try {
    await apiClient.post('/cars/sync');
    await carsStore.fetchCars();
  } catch {
    await carsStore.fetchCars();
  } finally {
    syncing.value = false;
  }
}

function handleLogout() {
  menuOpen.value = false;
  socketStore.disconnect();
  authStore.logout();
  router.push('/login');
}

const frenchRole = computed(() => {
  const role = authStore.userRole;
  if (role === 'admin') return 'Administrateur';
  if (role === 'agent') return 'Agent';
  return 'Client';
});

const displayName = computed(() => {
  const name = authStore.user?.fullName || '';
  if (!name || name === 'System Administrator') return 'Administrateur';
  return name;
});

const userInitials = computed(() => {
  const parts = displayName.value.trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'A';
});

const liveDotClass = computed(() => {
  if (socketStore.status === 'connected') return 'bg-[#10B981]';
  if (socketStore.status === 'connecting') return 'bg-[#F59E0B] animate-pulse';
  return 'bg-[#F43F5E]';
});

const liveText = computed(() => {
  if (socketStore.status === 'connecting') return 'Connexion en cours…';
  if (socketStore.status === 'disconnected') return 'Connexion perdue';
  const last = socketStore.lastUpdateReceived;
  if (!last) return 'En direct · en attente de signal';
  const diffSec = Math.max(0, Math.floor((nowTick.value - last.getTime()) / 1000));
  if (diffSec < 60) return `En direct · mis à jour il y a ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  return `En direct · mis à jour il y a ${diffMin} min`;
});
</script>
