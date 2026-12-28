<template>
  <header
    class="h-11 sm:h-12 lg:h-[52px] shrink-0 px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 z-30 border-b transition-colors"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Left: Brand + Live Indicator -->
    <div class="flex items-center gap-2 min-w-0 flex-1">
      <div class="flex items-center gap-2 shrink-0">
        <div class="w-7 h-7 sm:w-8 sm:h-8 rounded-[10px] brand-gradient flex items-center justify-center shadow-sm shadow-indigo-500/20">
          <Navigation class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
        </div>
        <div class="leading-tight">
          <span class="font-display font-bold text-sm sm:text-base tracking-tight block" style="color: var(--text-primary);">
            AutoTrack
          </span>
          <span class="font-mono text-[9px] leading-none block" style="color: var(--text-secondary);">
            v{{ currentVersion }}
          </span>
        </div>
      </div>

      <!-- Live status & last update -->
      <div
        class="hidden sm:flex items-center gap-1.5 pl-2.5 border-l text-[11px] truncate"
        style="border-color: var(--border-subtle); color: var(--text-secondary);"
      >
        <span
          class="w-1.5 h-1.5 rounded-full shrink-0"
          :class="liveDotClass"
        />
        <span class="tabular-nums truncate">{{ liveText }}</span>
      </div>
    </div>

    <!-- Right: Update, Synchroniser, Fullscreen, Theme Toggle, User Menu -->
    <div class="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
      <button
        v-if="updateAvailable && isElectron"
        type="button"
        @click="handleAppUpdate"
        :disabled="updatingApp"
        class="relative h-7 sm:h-8 px-2 sm:px-2.5 rounded-[10px] text-[11px] font-semibold flex items-center gap-1 sm:gap-1.5 border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981] transition hover:bg-[#10B981]/25 disabled:opacity-50"
        :title="`Nouvelle version v${latestVersion} disponible — cliquer pour mettre à jour`"
      >
        <Download :class="['w-3.5 h-3.5 shrink-0', updatingApp ? 'animate-bounce' : '']" />
        <span v-if="updatingApp">
          {{ downloadProgress > 0 ? `${downloadProgress}%` : '…' }}
        </span>
        <span v-else>
          <span class="hidden sm:inline">Update App · </span>v{{ latestVersion }}
        </span>
        <span class="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse shrink-0" />
      </button>

      <!-- Update Feedback Toast -->
      <div
        v-if="updateToast && !updatingApp"
        class="fixed top-14 right-4 z-50 px-3.5 py-2 rounded-[12px] border text-xs font-semibold shadow-panel flex items-center gap-2"
        style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
      >
        <span>{{ updateToast }}</span>
        <a
          v-if="downloadUrl && updateAvailable"
          :href="downloadUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="px-2 py-0.5 rounded-[8px] brand-gradient text-white text-[11px]"
        >
          Télécharger
        </a>
      </div>

      <!-- Centered Auto-Update Installation Loader Modal -->
      <div
        v-if="updatingApp"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      >
        <div
          class="w-full max-w-sm rounded-[16px] border p-5 shadow-panel flex flex-col gap-3.5"
          style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
        >
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-[12px] brand-gradient flex items-center justify-center shrink-0">
              <Download class="w-5 h-5 text-white animate-bounce" />
            </div>
            <div class="min-w-0">
              <p class="text-sm font-bold">Mise à jour AutoTrack v{{ latestVersion }}</p>
              <p class="text-xs" style="color: var(--text-secondary);">
                {{
                  downloadProgress >= 100
                    ? 'Installation automatique et redémarrage…'
                    : downloadProgress > 0
                      ? `Téléchargement en cours (${downloadProgress}%)…`
                      : 'Préparation du téléchargement…'
                }}
              </p>
            </div>
          </div>

          <div class="w-full h-2.5 rounded-full overflow-hidden" style="background-color: var(--bg-raised);">
            <div
              class="h-full brand-gradient transition-all duration-200"
              :style="{ width: `${Math.max(downloadProgress, 6)}%` }"
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        @click="handleSyncCars"
        :disabled="syncing"
        class="h-7 sm:h-8 px-2 sm:px-2.5 rounded-[10px] text-[11px] font-semibold flex items-center gap-1.5 border transition hover:opacity-90 disabled:opacity-50"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
        title="Actualiser la liste des véhicules"
      >
        <RefreshCw :class="['w-3.5 h-3.5', syncing ? 'animate-spin' : '']" />
        <span class="hidden sm:inline">{{ syncing ? t('syncing') : t('sync') }}</span>
      </button>

      <button
        type="button"
        @click="toggleFullscreen"
        class="hidden sm:flex w-7 h-7 sm:w-8 sm:h-8 rounded-[10px] items-center justify-center border transition hover:opacity-90"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        :title="isFullscreen ? 'Quitter le plein écran' : 'Plein écran'"
        aria-label="Basculer en plein écran"
      >
        <Minimize v-if="isFullscreen" class="w-3.5 h-3.5" />
        <Maximize v-else class="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        @click="toggleTheme"
        class="w-7 h-7 sm:w-8 sm:h-8 rounded-[10px] flex items-center justify-center border transition hover:opacity-90"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        :title="isDark ? 'Passer en mode clair' : 'Passer en mode sombre'"
        aria-label="Changer de thème"
      >
        <Sun v-if="isDark" class="w-3.5 h-3.5 text-amber-400" />
        <Moon v-else class="w-3.5 h-3.5" />
      </button>

      <!-- Language Selector Button -->
      <div ref="langMenuRef" class="relative">
        <button
          type="button"
          @click="langMenuOpen = !langMenuOpen"
          class="h-7 sm:h-8 px-2 rounded-[10px] flex items-center gap-1 border transition hover:opacity-90 text-[11px] font-semibold uppercase"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          :title="t('language')"
          aria-label="Changer la langue"
        >
          <Languages class="w-3.5 h-3.5 text-indigo-400" />
          <span class="hidden sm:inline">{{ appLangChoice === 'system' ? resolvedLang : appLangChoice }}</span>
        </button>

        <div
          v-if="langMenuOpen"
          class="absolute right-0 mt-2 w-40 rounded-[14px] p-1.5 z-50 border shadow-panel space-y-0.5"
          style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
        >
          <button
            v-for="opt in [
              { id: 'system', label: t('langSystem') },
              { id: 'fr', label: 'Français' },
              { id: 'en', label: 'English' },
              { id: 'ar', label: 'العربية' },
            ]"
            :key="opt.id"
            type="button"
            @click="selectLang(opt.id as AppLangChoice)"
            :class="[
              'w-full px-3 py-1.5 rounded-[10px] text-xs font-medium flex items-center justify-between transition',
              appLangChoice === opt.id ? 'brand-gradient text-white' : 'hover:opacity-80'
            ]"
            :style="appLangChoice !== opt.id ? { color: 'var(--text-primary)' } : undefined"
          >
            <span>{{ opt.label }}</span>
            <span v-if="appLangChoice === opt.id" class="text-[10px]">✓</span>
          </button>
        </div>
      </div>

      <!-- User Menu -->
      <div ref="menuRef" class="relative">
        <button
          type="button"
          @click="menuOpen = !menuOpen"
          class="h-7 sm:h-8 pl-1.5 pr-1.5 rounded-[10px] flex items-center gap-1.5 border transition hover:opacity-90"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="w-5 h-5 sm:w-6 sm:h-6 rounded-full brand-gradient flex items-center justify-center text-[10px] font-bold text-white shrink-0">
            {{ userInitials }}
          </div>
          <div class="hidden md:flex flex-col items-start leading-none text-left">
            <span class="text-[11px] font-semibold truncate max-w-[120px]" style="color: var(--text-primary);">
              {{ displayName }}
            </span>
            <span class="text-[9px] mt-0.5" style="color: var(--text-secondary);">
              {{ frenchRole }}
            </span>
          </div>
          <ChevronDown class="w-3 h-3 shrink-0" style="color: var(--text-secondary);" />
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

          <div class="px-3 py-2 border-b mb-1 flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
            <span class="text-[11px] font-medium flex items-center gap-1.5" style="color: var(--text-secondary);">
              <Languages class="w-3.5 h-3.5 text-indigo-400" />
              {{ t('language') }}
            </span>
            <select
              :value="appLangChoice"
              @change="onLangChange"
              class="h-7 px-1.5 rounded-[8px] border text-[11px] font-medium outline-none"
              style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            >
              <option value="system">{{ t('langSystem') }}</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>

          <button
            type="button"
            @click="handleLogout"
            class="w-full px-3 py-2 rounded-[10px] text-xs font-medium flex items-center gap-2 text-[#F43F5E] hover:bg-[#F43F5E]/10 transition"
          >
            <LogOut class="w-3.5 h-3.5" />
            <span>{{ t('logout') }}</span>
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
import { appLangChoice, AppLangChoice, resolvedLang, setAppLang, t } from '../utils/i18n';
import { saveUserPreference, fetchAndApplyUserPreferences } from '../utils/user-prefs';
import { Navigation, Sun, Moon, LogOut, RefreshCw, ChevronDown, Maximize, Minimize, Download, Languages } from 'lucide-vue-next';

