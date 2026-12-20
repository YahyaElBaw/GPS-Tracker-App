<template>
  <div class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm transition-colors">
    <!-- Search Bar with Quick Selection Dropdown -->
    <div class="relative flex-1 min-w-[220px] max-w-md">
      <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        v-model="carsStore.searchQuery"
        @focus="isFocused = true"
        @blur="handleBlur"
        type="text"
        placeholder="Rechercher par immatriculation, marque, modèle..."
        class="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
      />
      <button
        v-if="carsStore.searchQuery"
        @click="carsStore.searchQuery = ''"
        class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        ✕
      </button>

      <!-- Autocomplete Dropdown on search -->
      <div
        v-if="isFocused && carsStore.searchQuery && carsStore.filteredCars.length > 0"
        class="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 max-h-64 overflow-y-auto"
      >
        <button
          v-for="car in carsStore.filteredCars.slice(0, 8)"
          :key="car.id"
          type="button"
          @mousedown.prevent="selectAndFocus(car.id)"
          class="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-indigo-50 dark:hover:bg-slate-800/80 transition text-xs group"
        >
          <div class="flex items-center gap-2">
            <span class="font-mono font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-1.5 py-0.5 rounded text-[10px] tracking-wider">
              {{ car.plate }}
            </span>
            <span class="font-semibold text-slate-800 dark:text-slate-200">
              {{ car.brand }} {{ car.model }}
            </span>
          </div>

          <div class="flex items-center gap-2">
            <span
              :class="[
                'px-2 py-0.5 rounded-full text-[10px] font-medium capitalize',
                car.status === 'moving' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' :
                car.status === 'idle' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400' :
                'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              ]"
            >
              {{ car.status }}
            </span>
            <span class="text-[10px] text-indigo-500 opacity-0 group-hover:opacity-100 transition font-medium">
              Zoom & Suivre &rarr;
            </span>
          </div>
        </button>
      </div>
    </div>

    <!-- Status Filter Buttons -->
    <div class="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
      <button
        @click="carsStore.setStatusFilter('all')"
        :class="[
          'px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5',
          carsStore.statusFilter === 'all'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
        ]"
      >
        <span>Tous</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 dark:bg-white/10">{{ carsStore.metrics.total }}</span>
      </button>

      <button
        @click="carsStore.setStatusFilter('moving')"
        :class="[
          'px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5',
          carsStore.statusFilter === 'moving'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
        ]"
      >
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        <span>En route</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 dark:bg-white/10">{{ carsStore.metrics.moving }}</span>
      </button>

      <button
        @click="carsStore.setStatusFilter('idle')"
        :class="[
          'px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5',
          carsStore.statusFilter === 'idle'
            ? 'bg-amber-600 text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
        ]"
      >
        <span class="w-1.5 h-1.5 rounded-full bg-amber-400" />
        <span>À l'arrêt</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 dark:bg-white/10">{{ carsStore.metrics.idle }}</span>
      </button>

      <button
        @click="carsStore.setStatusFilter('offline')"
        :class="[
          'px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5',
          carsStore.statusFilter === 'offline'
            ? 'bg-slate-700 text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
        ]"
      >
        <span class="w-1.5 h-1.5 rounded-full bg-slate-400" />
        <span>Hors-ligne</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 dark:bg-white/10">{{ carsStore.metrics.offline }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useCarsStore } from '../stores/cars';
import { Search } from 'lucide-vue-next';

const carsStore = useCarsStore();
const isFocused = ref(false);

function handleBlur() {
  setTimeout(() => {
    isFocused.value = false;
  }, 200);
}

function selectAndFocus(carId: string) {
  carsStore.selectCar(carId, true, true);
  isFocused.value = false;
}
</script>
