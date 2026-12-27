<template>
  <div
    class="w-80 sm:w-88 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden flex flex-col transition-all duration-300"
    :class="isCollapsed ? 'max-h-12' : 'max-h-[380px] sm:max-h-[440px]'"
  >
    <!-- Header with Toggle Arrow (Default Closed) -->
    <div
      @click="toggleCollapse"
      class="px-3.5 py-2.5 flex items-center justify-between cursor-pointer select-none bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition group"
      :title="isCollapsed ? 'Cliquer sur la flèche pour ouvrir la liste de tous les véhicules' : 'Cliquer pour fermer'"
    >
      <div class="flex items-center gap-2">
        <div class="relative flex items-center justify-center">
          <span
            class="w-2.5 h-2.5 rounded-full shadow-sm"
            :class="movingCars.length > 0 ? 'bg-emerald-500' : 'bg-amber-500'"
          />
          <span
            v-if="movingCars.length > 0"
            class="animate-ping absolute w-3.5 h-3.5 rounded-full bg-emerald-400 opacity-60 pointer-events-none"
          />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {{ movingCars.length > 0 ? 'Véhicules Actifs' : 'Flotte Véhicules' }}
            </h3>
            <span
              :class="[
                'px-1.5 py-0.2 rounded-full text-[10px] font-bold border',
                movingCars.length > 0
                  ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              ]"
            >
              {{ movingCars.length > 0 ? `${movingCars.length} en route` : `${carsStore.cars.length} véhicules` }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5">
        <span class="text-[10px] text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
          {{ movingCars.length > 0 ? `${movingCars.length} actif(s)` : 'Tous à l\'arrêt' }}
        </span>
        <!-- Top Arrow Button to open/close list -->
        <button
          type="button"
          class="p-1 rounded-lg text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition"
          :title="isCollapsed ? 'Cliquer pour ouvrir la liste complète' : 'Cliquer pour fermer'"
        >
          <ChevronUp v-if="isCollapsed" class="w-4 h-4 text-indigo-500" />
          <ChevronDown v-else class="w-4 h-4 text-slate-500" />
        </button>
      </div>
    </div>

    <!-- Body (Visible when auto-opened for active cars, OR opened by user clicking the top arrow) -->
    <div v-show="!isCollapsed" class="flex-1 flex flex-col min-h-0">
      <!-- Tabs: Switch between Active Cars and All Cars -->
      <div class="px-2.5 py-1.5 flex items-center gap-1 border-b border-slate-100 dark:border-slate-800/60 bg-white/40 dark:bg-slate-900/40 text-[11px]">
        <button
          type="button"
          @click="activeTab = 'moving'"
          :class="[
            'px-2 py-0.5 rounded-lg font-semibold transition flex items-center gap-1',
            activeTab === 'moving'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          ]"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>Actifs en route ({{ movingCars.length }})</span>
        </button>

        <button
          type="button"
          @click="activeTab = 'all'"
          :class="[
            'px-2 py-0.5 rounded-lg font-semibold transition',
            activeTab === 'all'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          ]"
        >
          Tous les véhicules ({{ carsStore.cars.length }})
        </button>

        <button
          v-if="idleCars.length > 0"
          type="button"
          @click="activeTab = 'idle'"
          :class="[
            'px-2 py-0.5 rounded-lg font-semibold transition',
            activeTab === 'idle'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          ]"
        >
          À l'arrêt ({{ idleCars.length }})
        </button>
      </div>

      <!-- Scrollable Cars List -->
      <div class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-1.5 space-y-1">
        <button
          v-for="car in displayedCars"
          :key="car.id"
          type="button"
          @click="handleSelectCar(car.id)"
          :class="[
            'w-full text-left p-2.5 rounded-xl transition-all duration-200 flex items-center justify-between gap-2.5 group',
            carsStore.selectedCarId === car.id
              ? 'bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-400/50 shadow-sm ring-2 ring-indigo-500/20'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
          ]"
        >
          <!-- Left: Plate, Brand, Model & Color -->
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 mb-1">
              <span class="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs">
                {{ car.plate }}
              </span>
              <span
                class="w-2.5 h-2.5 rounded-full border border-slate-300 dark:border-slate-600 shadow-xs flex-shrink-0"
                :style="{ backgroundColor: getCarColor(car.color).body }"
                :title="`Couleur: ${getCarColor(car.color).label}`"
              />
              <span
                v-if="carsStore.selectedCarId === car.id && carsStore.followSelectedCar"
                class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500 text-white animate-pulse"
              >
                SUIVI
              </span>
            </div>
            <div class="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
              {{ car.brand }} {{ car.model }}
            </div>
            <!-- Last Position Time -->
            <div class="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              <Clock class="w-3 h-3 text-slate-400 flex-shrink-0" />
              <span>Dernière pos: {{ formatLastTime(car.position?.timestamp) }}</span>
            </div>
          </div>

          <!-- Right: Speed & Status Badge -->
          <div class="flex flex-col items-end gap-1 flex-shrink-0">
            <div
              class="flex items-center gap-1 font-mono text-[11px] font-bold"
              :class="car.status === 'moving' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'"
            >
              <Gauge class="w-3 h-3" />
              <span>{{ car.position ? Math.round(car.position.speed) : 0 }} km/h</span>
            </div>
            <div class="flex items-center gap-1 text-[9px]">
              <span
                class="w-1.5 h-1.5 rounded-full"
                :class="[
                  car.status === 'moving' ? 'bg-emerald-500' :
                  car.status === 'idle' ? 'bg-amber-500' : 'bg-slate-400'
                ]"
              />
              <span class="text-slate-600 dark:text-slate-400 font-medium">
                {{ car.status === 'moving' ? 'En route' : car.status === 'idle' ? 'À l\'arrêt' : 'Hors-ligne' }}
              </span>
            </div>
          </div>
        </button>

        <!-- Empty state -->
        <div v-if="displayedCars.length === 0" class="p-5 text-center text-xs text-slate-400">
          <p class="font-medium">Aucun véhicule actif en déplacement actuellement.</p>
          <button
            type="button"
            @click="activeTab = 'all'"
            class="mt-2 px-3 py-1 rounded-lg bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-slate-700 transition"
          >
            Voir tous les véhicules ({{ carsStore.cars.length }})
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useCarsStore } from '../stores/cars';
import { getCarColor } from '../utils/car-color';
import { ChevronDown, ChevronUp, Gauge, Clock } from 'lucide-vue-next';