const isElectron = typeof window !== 'undefined' && Boolean((window as any).electronWindow);

function onLangChange(e: Event) {
  const val = (e.target as HTMLSelectElement).value as AppLangChoice;
  setAppLang(val);
  saveUserPreference({ lang: val });
}

function selectLang(val: AppLangChoice) {
  setAppLang(val);
  saveUserPreference({ lang: val });
  langMenuOpen.value = false;
}

const router = useRouter();
const authStore = useAuthStore();
const socketStore = useSocketStore();
const carsStore = useCarsStore();

const isDark = ref(true);
const isFullscreen = ref(false);
const syncing = ref(false);
const updatingApp = ref(false);
const downloadProgress = ref(0);
const updateAvailable = ref(false);
const currentVersion = ref('1.0.6');
const latestVersion = ref('1.0.6');
const downloadUrl = ref('');
const updateToast = ref('');
const menuOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);
const langMenuOpen = ref(false);
const langMenuRef = ref<HTMLElement | null>(null);
const nowTick = ref(Date.now());
let tickTimer: ReturnType<typeof setInterval> | null = null;
let updateCheckTimer: ReturnType<typeof setInterval> | null = null;
let stopProgressListener: (() => void) | null = null;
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

  const ew = (window as any).electronWindow;
  if (ew?.getVersion) {
    void ew.getVersion().then((v: string) => {
      if (v) currentVersion.value = v;
    });
  }
  if (ew?.onUpdateProgress) {
    stopProgressListener = ew.onUpdateProgress((pct: number) => {
      downloadProgress.value = pct;
    });
  }

  if (isElectron) {
    void pollForAppUpdate();
    updateCheckTimer = setInterval(() => {
      void pollForAppUpdate();
    }, 5 * 60 * 1000);
  }
});

onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer);
  if (updateCheckTimer) clearInterval(updateCheckTimer);
  if (stopProgressListener) stopProgressListener();
  if (mediaQuery) mediaQuery.removeEventListener('change', handleSystemThemeChange);
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
});

function toggleTheme() {
  const next = !isDark.value;
  localStorage.setItem('autotrack_theme', next ? 'dark' : 'light');
  applyTheme(next);
  saveUserPreference({ theme: next ? 'dark' : 'light' });
}

async function pollForAppUpdate() {
  try {
    const ew = (window as any).electronWindow;
    if (ew?.checkForUpdate) {
      const data = await ew.checkForUpdate();
      updateAvailable.value = Boolean(data?.updateAvailable);
      currentVersion.value = data?.currentVersion || currentVersion.value;
      latestVersion.value = data?.latestVersion || currentVersion.value;
      downloadUrl.value = data?.downloadUrl || data?.releaseUrl || '';
      return;
    }

    const res = await apiClient.get('/admin/updates');
    updateAvailable.value = Boolean(res.data?.updateAvailable);
    currentVersion.value = res.data?.currentVersion || '1.0.6';
    latestVersion.value = res.data?.latestVersion || currentVersion.value;
    downloadUrl.value = res.data?.downloadUrl || res.data?.releaseUrl || '';
  } catch {
    // ignore transient offline errors during background check
  }
}

function showUpdateToast(msg: string) {
  updateToast.value = msg;
  setTimeout(() => {
    if (updateToast.value === msg) updateToast.value = '';
  }, 4500);
}

async function handleAppUpdate() {
  updatingApp.value = true;
  downloadProgress.value = 0;
  try {
    const ew = (window as any).electronWindow;
    if (ew?.checkForUpdate) {
      const check = await ew.checkForUpdate();
      updateAvailable.value = Boolean(check?.updateAvailable);
      currentVersion.value = check?.currentVersion || currentVersion.value;
      latestVersion.value = check?.latestVersion || currentVersion.value;
      downloadUrl.value = check?.downloadUrl || check?.releaseUrl || '';

      if (updateAvailable.value && downloadUrl.value && ew.downloadAndInstallUpdate) {
        showUpdateToast(`Téléchargement de AutoTrack v${latestVersion.value}…`);
        await ew.downloadAndInstallUpdate(downloadUrl.value);
      } else if (updateAvailable.value) {
        showUpdateToast(`Nouvelle version v${latestVersion.value} disponible`);
      } else {
        showUpdateToast(`Application à jour (v${currentVersion.value})`);
      }
      return;
    }

    const check = await apiClient.get('/admin/updates');
    updateAvailable.value = Boolean(check.data?.updateAvailable);
    currentVersion.value = check.data?.currentVersion || '1.0.6';
    latestVersion.value = check.data?.latestVersion || currentVersion.value;
    downloadUrl.value = check.data?.downloadUrl || check.data?.releaseUrl || '';

    if (updateAvailable.value) {
      try {
        const res = await apiClient.post('/admin/update-now');
        showUpdateToast(res.data?.message || `Mise à jour v${latestVersion.value} lancée`);
        updateAvailable.value = false;
      } catch {
        showUpdateToast(`Nouvelle version v${latestVersion.value} disponible`);
      }
    } else {
      showUpdateToast(`Application à jour (v${currentVersion.value})`);
    }
  } catch (err: any) {
    showUpdateToast(err?.message || err.response?.data?.message || 'Impossible de vérifier les mises à jour');
  } finally {
    updatingApp.value = false;
    downloadProgress.value = 0;
  }
}

async function handleSyncCars() {
  syncing.value = true;
  try {
    await apiClient.post('/cars/sync');
    await Promise.all([carsStore.fetchCars(), fetchAndApplyUserPreferences()]);
  } catch {
    await Promise.all([carsStore.fetchCars(), fetchAndApplyUserPreferences()]);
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
