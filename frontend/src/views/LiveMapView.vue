<template>
  <div
    class="h-full w-full flex flex-col overflow-hidden"
    style="background-color: var(--bg-app); color: var(--text-primary);"
  >
    <!-- Top Bar (60px) -->
    <HeaderBar />

    <!-- Main Control-Room Body -->
    <main class="flex-1 min-h-0 relative flex overflow-hidden">
      <!-- Left Vehicle Panel (380px Desktop / Bottom Sheet Mobile) -->
      <VehicleListPanel />

      <!-- Center Map -->
      <LeafletMap />

      <!-- Right Vehicle Drawer (400px Desktop / Bottom Sheet Mobile) -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="translate-x-4 opacity-0"
        enter-to-class="translate-x-0 opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="translate-x-0 opacity-100"
        leave-to-class="translate-x-4 opacity-0"
      >
        <CarSidePanel
          v-if="carsStore.selectedCar && carsStore.drawerOpen"
          :car="carsStore.selectedCar"
          @close="carsStore.minimizeDrawer()"
        />
      </Transition>
    </main>

    <!-- Persistent Online Alert Toasts (only close when user clicks X) -->
    <div
      v-if="carsStore.onlineAlerts.length > 0"
      class="fixed top-14 sm:top-16 inset-x-3 sm:inset-x-auto sm:right-4 z-[9990] flex flex-col gap-2 sm:w-80"
    >
      <div
        v-for="alert in carsStore.onlineAlerts"
        :key="alert.id"
        class="rounded-[14px] border p-3 shadow-panel flex items-start justify-between gap-2.5 backdrop-blur-md"
        style="background-color: var(--bg-panel); border-color: rgba(16, 185, 129, 0.45);"
      >
        <button
          type="button"
          @click="carsStore.focusCar(alert.carId)"
          class="flex items-start gap-2.5 min-w-0 flex-1 text-left"
        >
          <div class="w-8 h-8 rounded-[10px] bg-[#10B981]/15 border border-[#10B981]/35 flex items-center justify-center shrink-0 mt-0.5">
            <BellRing class="w-4 h-4 text-[#10B981] animate-pulse" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-[#10B981] animate-ping shrink-0" />
              <span class="text-xs font-bold text-[#10B981]">Véhicule en ligne</span>
              <span class="text-[10px] tabular-nums ml-auto" style="color: var(--text-secondary);">
                {{ alert.time }}
              </span>
            </div>
            <p class="text-xs font-semibold truncate mt-0.5" style="color: var(--text-primary);">
              {{ alert.brand }} {{ alert.model }}
            </p>
            <p class="text-[11px] font-mono tabular-nums" style="color: var(--text-secondary);">
              {{ alert.plate }}
            </p>
          </div>
        </button>

        <button
          type="button"
          @click="carsStore.dismissOnlineAlert(alert.id)"
          class="w-7 h-7 rounded-[8px] border flex items-center justify-center shrink-0 hover:opacity-80 transition"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
          aria-label="Fermer l'alerte"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { BellRing, X } from 'lucide-vue-next';
import { useCarsStore } from '../stores/cars';
import { useSocketStore } from '../stores/socket';
import { fetchAndApplyUserPreferences } from '../utils/user-prefs';
import HeaderBar from '../components/HeaderBar.vue';
import VehicleListPanel from '../components/VehicleListPanel.vue';
import LeafletMap from '../components/LeafletMap.vue';
import CarSidePanel from '../components/CarSidePanel.vue';

const carsStore = useCarsStore();
const socketStore = useSocketStore();

let fallbackTimer: ReturnType<typeof setInterval> | null = null;
let lastResumeRefreshAt = 0;

function handleResumeRefresh() {
  const now = Date.now();
  if (now - lastResumeRefreshAt < 3000) return;
  lastResumeRefreshAt = now;
  void Promise.all([carsStore.fetchCars(), fetchAndApplyUserPreferences()]);
  if (socketStore.status !== 'connected') {
    socketStore.connect();
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    handleResumeRefresh();
  }
}

onMounted(async () => {
  await Promise.all([carsStore.fetchCars(), fetchAndApplyUserPreferences()]);
  socketStore.connect();
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('focus', handleResumeRefresh);
  window.addEventListener('online', handleResumeRefresh);
  fallbackTimer = setInterval(() => {
    const staleMs = socketStore.lastUpdateReceived
      ? Date.now() - socketStore.lastUpdateReceived.getTime()
      : Infinity;
    if (socketStore.status !== 'connected' || staleMs > 45_000) {
      void carsStore.fetchCars();
    }
    if (socketStore.status === 'connected' && staleMs > 90_000) {
      socketStore.connect();
    }
  }, 15000);
});

onUnmounted(() => {
  if (fallbackTimer) clearInterval(fallbackTimer);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('focus', handleResumeRefresh);
  window.removeEventListener('online', handleResumeRefresh);
  socketStore.disconnect();
});
</script>