const carsStore = useCarsStore();

// Default CLOSED as requested
const isCollapsed = ref<boolean>(true);

// Active cars that are MOVING / driving on the road
const movingCars = computed(() => {
  return carsStore.cars
    .filter((c) => c.status === 'moving' || (c.position && c.position.speed > 2))
    .sort((a, b) => (b.position?.speed || 0) - (a.position?.speed || 0));
});

// Parked / idle cars
const idleCars = computed(() => {
  return carsStore.cars.filter((c) => c.status === 'idle' || (c.position && c.position.speed <= 2));
});

// Active tab: 'moving' when auto-opened for active cars, or 'all' when user opens all list
const activeTab = ref<'moving' | 'all' | 'idle'>('moving');

const displayedCars = computed(() => {
  if (activeTab.value === 'moving') {
    return movingCars.value;
  }
  if (activeTab.value === 'idle') {
    return idleCars.value;
  }
  // 'all': all fleet cars
  return carsStore.cars;
});

// Format relative last position timestamp
function formatLastTime(iso?: string) {
  if (!iso) return 'Non disponible';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Non disponible';
  const now = Date.now();
  const diffSec = Math.floor((now - d.getTime()) / 1000);
  if (diffSec < 60) return "À l'instant";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  return (
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) +
    ' ' +
    d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  );
}

// 1. AUTO OPEN FOR ACTIVE CARS ONLY:
// As soon as any vehicle is active (moving), automatically open the list and show active cars only!
watch(
  () => movingCars.value.length,
  (newMovingCount, oldMovingCount) => {
    if (newMovingCount > 0 && (oldMovingCount === undefined || oldMovingCount === 0)) {
      isCollapsed.value = false;
      activeTab.value = 'moving';
    }
  },
  { immediate: true },
);

// 2. USER CLICKS THE TOP ARROW TO OPEN THE FULL LIST:
// When user manually opens the list, default to 'all' so they can see all cars!
function toggleCollapse() {
  const willOpen = isCollapsed.value;
  isCollapsed.value = !isCollapsed.value;
  if (willOpen) {
    // If opening manually, show all cars so user can inspect the full fleet
    if (movingCars.value.length === 0) {
      activeTab.value = 'all';
    }
  }
}

function handleSelectCar(carId: string) {
  carsStore.selectCar(carId, true, true);
}
</script>
