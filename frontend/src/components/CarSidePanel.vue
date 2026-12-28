<template>
  <aside
    v-if="car"
    class="fixed md:static inset-x-0 bottom-0 md:inset-auto z-40 md:z-20 w-full md:w-[320px] h-[72vh] md:h-full shrink-0 rounded-t-[16px] md:rounded-none border-t md:border-t-0 md:border-l shadow-panel flex flex-col overflow-hidden transition-transform duration-200 ease-out"
    style="background-color: var(--bg-panel); border-color: var(--border-subtle);"
  >
    <!-- Mobile Drag Handle -->
    <div class="md:hidden pt-2 pb-1 flex justify-center shrink-0">
      <span class="w-10 h-1 rounded-full bg-slate-400/40" />
    </div>

    <!-- Header -->
    <div
      class="px-4 py-3 border-b flex items-start justify-between gap-2.5 shrink-0"
      style="border-color: var(--border-subtle);"
    >
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          <div class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0D1A] text-[#F1F2F9] border border-white/15 font-mono text-[11px] font-semibold tabular-nums tracking-wider">
            <span class="text-[8px] px-1 rounded bg-indigo-500/25 text-indigo-300 font-bold">TN</span>
            <span>{{ car.plate }}</span>
          </div>
          <StatusBadge :status="car.status" />
        </div>

        <div class="flex items-center gap-2">
          <BrandLogo
            :brand="car.brand"
            rounded-class="w-7 h-7 rounded-[8px]"
          />
          <h2 class="font-display font-bold text-sm truncate" style="color: var(--text-primary);">
            {{ car.brand }} {{ car.model }}
          </h2>
        </div>

        <p class="text-[11px] tabular-nums" style="color: var(--text-secondary);">
          {{ lastPositionLabel }}
        </p>
      </div>

      <button
        type="button"
        @click="$emit('close')"
        class="w-7 h-7 rounded-[9px] flex items-center justify-center border transition hover:opacity-80 shrink-0"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        aria-label="Fermer le panneau"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Scrollable Body -->
    <div class="flex-1 overflow-y-auto p-3.5 space-y-3">
      <!-- Stat Grid (existing fields only) -->
      <div class="grid grid-cols-2 gap-2">
        <div
          class="rounded-[10px] p-2.5 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1 text-[10px]" style="color: var(--text-secondary);">
            <Gauge class="w-3 h-3 text-indigo-400" />
            <span>Vitesse</span>
          </div>
          <div class="mt-0.5 font-display font-bold text-base tabular-nums" style="color: var(--text-primary);">
            {{ currentSpeed }} <span class="text-[11px] font-normal" style="color: var(--text-secondary);">km/h</span>
          </div>
        </div>

        <div
          class="rounded-[10px] p-2.5 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1 text-[10px]" style="color: var(--text-secondary);">
            <KeyRound class="w-3 h-3 text-amber-400" />
            <span>Contact</span>
          </div>
          <div class="mt-1 flex items-center gap-1.5">
            <span
              class="w-2 h-2 rounded-full"
              :style="{ backgroundColor: isIgnitionOn ? '#10B981' : '#64748B' }"
            />
            <span class="font-display font-semibold text-xs" style="color: var(--text-primary);">
              {{ isIgnitionOn ? 'Allumé' : 'Éteint' }}
            </span>
          </div>
        </div>

        <div
          v-if="typeof car.fuelLevel === 'number'"
          class="rounded-[10px] p-2.5 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1 text-[10px]" style="color: var(--text-secondary);">
            <Fuel class="w-3 h-3 text-amber-400" />
            <span>Carburant</span>
          </div>
          <div class="mt-0.5 font-display font-bold text-sm tabular-nums" style="color: var(--text-primary);">
            {{ car.fuelLevel }}%
          </div>
        </div>

        <div
          v-if="gpsProviderName"
          class="rounded-[10px] p-2.5 border"
          style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
        >
          <div class="flex items-center gap-1 text-[10px]" style="color: var(--text-secondary);">
            <Radio class="w-3 h-3 text-[#10B981]" />
            <span>Fournisseur</span>
          </div>
          <div class="mt-0.5 font-display font-semibold text-xs truncate" style="color: var(--text-primary);">
            {{ gpsProviderName }}
          </div>
        </div>
      </div>

      <!-- Coordinates + Copy -->
      <div
        class="rounded-[10px] p-3 border space-y-2"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5 text-[11px] font-semibold" style="color: var(--text-primary);">
            <MapPin class="w-3 h-3 text-[#10B981]" />
            <span>Coordonnées GPS</span>
          </div>
          <button
            v-if="car.position"
            type="button"
            @click="copyCoords"
            class="px-2 py-0.5 rounded-[7px] text-[10px] font-semibold flex items-center gap-1 border transition hover:opacity-80"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <Check v-if="copied" class="w-3 h-3 text-[#10B981]" />
            <Copy v-else class="w-3 h-3" />
            <span>{{ copied ? 'Copié' : 'Copier' }}</span>
          </button>
        </div>

        <div class="font-mono text-[11px] tabular-nums" style="color: var(--text-secondary);">
          {{ car.position ? `${car.position.lat.toFixed(6)}, ${car.position.lng.toFixed(6)}` : 'En attente de signal GPS' }}
        </div>

        <div
          v-if="car.position && typeof car.position.heading === 'number'"
          class="pt-1.5 border-t flex items-center justify-between text-[10px] tabular-nums"
          style="border-color: var(--border-subtle); color: var(--text-secondary);"
        >
          <span class="flex items-center gap-1">
            <Compass class="w-3 h-3 text-indigo-400" />
            Cap
          </span>
          <span class="font-mono font-semibold" style="color: var(--text-primary);">
            {{ Math.round(car.position.heading) }}° ({{ compassDirection }})
          </span>
        </div>

        <div
          v-if="carImei"
          class="pt-1.5 border-t flex items-center justify-between text-[10px] tabular-nums"
          style="border-color: var(--border-subtle); color: var(--text-secondary);"
        >
          <span class="flex items-center gap-1">
            <Cpu class="w-3 h-3" />
            IMEI
          </span>
          <span class="font-mono" style="color: var(--text-primary);">
            {{ carImei }}
          </span>
        </div>
      </div>

      <!-- Online Alert Sound -->
      <div
        class="rounded-[10px] p-3 border space-y-2"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle);"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-[11px] font-semibold" style="color: var(--text-primary);">
            <BellRing class="w-3.5 h-3.5 text-[#10B981]" />
            <span>Alerte sonore si en ligne</span>
          </div>
          <button
            type="button"
            @click="toggleAlertEnabled"
            :class="[
              'px-2.5 py-0.5 rounded-full text-[10px] font-bold transition',
              alertEnabled ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40' : 'border opacity-70'
            ]"
            :style="!alertEnabled ? { backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' } : undefined"
          >
            {{ alertEnabled ? 'Activée' : 'Désactivée' }}
          </button>
        </div>

        <div class="flex items-center gap-2">
          <select
            v-model="alertSound"
            @change="persistAlertConfig"
            class="flex-1 h-8 px-2 rounded-[8px] border text-[11px] font-medium outline-none"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <option v-for="s in ALERT_SOUNDS" :key="s.id" :value="s.id">
              {{ s.label }}
            </option>
          </select>
          <button
            type="button"
            @click="playAlertSound(alertSound, car)"
            class="h-8 px-2.5 rounded-[8px] border text-[11px] font-semibold flex items-center gap-1 transition hover:opacity-85 shrink-0"
            style="background-color: var(--bg-panel); border-color: var(--border-subtle); color: var(--text-primary);"
          >
            <Volume2 class="w-3.5 h-3.5 text-indigo-400" />
            <span>Tester</span>
          </button>
        </div>
      </div>

      <!-- Actions -->
      <div class="space-y-1.5 pt-0.5">
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            :disabled="!car.position"
            @click="carsStore.toggleFollow()"
            :class="[
              'h-9 px-2.5 rounded-[10px] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-40',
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
            class="h-9 px-2.5 rounded-[10px] text-[11px] font-semibold flex items-center justify-center gap-1.5 border transition hover:opacity-90 disabled:opacity-40"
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
          class="w-full h-9 px-3 rounded-[10px] text-[11px] font-semibold flex items-center justify-center gap-1.5 border transition hover:opacity-90"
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
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useCarsStore } from '../stores/cars';
import { CarWithLiveState } from '../types';
import {
  ALERT_SOUNDS,
  AlertSoundId,
  getCarAlertConfig,
  playAlertSound,
  saveCarAlertConfig,
} from '../utils/alert-sounds';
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
  BellRing,
  Volume2,
} from 'lucide-vue-next';

const props = defineProps<{
  car: CarWithLiveState | null;
}>();

defineEmits(['close']);

const carsStore = useCarsStore();
const copied = ref(false);
const alertEnabled = ref(false);
const alertSound = ref<AlertSoundId>('voice');

function syncAlertFromStorage() {
  if (!props.car?.id) return;
  const cfg = getCarAlertConfig(props.car.id);
  alertEnabled.value = cfg.enabled;
  alertSound.value = cfg.sound;
}

watch(
  () => props.car?.id,
  (carId) => {
    if (!carId) return;
    syncAlertFromStorage();
  },
  { immediate: true },
);

function persistAlertConfig() {
  if (!props.car) return;
  saveCarAlertConfig(props.car.id, {
    enabled: alertEnabled.value,
    sound: alertSound.value,
  });
}

function toggleAlertEnabled() {
  alertEnabled.value = !alertEnabled.value;
  persistAlertConfig();
  if (alertEnabled.value && props.car) {
    void playAlertSound(alertSound.value, props.car);
  }
}
const nowTick = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  window.addEventListener('autotrack-car-alerts-change', syncAlertFromStorage);
  timer = setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  window.removeEventListener('autotrack-car-alerts-change', syncAlertFromStorage);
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
