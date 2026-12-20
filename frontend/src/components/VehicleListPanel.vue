<template>
  <!-- Desktop Collapsible Left Panel (md and up) -->
  <aside
    class="hidden md:flex flex-col shrink-0 h-full border-r transition-all duration-200 ease-out z-20 relative overflow-hidden"
    :class="isCollapsed ? 'w-[96px]' : 'w-[380px]'"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Collapsed Mini Rail -->
    <div v-if="isCollapsed" class="flex flex-col h-full w-[96px]">
      <div
        class="px-2 pt-3 pb-2.5 border-b flex flex-col items-center gap-2 shrink-0"
        style="border-color: var(--border-subtle);"
      >
        <button
          type="button"
          @click="isCollapsed = false"
          class="w-9 h-9 rounded-[10px] flex items-center justify-center border transition hover:opacity-80"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          title="Développer la liste des véhicules"
          aria-label="Développer la liste des véhicules"
        >
          <PanelLeftOpen class="w-4 h-4 text-indigo-400" />
        </button>

        <button
          v-if="authStore.userRole === 'admin'"
          type="button"
          @click="router.push('/console')"
          class="w-9 h-9 rounded-[10px] flex items-center justify-center border transition hover:opacity-80"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          title="Console Admin"
          aria-label="Console Admin"
        >
          <Shield class="w-4 h-4 text-indigo-400" />
        </button>

        <div
          class="w-full rounded-[10px] py-1.5 px-1 border flex flex-col items-center justify-center"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
          title="Véhicules actifs (en route)"
        >
          <div class="flex items-center gap-1">
            <span class="w-2 h-2 rounded-full bg-[#10B981]" />
            <span class="font-display font-bold text-sm tabular-nums text-[#10B981]">
              {{ carsStore.metrics.moving }}
            </span>
          </div>
          <span class="text-[10px] font-medium" style="color: var(--text-secondary);">
            Actif{{ carsStore.metrics.moving > 1 ? 's' : '' }}
          </span>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-2 space-y-2">
        <button
          v-for="car in collapsedSortedCars"
          :key="car.id"
          type="button"
          @mouseenter="carsStore.setHoveredCar(car.id)"
          @mouseleave="carsStore.setHoveredCar(null)"
          @click="carsStore.selectCar(car.id, true, true)"
          :title="`${car.brand} ${car.model} · ${car.plate}`"
          :style="{
            backgroundColor: carsStore.selectedCarId === car.id ? 'rgba(99, 102, 241, 0.16)' : 'var(--bg-raised)',
            borderColor: carsStore.selectedCarId === car.id ? '#6366F1' : 'var(--border-subtle)',
          }"
          class="w-full rounded-[12px] p-2 border flex flex-col items-center gap-1.5 transition hover:border-indigo-400/50"
        >
          <!-- Car Logo with Car Color BG, Status Border & Active Green Dot -->
          <div class="relative shrink-0">
            <BrandLogo
              :brand="car.brand"
              rounded-class="w-9 h-9 rounded-full"
              :bg-color="getCarColor(car.color).body"
              :text-hex="getCarColor(car.color).isLight ? '0B0D1A' : 'FFFFFF'"
              :border-color="statusBorderColor(car.status)"
            />
            <span
              v-if="car.status === 'moving'"
              class="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#10B981] border-2"
              style="border-color: var(--bg-raised);"
              title="En route"
            />
          </div>

          <!-- Numéro de série / matricule below logo -->
          <span
            class="w-full text-center font-mono text-[9.5px] font-bold tabular-nums leading-tight break-words"
            style="color: var(--text-primary);"
          >
            {{ car.plate }}
          </span>
        </button>
      </div>
    </div>

    <div v-else class="flex flex-col h-full w-[380px]">
      <!-- Panel Header -->
      <div
        class="px-4 pt-3.5 pb-3 border-b flex items-center justify-between gap-2"
        style="border-color: var(--border-subtle);"
      >
        <div>
          <h2 class="font-display font-semibold text-sm" style="color: var(--text-primary);">
            Flotte véhicules
          </h2>
          <p class="text-[11px] tabular-nums" style="color: var(--text-secondary);">
            {{ carsStore.metrics.total }} véhicule{{ carsStore.metrics.total > 1 ? 's' : '' }} suivi{{ carsStore.metrics.total > 1 ? 's' : '' }}
          </p>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            v-if="authStore.userRole === 'admin'"
            type="button"
            @click="router.push('/console')"
            class="h-8 px-2.5 rounded-[10px] flex items-center gap-1.5 border text-[11px] font-semibold transition hover:opacity-85"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
            title="Ouvrir la console d'administration"
          >
            <Shield class="w-3.5 h-3.5 text-indigo-400" />
            <span>Console</span>
          </button>

          <button
            type="button"
            @click="isCollapsed = true"
            class="w-8 h-8 rounded-[10px] flex items-center justify-center border transition hover:opacity-80"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
            title="Réduire le panneau"
            aria-label="Réduire le panneau"
          >
            <PanelLeftClose class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Search + Filters + Summary Tiles -->
      <div class="p-3.5 space-y-3 border-b" style="border-color: var(--border-subtle);">
        <!-- Search Input -->
        <div class="relative">
          <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style="color: var(--text-secondary);" />
          <input
            v-model="carsStore.searchQuery"
            type="text"
            placeholder="Rechercher plaque, marque, modèle…"
            class="w-full h-9 pl-9 pr-8 rounded-[12px] text-xs border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          />
          <button
            v-if="carsStore.searchQuery"
            type="button"
            @click="carsStore.searchQuery = ''"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:opacity-80"
            style="color: var(--text-secondary);"
            aria-label="Effacer la recherche"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Segmented Control -->
        <div
          class="grid grid-cols-4 gap-1 p-1 rounded-[12px] border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <button
            v-for="tab in filterTabs"
            :key="tab.key"
            type="button"
            @click="carsStore.setStatusFilter(tab.key)"
            :class="[
              'py-1.5 px-1 rounded-[9px] text-[11px] font-semibold transition flex items-center justify-center gap-1 truncate',
              carsStore.statusFilter === tab.key ? 'brand-gradient text-white shadow-sm' : 'hover:opacity-80'
            ]"
            :style="carsStore.statusFilter !== tab.key ? { color: 'var(--text-secondary)' } : undefined"
          >
            <span class="truncate">{{ tab.label }}</span>
            <span class="tabular-nums opacity-80 text-[10px]">{{ tab.count }}</span>
          </button>
        </div>

        <!-- 4 Summary Tiles -->
        <div class="grid grid-cols-4 gap-1.5">
          <div
            v-for="tile in summaryTiles"
            :key="tile.label"
            class="rounded-[12px] px-2 py-1.5 border flex flex-col justify-between"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
          >
            <div class="flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: tile.color }" />
              <span class="text-[10px] truncate" style="color: var(--text-secondary);">{{ tile.label }}</span>
            </div>
            <div class="font-display font-bold text-sm tabular-nums mt-0.5" :style="{ color: tile.color }">
              {{ tile.count }}
            </div>
          </div>
        </div>
      </div>

      <!-- Vehicle List -->
      <div class="flex-1 overflow-y-auto p-3 space-y-2">
        <!-- Skeleton Loading -->
        <template v-if="carsStore.loading && carsStore.cars.length === 0">
          <div
            v-for="n in 5"
            :key="n"
            class="rounded-[12px] p-3 border animate-pulse space-y-2.5"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
          >
            <div class="flex items-center justify-between">
              <div class="h-4 w-32 rounded bg-slate-500/20" />
              <div class="h-4 w-16 rounded-full bg-slate-500/20" />
            </div>
            <div class="h-3 w-24 rounded bg-slate-500/15" />
            <div class="h-3 w-40 rounded bg-slate-500/15" />
          </div>
        </template>

        <!-- Empty Search -->
        <div
          v-else-if="carsStore.filteredCars.length === 0"
          class="py-10 px-4 text-center space-y-3"
        >
          <p class="text-xs" style="color: var(--text-secondary);">
            Aucun véhicule ne correspond à votre recherche.
          </p>
          <button
            v-if="carsStore.searchQuery || carsStore.statusFilter !== 'all'"
            type="button"
            @click="clearFilters"
            class="px-3 py-1.5 rounded-[12px] text-xs font-semibold text-white brand-gradient shadow-sm hover:opacity-90 transition"
          >
            Effacer la recherche
          </button>
        </div>

        <!-- Vehicle Cards (Lines, Active First) -->
        <div v-else class="space-y-2">
          <button
            v-for="(car, idx) in collapsedSortedCars"
            :key="car.id"
            type="button"
            @mouseenter="carsStore.setHoveredCar(car.id)"
            @mouseleave="carsStore.setHoveredCar(null)"
            @click="carsStore.selectCar(car.id, true, true)"
            :style="{
              animationDelay: `${Math.min(idx * 30, 300)}ms`,
              backgroundColor: carsStore.selectedCarId === car.id ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-raised)',
              borderColor: carsStore.selectedCarId === car.id ? '#6366F1' : 'var(--border-subtle)',
            }"
            :class="[
              'w-full text-left rounded-[12px] p-3 border transition-all duration-150 hover:border-indigo-400/50 card-stagger group',
              flashingIds.has(car.id) ? 'status-flash' : ''
            ]"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="relative shrink-0">
                  <BrandLogo
                    :brand="car.brand"
                    rounded-class="w-8 h-8 rounded-[10px]"
                    :bg-color="getCarColor(car.color).body"
                    :text-hex="getCarColor(car.color).isLight ? '0B0D1A' : 'FFFFFF'"
                  />
                  <span
                    v-if="car.status === 'moving'"
                    class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2"
                    style="border-color: var(--bg-raised);"
                    title="En route"
                  />
                </div>
                <div class="min-w-0">
                  <div class="font-display font-semibold text-xs truncate" style="color: var(--text-primary);">
                    {{ car.brand }} {{ car.model }}
                  </div>
                  <div class="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0D1A] text-[#F1F2F9] border border-white/15 font-mono text-[10px] font-semibold tabular-nums tracking-wider">
                    <span class="text-[8px] px-1 py-0 rounded bg-indigo-500/25 text-indigo-300 font-bold">TN</span>
                    <span>{{ car.plate }}</span>
                  </div>
                </div>
              </div>
              <StatusBadge :status="car.status" class="shrink-0" />
            </div>

            <div class="mt-2.5 pt-2 border-t flex items-center justify-between gap-2 text-[11px] tabular-nums" style="border-color: var(--border-subtle); color: var(--text-secondary);">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="font-semibold" style="color: var(--text-primary);">
                  {{ car.position ? `${Math.round(car.position.speed)} km/h` : '0 km/h' }}
                </span>
                <span class="truncate">
                  {{ car.position ? `${car.position.lat.toFixed(4)}, ${car.position.lng.toFixed(4)}` : 'Aucun signal' }}
                </span>
              </div>
              <span class="shrink-0 text-[10px]">
                {{ formatRelative(car.position?.timestamp) }}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  </aside>

  <!-- Mobile Bottom Sheet (375px / < md) with 3 heights: peek, half, full -->
  <div
    class="md:hidden fixed inset-x-0 bottom-0 z-30 rounded-t-[16px] border-t shadow-panel flex flex-col transition-all duration-200 ease-out"
    :class="mobileSheetHeightClass"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Drag / Tap Handle -->
    <button
      type="button"
      @click="cycleSheetHeight"
      class="w-full pt-2 pb-2 px-4 flex flex-col items-center gap-1.5 shrink-0"
      aria-label="Ajuster la hauteur du panneau"
    >
      <span class="w-10 h-1 rounded-full bg-slate-400/40" />
      <div class="w-full flex items-center justify-between text-xs">
        <span class="font-display font-semibold" style="color: var(--text-primary);">
          Flotte ({{ carsStore.filteredCars.length }})
        </span>
        <div class="flex items-center gap-2">
          <button
            v-if="authStore.userRole === 'admin'"
            type="button"
            @click.stop="router.push('/console')"
            class="px-2 py-0.5 rounded-[8px] border text-[10px] font-semibold flex items-center gap-1"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <Shield class="w-3 h-3 text-indigo-400" />
            <span>Console</span>
          </button>
          <span class="text-[11px] tabular-nums" style="color: var(--text-secondary);">
            {{ carsStore.metrics.moving }} en route · {{ carsStore.metrics.idle }} à l'arrêt
          </span>
        </div>
      </div>
    </button>

    <!-- Sheet Body (hidden in peek) -->
    <div v-show="sheetHeight !== 'peek'" class="flex-1 flex flex-col min-h-0 px-3 pb-3 gap-2">
      <div class="relative shrink-0">
        <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style="color: var(--text-secondary);" />
        <input
          v-model="carsStore.searchQuery"
          type="text"
          placeholder="Rechercher plaque, marque, modèle…"
          class="w-full h-8 pl-8 pr-7 rounded-[12px] text-xs border focus:outline-none"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
        />
        <button
          v-if="carsStore.searchQuery"
          type="button"
          @click="carsStore.searchQuery = ''"
          class="absolute right-2.5 top-1/2 -translate-y-1/2"
          style="color: var(--text-secondary);"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <div class="grid grid-cols-4 gap-1 p-1 rounded-[12px] border shrink-0" style="background-color: var(--bg-raised); border-color: var(--border-subtle);">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          type="button"
          @click="carsStore.setStatusFilter(tab.key)"
          :class="[
            'py-1 px-1 rounded-[8px] text-[10px] font-semibold transition truncate',
            carsStore.statusFilter === tab.key ? 'brand-gradient text-white' : ''
          ]"
          :style="carsStore.statusFilter !== tab.key ? { color: 'var(--text-secondary)' } : undefined"
        >
          {{ tab.label }} ({{ tab.count }})
        </button>
      </div>

      <div class="flex-1 overflow-y-auto space-y-2">
        <div v-if="carsStore.filteredCars.length === 0" class="py-6 text-center space-y-2">
          <p class="text-xs" style="color: var(--text-secondary);">Aucun véhicule trouvé.</p>
          <button
            v-if="carsStore.searchQuery || carsStore.statusFilter !== 'all'"
            type="button"
            @click="clearFilters"
            class="px-3 py-1 rounded-[10px] text-xs font-semibold text-white brand-gradient"
          >
            Effacer la recherche
          </button>
        </div>

        <button
          v-else
          v-for="car in carsStore.filteredCars"
          :key="car.id"
          type="button"
          @click="handleMobileSelect(car.id)"
          class="w-full text-left rounded-[12px] p-2.5 border flex items-center justify-between gap-2"
          :style="{
            backgroundColor: carsStore.selectedCarId === car.id ? 'rgba(99, 102, 241, 0.14)' : 'var(--bg-raised)',
            borderColor: carsStore.selectedCarId === car.id ? '#6366F1' : 'var(--border-subtle)',
          }"
        >
          <div class="min-w-0">
            <div class="font-display font-semibold text-xs truncate" style="color: var(--text-primary);">
              {{ car.brand }} {{ car.model }}
            </div>
            <div class="text-[10px] font-mono tabular-nums mt-0.5" style="color: var(--text-secondary);">
              {{ car.plate }} · {{ car.position ? `${Math.round(car.position.speed)} km/h` : '0 km/h' }}
            </div>
          </div>
          <StatusBadge :status="car.status" class="shrink-0" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCarsStore } from '../stores/cars';
