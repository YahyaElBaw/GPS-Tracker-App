<template>
  <aside
    v-if="car"
    class="fixed md:static inset-x-0 bottom-0 md:inset-auto z-40 md:z-20 w-full md:w-[400px] h-[75vh] md:h-full shrink-0 rounded-t-[16px] md:rounded-none border-t md:border-t-0 md:border-l shadow-panel flex flex-col overflow-hidden transition-transform duration-200 ease-out"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Mobile Drag Handle -->
    <div class="md:hidden pt-2 pb-1 flex justify-center shrink-0">
      <span class="w-10 h-1 rounded-full bg-slate-400/40" />
    </div>

    <!-- Header -->
    <div
      class="px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0"
      style="border-color: var(--border-subtle);"
    >
      <div class="min-w-0 flex-1 space-y-1.5">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B0D1A] text-[#F1F2F9] border border-white/15 font-mono text-xs font-semibold tabular-nums tracking-wider">
            <span class="text-[9px] px-1 rounded bg-indigo-500/25 text-indigo-300 font-bold">TN</span>
            <span>{{ car.plate }}</span>
          </div>
          <StatusBadge :status="car.status" />
        </div>

        <div class="flex items-center gap-2.5">
          <BrandLogo
            :brand="car.brand"
            rounded-class="w-8 h-8 rounded-[9px]"
          />
          <h2 class="font-display font-bold text-base truncate" style="color: var(--text-primary);">
            {{ car.brand }} {{ car.model }}
          </h2>
        </div>

        <p class="text-xs tabular-nums" style="color: var(--text-secondary);">
          {{ lastPositionLabel }}
        </p>
      </div>

      <button
        type="button"
        @click="$emit('close')"
        class="w-8 h-8 rounded-[10px] flex items-center justify-center border transition hover:opacity-80 shrink-0"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        aria-label="Fermer le panneau"
      >
        <X class="w-4 h-4" />
      </button>
    </div>

    <!-- Scrollable Body -->
    <div class="flex-1 overflow-y-auto p-5 space-y-4">
      <!-- Stat Grid (existing fields only) -->
      <div class="grid grid-cols-2 gap-2.5">
        <div
          class="rounded-[12px] p-3 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1.5 text-[11px]" style="color: var(--text-secondary);">
            <Gauge class="w-3.5 h-3.5 text-indigo-400" />
            <span>Vitesse</span>
          </div>
          <div class="mt-1 font-display font-bold text-lg tabular-nums" style="color: var(--text-primary);">
            {{ currentSpeed }} <span class="text-xs font-normal" style="color: var(--text-secondary);">km/h</span>
          </div>
        </div>

        <div
          class="rounded-[12px] p-3 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1.5 text-[11px]" style="color: var(--text-secondary);">
            <KeyRound class="w-3.5 h-3.5 text-amber-400" />
            <span>Contact</span>
          </div>
          <div class="mt-1.5 flex items-center gap-2">
            <span
              class="w-2 h-2 rounded-full"
              :style="{ backgroundColor: isIgnitionOn ? '#10B981' : '#64748B' }"
            />
            <span class="font-display font-semibold text-sm" style="color: var(--text-primary);">
              {{ isIgnitionOn ? 'Allumé' : 'Éteint' }}
            </span>
          </div>
        </div>

        <div
          v-if="typeof car.fuelLevel === 'number'"
          class="rounded-[12px] p-3 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1.5 text-[11px]" style="color: var(--text-secondary);">
            <Fuel class="w-3.5 h-3.5 text-amber-400" />
            <span>Carburant</span>
          </div>
          <div class="mt-1 font-display font-bold text-base tabular-nums" style="color: var(--text-primary);">
            {{ car.fuelLevel }}%
          </div>
        </div>

        <div
          v-if="gpsProviderName"
          class="rounded-[12px] p-3 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1.5 text-[11px]" style="color: var(--text-secondary);">
            <Radio class="w-3.5 h-3.5 text-[#10B981]" />
            <span>Fournisseur</span>
          </div>
          <div class="mt-1 font-display font-semibold text-sm truncate" style="color: var(--text-primary);">
            {{ gpsProviderName }}
          </div>
        </div>
      </div>

      <!-- Coordinates + Copy -->
      <div
        class="rounded-[12px] p-3.5 border space-y-2"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
            <MapPin class="w-3.5 h-3.5 text-[#10B981]" />
            <span>Coordonnées GPS</span>
          </div>
          <button
            v-if="car.position"
            type="button"
            @click="copyCoords"
            class="px-2 py-1 rounded-[8px] text-[11px] font-semibold flex items-center gap-1 border transition hover:opacity-80"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <Check v-if="copied" class="w-3 h-3 text-[#10B981]" />
            <Copy v-else class="w-3 h-3" />
            <span>{{ copied ? 'Copié' : 'Copier' }}</span>
          </button>
        </div>

        <div class="font-mono text-xs tabular-nums" style="color: var(--text-secondary);">
          {{ car.position ? `${car.position.lat.toFixed(6)}, ${car.position.lng.toFixed(6)}` : 'En attente de signal GPS' }}
        </div>

        <div
          v-if="car.position && typeof car.position.heading === 'number'"
          class="pt-2 border-t flex items-center justify-between text-[11px] tabular-nums"
          style="border-color: var(--border-subtle); color: var(--text-secondary);"
        >
          <span class="flex items-center gap-1.5">
            <Compass class="w-3.5 h-3.5 text-indigo-400" />
            Cap
          </span>
          <span class="font-mono font-semibold" style="color: var(--text-primary);">
            {{ Math.round(car.position.heading) }}° ({{ compassDirection }})
          </span>
        </div>

        <div
          v-if="carImei"
          class="pt-2 border-t flex items-center justify-between text-[11px] tabular-nums"
          style="border-color: var(--border-subtle); color: var(--text-secondary);"
        >
          <span class="flex items-center gap-1.5">
            <Cpu class="w-3.5 h-3.5" />
            IMEI
          </span>
          <span class="font-mono" style="color: var(--text-primary);">
            {{ carImei }}
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="space-y-2 pt-1">
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            :disabled="!car.position"
            @click="carsStore.toggleFollow()"
            :class="[
              'h-10 px-3 rounded-[12px] text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-40',
              carsStore.followSelectedCar ? 'brand-gradient text-white shadow-md' : 'border hover:opacity-90'
            ]"
            :style="!carsStore.followSelectedCar ? { backgroundColor: 'var(--bg-raised)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' } : undefined"
          >
            <LocateFixed class="w-3.5 h-3.5" />
            <span>{{ carsStore.followSelectedCar ? 'Suivi actif' : 'Suivre' }}</span>
          </button>

          <button
            type="button"
            :disabled="!car.position"
            @click="carsStore.centerOnCar(car.id)"
            class="h-10 px-3 rounded-[12px] text-xs font-semibold flex items-center justify-center gap-1.5 border transition hover:opacity-90 disabled:opacity-40"
            style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <Crosshair class="w-3.5 h-3.5 text-indigo-400" />
            <span>Centrer</span>
          </button>
        </div>

        <a
          v-if="googleMapsUrl"
          :href="googleMapsUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="w-full h-10 px-3 rounded-[12px] text-xs font-semibold flex items-center justify-center gap-1.5 border transition hover:opacity-90"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-primary);"
        >
          <ExternalLink class="w-3.5 h-3.5 text-indigo-400" />
          <span>Ouvrir dans Google Maps</span>
        </a>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useCarsStore } from '../stores/cars';
import { CarWithLiveState } from '../types';
import StatusBadge from './StatusBadge.vue';
import BrandLogo from './BrandLogo.vue';
import {
  X,
  Gauge,
  KeyRound,
  Compass,
  MapPin,
  Fuel,
  Cpu,
  LocateFixed,
  Crosshair,
  Copy,
  Check,
  ExternalLink,
  Radio,
} from 'lucide-vue-next';

const props = defineProps<{
  car: CarWithLiveState | null;
}>();

defineEmits(['close']);

const carsStore = useCarsStore();
const copied = ref(false);
const nowTick = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  timer = setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

const currentSpeed = computed(() => (props.car?.position ? Math.round(props.car.position.speed) : 0));
const isIgnitionOn = computed(() => props.car?.position?.ignition ?? false);

const gpsProviderName = computed(() => {
  const p = (props.car?.gpsProvider || props.car?.position?.provider || '').toLowerCase();
  if (p === 'traci') return 'Traci.tn';
  if (p === 'winnou') return 'Winnou.tn';
  return props.car?.gpsProvider || props.car?.position?.provider || '';
});

const carImei = computed(() => props.car?.gpsImei || props.car?.position?.imei || props.car?.trackerId || '');

const compassDirection = computed(() => {
  if (!props.car?.position) return 'N';
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const normalized = ((props.car.position.heading % 360) + 360) % 360;
  return directions[Math.round(normalized / 45) % 8];
});

const lastPositionLabel = computed(() => {
  if (!props.car?.position?.timestamp) return 'Aucun signal reçu';
  const time = new Date(props.car.position.timestamp).getTime();
  const diffSec = Math.max(0, Math.floor((nowTick.value - time) / 1000));
  if (diffSec < 5) return "Dernière position à l'instant";
  if (diffSec < 60) return `Dernière position il y a ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Dernière position il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  return `Dernière position il y a ${diffH} h`;
});

const googleMapsUrl = computed(() => {
  if (!props.car?.position) return '';
  return `https://www.google.com/maps?q=${props.car.position.lat},${props.car.position.lng}`;
});

async function copyCoords() {
  if (!props.car?.position) return;
  const text = `${props.car.position.lat.toFixed(6)}, ${props.car.position.lng.toFixed(6)}`;
  await navigator.clipboard.writeText(text);
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 1500);
}
</script>