import { useAuthStore } from '../stores/auth';
import StatusBadge from './StatusBadge.vue';
import BrandLogo from './BrandLogo.vue';
import { getCarColor } from '../utils/car-color';
import { Search, X, PanelLeftClose, PanelLeftOpen, Shield } from 'lucide-vue-next';

const router = useRouter();
const carsStore = useCarsStore();
const authStore = useAuthStore();
const isCollapsed = ref(true);
const sheetHeight = ref<'peek' | 'half' | 'full'>('peek');
const flashingIds = ref(new Set<string>());
const prevStatuses = new Map<string, string>();

const statusRank: Record<string, number> = {
  moving: 0,
  idle: 1,
  offline: 2,
};

const collapsedSortedCars = computed(() => {
  return [...carsStore.filteredCars].sort(
    (a, b) => (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3),
  );
});

function statusBorderColor(status: string): string {
  if (status === 'moving') return '#10B981';
  if (status === 'idle') return '#F59E0B';
  return '#64748B';
}

watch(
  () => carsStore.cars.map((c) => `${c.id}:${c.status}`),
  () => {
    for (const car of carsStore.cars) {
      const prev = prevStatuses.get(car.id);
      if (prev && prev !== car.status) {
        flashingIds.value.add(car.id);
        setTimeout(() => {
          flashingIds.value.delete(car.id);
        }, 750);
      }
      prevStatuses.set(car.id, car.status);
    }
  },
);

const filterTabs = computed(() => [
  { key: 'all' as const, label: 'Tous', count: carsStore.metrics.total },
  { key: 'moving' as const, label: 'En route', count: carsStore.metrics.moving },
  { key: 'idle' as const, label: "À l'arrêt", count: carsStore.metrics.idle },
  { key: 'offline' as const, label: 'Hors ligne', count: carsStore.metrics.offline },
]);

const summaryTiles = computed(() => [
  { label: 'En route', count: carsStore.metrics.moving, color: '#10B981' },
  { label: "À l'arrêt", count: carsStore.metrics.idle, color: '#F59E0B' },
  { label: 'Hors ligne', count: carsStore.metrics.offline, color: '#64748B' },
  { label: 'Alerte', count: 0, color: '#F43F5E' },
]);

const mobileSheetHeightClass = computed(() => {
  if (sheetHeight.value === 'full') return 'h-[82vh]';
  if (sheetHeight.value === 'half') return 'h-[46vh]';
  return 'h-[62px]';
});

function cycleSheetHeight() {
  if (sheetHeight.value === 'peek') sheetHeight.value = 'half';
  else if (sheetHeight.value === 'half') sheetHeight.value = 'full';
  else sheetHeight.value = 'peek';
}

function handleMobileSelect(carId: string) {
  carsStore.selectCar(carId, true, true);
  sheetHeight.value = 'peek';
}

function clearFilters() {
  carsStore.searchQuery = '';
  carsStore.setStatusFilter('all');
}

function formatRelative(ts?: string): string {
  if (!ts) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  return `${diffH} h`;
}
</script>
