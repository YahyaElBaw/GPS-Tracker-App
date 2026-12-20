<template>
  <div class="relative w-full h-full flex-1 overflow-hidden">
    <!-- Map Canvas -->
    <div
      ref="mapContainer"
      class="w-full h-full z-10"
      style="width: 100%; height: 100%; min-height: 300px;"
      :class="{
        'opacity-65': socketStore.status === 'disconnected',
        'osm-dark-tiles': activeLayer === 'vector' && isDarkTheme,
      }"
    />

    <!-- Soft Shimmer Overlay while Loading Initial Fleet -->
    <div
      v-if="carsStore.loading && carsStore.cars.length === 0"
      class="absolute inset-0 z-20 pointer-events-none bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent animate-pulse"
    />

    <!-- Connection Lost Banner -->
    <div
      v-if="socketStore.status === 'disconnected'"
      class="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-full glass-panel border-[#F59E0B]/40 text-xs font-semibold text-[#F59E0B] flex items-center gap-2 shadow-panel"
    >
      <WifiOff class="w-3.5 h-3.5 shrink-0" />
      <span>Connexion perdue, reconnexion…</span>
    </div>

    <!-- Top-Right Unified Controls: Vue d'ensemble + Layer Switcher -->
    <div class="absolute top-4 right-4 z-20 flex items-center gap-2 pointer-events-auto">
      <button
        type="button"
        @click="carsStore.closeFollow()"
        class="h-9 px-3 rounded-[12px] glass-panel text-xs font-semibold flex items-center gap-1.5 transition hover:opacity-90"
        style="color: var(--text-primary);"
        title="Vue d'ensemble flotte"
      >
        <Maximize2 class="w-3.5 h-3.5 text-indigo-400 shrink-0" />
        <span class="hidden sm:inline">Vue d'ensemble</span>
      </button>

      <div class="glass-panel rounded-[12px] p-1 flex items-center gap-0.5 text-xs">
        <button
          v-for="layer in layerOptions"
          :key="layer.key"
          type="button"
          @click="changeLayer(layer.key)"
          :class="[
            'h-7 px-2.5 rounded-[9px] font-semibold transition flex items-center gap-1.5',
            activeLayer === layer.key ? 'brand-gradient text-white shadow-sm' : 'hover:opacity-80'
          ]"
          :style="activeLayer !== layer.key ? { color: 'var(--text-secondary)' } : undefined"
          :title="layer.title"
        >
          <component :is="layer.icon" class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">{{ layer.label }}</span>
        </button>
      </div>
    </div>

    <!-- Bottom-Right Real Speedometer Counter when Right Drawer is Closed -->
    <div
      v-if="carsStore.selectedCar && !carsStore.drawerOpen"
      class="absolute bottom-20 md:bottom-5 right-4 z-20 glass-panel rounded-[16px] p-3.5 flex items-center gap-3 shadow-panel"
    >
      <button
        type="button"
        @click="carsStore.openDrawer()"
        class="flex items-center gap-3 text-left group"
        title="Ouvrir les détails du véhicule"
      >
        <!-- Analog + Digital Speedometer Gauge (0–180 km/h) -->
        <div class="relative w-24 h-16 shrink-0 flex items-end justify-center">
          <svg viewBox="0 0 120 74" class="w-full h-full overflow-visible">
            <!-- Background Track Arc -->
            <path
              d="M 12 64 A 48 48 0 0 1 108 64"
              fill="none"
              stroke="rgba(154, 160, 195, 0.2)"
              stroke-width="8"
              stroke-linecap="round"
            />
            <!-- Active Speed Arc -->
            <path
              d="M 12 64 A 48 48 0 0 1 108 64"
              fill="none"
              :stroke="speedGaugeColor"
              stroke-width="8"
              stroke-linecap="round"
              stroke-dasharray="150.8"
              :stroke-dashoffset="speedArcOffset"
              class="transition-all duration-500 ease-out"
            />
            <!-- Needle -->
            <g
              :style="{
                transformOrigin: '60px 64px',
                transform: `rotate(${speedNeedleDeg}deg)`,
              }"
              class="transition-transform duration-500 ease-out"
            >
              <line x1="60" y1="64" x2="60" y2="22" stroke="#F43F5E" stroke-width="2.5" stroke-linecap="round" />
              <circle cx="60" cy="64" r="4.5" fill="#F1F2F9" stroke="#6366F1" stroke-width="2" />
            </g>
          </svg>
          <div class="absolute bottom-0 text-center leading-none">
            <span class="font-display font-bold text-lg tabular-nums" style="color: var(--text-primary);">
              {{ selectedSpeed }}
            </span>
            <span class="text-[9px] font-medium ml-0.5" style="color: var(--text-secondary);">km/h</span>
          </div>
        </div>

        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: getStatusColor(carsStore.selectedCar.status) }"
            />
            <span class="font-mono text-xs font-bold tabular-nums" style="color: var(--text-primary);">
              {{ carsStore.selectedCar.plate }}
            </span>
          </div>
          <div class="text-[11px] truncate max-w-[120px] mt-0.5" style="color: var(--text-secondary);">
            {{ carsStore.selectedCar.brand }} {{ carsStore.selectedCar.model }}
          </div>
          <div class="text-[10px] text-indigo-400 font-medium mt-0.5 group-hover:underline">
            Voir détails
          </div>
        </div>
      </button>

      <button
        type="button"
        @click="carsStore.closeFollow()"
        class="w-8 h-8 rounded-[10px] flex items-center justify-center border transition hover:bg-[#F43F5E]/15 hover:text-[#F43F5E] self-start"
        style="background-color: var(--bg-raised); border-color: var(--border-subtle); color: var(--text-secondary);"
        title="Arrêter le suivi et recadrer la flotte"
        aria-label="Arrêter le suivi"
      >
        <X class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import L from 'leaflet';
import { useCarsStore } from '../stores/cars';
import { useSocketStore } from '../stores/socket';
import { CarStatus, CarWithLiveState } from '../types';
import { getCarColor } from '../utils/car-color';
import {
  Layers,
  Globe,
  Map as MapIcon,
  Compass,
  Maximize2,
  WifiOff,
  X,
} from 'lucide-vue-next';

type LayerType = 'vector' | 'satellite' | 'streets' | 'osm';

const FIXED_TUNISIA_CENTER: [number, number] = [34.5, 9.8];
const FIXED_TUNISIA_ZOOM = 7;
const SELECTED_CAR_ZOOM = 16;
const CLUSTER_RADIUS_PX = 14;
const CLUSTER_MAX_ZOOM = 15;

const mapContainer = ref<HTMLElement | null>(null);
let map: L.Map | null = null;
const markers = new Map<string, L.Marker>();
let clusterMarkers: L.Marker[] = [];
let isFlying = false;
let hasInitialFit = false;
let resizeObserver: ResizeObserver | null = null;

interface MarkerAnimation {
  startLat: number;
  startLng: number;
  targetLat: number;
  targetLng: number;
  startTime: number;
  durationMs: number;
}
const activeAnimations = new Map<string, MarkerAnimation>();
let animationFrameId: number | null = null;
const MARKER_INTERPOLATION_MS = 1200;

const osmUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const googleSatelliteWithLabelsUrl =
  import.meta.env.VITE_MAP_GOOGLE_SATELLITE_URL ||
  'https://mt{s}.google.com/vt/lyrs=y&hl=fr&x={x}&y={y}&z={z}';
const googleStreetsUrl =
  import.meta.env.VITE_MAP_GOOGLE_STREETS_URL ||
  'https://mt{s}.google.com/vt/lyrs=m&hl=fr&x={x}&y={y}&z={z}';
const esriSatelliteUrl =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const cartoVoyagerUrl =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

const layerOptions = [
  { key: 'satellite' as const, label: 'Satellite', icon: Globe, title: 'Vue Satellite avec noms et lieux' },
  { key: 'streets' as const, label: 'Plan', icon: Layers, title: 'Plan routier' },
  { key: 'vector' as const, label: 'Carte', icon: Compass, title: 'Carte principale (Sombre / Clair)' },
  { key: 'osm' as const, label: 'OSM', icon: MapIcon, title: 'OpenStreetMap Standard' },
];

const activeLayer = ref<LayerType>('satellite');
const isDarkTheme = ref(document.documentElement.classList.contains('dark'));
let currentTileLayer: L.TileLayer | null = null;

const carsStore = useCarsStore();
const socketStore = useSocketStore();

const MAX_GAUGE_SPEED = 180;
const selectedSpeed = computed(() =>
  carsStore.selectedCar?.position ? Math.max(0, Math.round(carsStore.selectedCar.position.speed)) : 0,
);
const speedRatio = computed(() => Math.min(1, selectedSpeed.value / MAX_GAUGE_SPEED));
const speedArcOffset = computed(() => 150.8 * (1 - speedRatio.value));
const speedNeedleDeg = computed(() => -90 + speedRatio.value * 180);
const speedGaugeColor = computed(() => {
  if (selectedSpeed.value > 110) return '#F43F5E';
  if (selectedSpeed.value > 2) return '#10B981';
  return '#F59E0B';
});

function onThemeChange(e: Event) {
  const custom = e as CustomEvent<{ isDark: boolean }>;
  isDarkTheme.value = custom.detail?.isDark ?? document.documentElement.classList.contains('dark');
}

onMounted(() => {
  initMap();
  window.addEventListener('autotrack-theme-change', onThemeChange);

  if (mapContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      map?.invalidateSize();
      syncMarkers();
    });
    resizeObserver.observe(mapContainer.value);
  }
});

onUnmounted(() => {
  window.removeEventListener('autotrack-theme-change', onThemeChange);
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  activeAnimations.clear();
  clearClusters();
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (map) {
    map.remove();
    map = null;
  }
});

function initMap() {
  if (!mapContainer.value) return;

  const saved = localStorage.getItem('autotrack_map_layer_v4');
  if (saved === 'satellite' || saved === 'streets' || saved === 'osm' || saved === 'vector') {
    activeLayer.value = saved;
  } else {
    activeLayer.value = 'satellite';
  }

  map = L.map(mapContainer.value, {
    center: FIXED_TUNISIA_CENTER,
    zoom: FIXED_TUNISIA_ZOOM,
    minZoom: 3,
    maxZoom: 19,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    zoomControl: false,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    touchZoom: true,
    boxZoom: true,
    keyboard: true,
    dragging: true,
  });

  map.on('dragstart', () => {
    if (carsStore.followSelectedCar) {
      carsStore.followSelectedCar = false;
    }
  });

  map.on('zoomend', () => {
    syncMarkers();
  });

  applyActiveTileLayer(activeLayer.value);
  syncMarkers();

  nextTick(() => map?.invalidateSize());
  setTimeout(() => map?.invalidateSize(), 150);
  setTimeout(() => map?.invalidateSize(), 500);
}

function applyActiveTileLayer(layer: LayerType) {
  if (!map) return;

  if (currentTileLayer && map.hasLayer(currentTileLayer)) {
    map.removeLayer(currentTileLayer);
  }

  if (layer === 'satellite') {
    let fellBack = false;
    currentTileLayer = L.tileLayer(googleSatelliteWithLabelsUrl, {
      subdomains: ['0', '1', '2', '3'],
      maxNativeZoom: 20,
      maxZoom: 22,
      attribution: '&copy; Google Maps',
    });
    currentTileLayer.on('tileerror', () => {
      if (!fellBack && map && activeLayer.value === 'satellite') {
        fellBack = true;
        if (currentTileLayer) map.removeLayer(currentTileLayer);
        currentTileLayer = L.tileLayer(esriSatelliteUrl, {
          maxNativeZoom: 18,
          maxZoom: 19,
          attribution: '&copy; Esri',
        }).addTo(map);
      }
    });
  } else if (layer === 'streets') {
    let fellBack = false;
    currentTileLayer = L.tileLayer(googleStreetsUrl, {
      subdomains: ['0', '1', '2', '3'],
      maxNativeZoom: 20,
      maxZoom: 22,
      attribution: '&copy; Google Maps',
    });
    currentTileLayer.on('tileerror', () => {
      if (!fellBack && map && activeLayer.value === 'streets') {
        fellBack = true;
        if (currentTileLayer) map.removeLayer(currentTileLayer);
        currentTileLayer = L.tileLayer(cartoVoyagerUrl, {
          subdomains: 'abcd',
          maxNativeZoom: 19,
          maxZoom: 19,
          attribution: '&copy; CARTO &copy; OpenStreetMap',
        }).addTo(map);
      }
    });
  } else {
    currentTileLayer = L.tileLayer(osmUrl, {
      maxNativeZoom: 19,
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });
  }

  currentTileLayer.addTo(map);
}

function changeLayer(layer: LayerType) {
  activeLayer.value = layer;
  localStorage.setItem('autotrack_map_layer_v4', layer);
  applyActiveTileLayer(layer);
}

function fitAllCarsOverview(animate = true) {
  if (!map) return;

  const validPositions = carsStore.cars
    .filter((c) => c.position && typeof c.position.lat === 'number' && typeof c.position.lng === 'number')
    .map((c) => [c.position!.lat, c.position!.lng] as [number, number]);

  if (validPositions.length === 0) {
    map.flyTo(FIXED_TUNISIA_CENTER, FIXED_TUNISIA_ZOOM, { animate, duration: 0.9 });
    return;
  }

  isFlying = true;
  if (validPositions.length === 1) {
    map.flyTo(validPositions[0], 14, { animate, duration: 0.9 });
  } else {
    map.flyToBounds(L.latLngBounds(validPositions), {
      padding: [28, 28],
      maxZoom: 15,
      animate,
      duration: 1.0,
    });
  }

  map.once('moveend', () => {
    isFlying = false;
    syncMarkers();
  });
  setTimeout(() => {
    isFlying = false;
  }, 1200);
}

function zoomToSelectedCar(targetZoom = SELECTED_CAR_ZOOM) {
  if (!map) return;
  const car = carsStore.selectedCar;
  if (!car?.position) return;

  isFlying = true;
  const currentZoom = map.getZoom();
  const nextZoom = Math.max(currentZoom, targetZoom);

  map.flyTo([car.position.lat, car.position.lng], nextZoom, {
    animate: true,
    duration: 0.7,
    easeLinearity: 0.25,
  });

  map.once('moveend', () => {
    isFlying = false;
    syncMarkers();
  });
  setTimeout(() => {
    isFlying = false;
  }, 900);
}

watch(
  () => carsStore.zoomTrigger,
  () => zoomToSelectedCar(SELECTED_CAR_ZOOM),
);

watch(
  () => carsStore.centerTrigger,
  () => zoomToSelectedCar(map?.getZoom() || SELECTED_CAR_ZOOM),
);

watch(
  () => carsStore.resetViewTrigger,
  () => fitAllCarsOverview(true),
);

function getStatusColor(status: CarStatus): string {
  if (status === 'moving') return '#10B981';
  if (status === 'idle') return '#F59E0B';
  return '#64748B';
}

function createClusterIcon(count: number, majorityStatus: CarStatus) {
  const color = getStatusColor(majorityStatus);
  const html = `
    <div class="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-white border-2 border-white/90 shadow-lg cursor-pointer transition-transform hover:scale-110 tabular-nums" style="background-color: ${color};">
      ${count}
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-cluster-icon',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function createCarIcon(car: CarWithLiveState, isSelected: boolean, isHovered: boolean) {
  const statusColor = getStatusColor(car.status);
  const carColor = getCarColor(car.color);
  const iconStroke = carColor.isLight ? '#0B0D1A' : '#FFFFFF';
  const hasHeading = typeof car.position?.heading === 'number' && Number.isFinite(car.position.heading);
  const heading = hasHeading ? car.position!.heading : 0;

  const size = isSelected ? 48 : 40;
  const innerSize = isSelected ? 40 : 40;
  const svgSize = isSelected ? 19 : 17;

  const ringStyle = isSelected
    ? `background: linear-gradient(135deg, #6366F1 0%, #4F46E5 50%, #7C3AED 100%); padding: 3px; box-shadow: 0 8px 20px -4px rgba(99, 102, 241, 0.75);`
    : isHovered
      ? `box-shadow: 0 0 0 2.5px rgba(99, 102, 241, 0.75), 0 4px 12px rgba(0,0,0,0.45);`
      : `box-shadow: 0 4px 10px rgba(0,0,0,0.45);`;

  const headingArrow = hasHeading
    ? `<div class="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[7px]" style="border-b-color: ${statusColor}; transform-origin: 50% ${size / 2 + 8}px; transform: translateX(-50%) rotate(${heading}deg);"></div>`
    : '';

  const showPlateAlways = isSelected || isHovered;
  const plateOpacityClass = showPlateAlways
    ? 'opacity-100 translate-y-0'
    : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0';

  const html = `
    <div class="group relative flex items-center justify-center cursor-pointer select-none" style="width:${size}px;height:${size}px;">
      ${headingArrow}
      <div class="relative w-full h-full rounded-full flex items-center justify-center transition-transform duration-200" style="${ringStyle}">
        <div class="rounded-full flex items-center justify-center" style="background-color: ${carColor.body}; border: 3px solid ${statusColor}; width:${innerSize}px; height:${innerSize}px;">
          <svg width="${svgSize}" height="${svgSize}" viewBox="0 0 24 24" fill="none" stroke="${iconStroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/>
            <circle cx="7" cy="17" r="2"/>
            <path d="M9 17h6"/>
            <circle cx="17" cy="17" r="2"/>
          </svg>
        </div>
      </div>

      <div class="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0B0D1A]/95 text-[#F1F2F9] border border-white/15 font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap shadow-lg transition-all duration-150 ${plateOpacityClass}">
        ${car.plate}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-car-div-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function clearClusters() {
  for (const cm of clusterMarkers) {
    cm.remove();
  }
  clusterMarkers = [];
}

function scheduleMarkerAnimation(carId: string, marker: L.Marker, targetLat: number, targetLng: number) {
  const current = marker.getLatLng();
  const dLat = targetLat - current.lat;
  const dLng = targetLng - current.lng;

  if (Math.abs(dLat) < 1e-7 && Math.abs(dLng) < 1e-7) return;

  if (Math.abs(dLat) > 0.05 || Math.abs(dLng) > 0.05) {
    activeAnimations.delete(carId);
    marker.setLatLng([targetLat, targetLng]);
    return;
  }

  activeAnimations.set(carId, {
    startLat: current.lat,
    startLng: current.lng,
    targetLat,
    targetLng,
    startTime: performance.now(),
    durationMs: MARKER_INTERPOLATION_MS,
  });

  if (animationFrameId === null) {
    animationFrameId = requestAnimationFrame(stepMarkerAnimations);
  }
}

function stepMarkerAnimations(now: number) {
  if (!map || activeAnimations.size === 0) {
    animationFrameId = null;
    return;
  }

  for (const [carId, anim] of activeAnimations.entries()) {
    const marker = markers.get(carId);
    if (!marker) {
      activeAnimations.delete(carId);
      continue;
    }

    const elapsed = now - anim.startTime;
    const t = Math.min(1, elapsed / anim.durationMs);
    const eased = 1 - Math.pow(1 - t, 3);

    const lat = anim.startLat + (anim.targetLat - anim.startLat) * eased;
    const lng = anim.startLng + (anim.targetLng - anim.startLng) * eased;
    marker.setLatLng([lat, lng]);

    if (carsStore.followSelectedCar && carsStore.selectedCarId === carId && !isFlying) {
      map.panTo([lat, lng], { animate: false });
    }

    if (t >= 1) {
      activeAnimations.delete(carId);
    }
  }

  if (activeAnimations.size > 0) {
    animationFrameId = requestAnimationFrame(stepMarkerAnimations);
  } else {
    animationFrameId = null;
  }
}

function syncMarkers() {
  if (!map) return;

  clearClusters();

  const positionedCars = carsStore.filteredCars.filter(
    (c) => c.position && typeof c.position.lat === 'number' && typeof c.position.lng === 'number',
  );

  const bounds: L.LatLngExpression[] = positionedCars.map((c) => [c.position!.lat, c.position!.lng]);

  if (bounds.length > 0 && !hasInitialFit) {
    if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [28, 28], maxZoom: 15 });
    } else {
      map.setView(bounds[0], 14);
    }
    hasInitialFit = true;
  }

  const shouldCluster = map.getZoom() <= CLUSTER_MAX_ZOOM && positionedCars.length > 1;
  const individualCars: CarWithLiveState[] = [];

  if (shouldCluster) {
    const buckets: Array<{ cars: CarWithLiveState[]; centerPt: L.Point }> = [];

    for (const car of positionedCars) {
      // Keep selected or hovered car unclustered so it's always directly visible
      if (car.id === carsStore.selectedCarId || car.id === carsStore.hoveredCarId) {
        individualCars.push(car);
        continue;
      }

      const pt = map.latLngToLayerPoint([car.position!.lat, car.position!.lng]);
      let matchedBucket: (typeof buckets)[number] | null = null;
      for (const b of buckets) {
        if (pt.distanceTo(b.centerPt) <= CLUSTER_RADIUS_PX) {
          matchedBucket = b;
          break;
        }
      }
      if (matchedBucket) {
        matchedBucket.cars.push(car);
      } else {
        buckets.push({ cars: [car], centerPt: pt });
      }
    }

    for (const bucket of buckets) {
      if (bucket.cars.length === 1) {
        individualCars.push(bucket.cars[0]);
      } else {
        let sumLat = 0;
        let sumLng = 0;
        const statusCounts: Record<CarStatus, number> = { moving: 0, idle: 0, offline: 0 };
        for (const c of bucket.cars) {
          sumLat += c.position!.lat;
          sumLng += c.position!.lng;
          statusCounts[c.status] += 1;
        }
        const majorityStatus: CarStatus =
          statusCounts.moving >= statusCounts.idle && statusCounts.moving >= statusCounts.offline
            ? 'moving'
            : statusCounts.idle >= statusCounts.offline
              ? 'idle'
              : 'offline';

        const clusterLatLng: [number, number] = [
          sumLat / bucket.cars.length,
          sumLng / bucket.cars.length,
        ];
        const clusterMarker = L.marker(clusterLatLng, {
          icon: createClusterIcon(bucket.cars.length, majorityStatus),
          zIndexOffset: 200,
        }).addTo(map);

        const clusterBounds = L.latLngBounds(
          bucket.cars.map((c) => [c.position!.lat, c.position!.lng] as [number, number]),
        );
        clusterMarker.on('click', () => {
          map?.fitBounds(clusterBounds, { padding: [60, 60], maxZoom: 16 });
        });
        clusterMarkers.push(clusterMarker);
      }
    }
  } else {
    individualCars.push(...positionedCars);
  }

  const visibleIndividualIds = new Set<string>();
  for (const car of individualCars) {
    visibleIndividualIds.add(car.id);
    const latLng: [number, number] = [car.position!.lat, car.position!.lng];
    const isSelected = car.id === carsStore.selectedCarId;
    const isHovered = car.id === carsStore.hoveredCarId;
    const heading = car.position!.heading ?? 0;
    const iconStateKey = `${isSelected ? 1 : 0}_${isHovered ? 1 : 0}_${car.status}_${Math.round(heading / 5) * 5}_${car.color}_${car.plate}`;

    let marker: L.Marker;
    if (markers.has(car.id)) {
      marker = markers.get(car.id)!;
      if ((marker as any)._iconStateKey !== iconStateKey) {
        marker.setIcon(createCarIcon(car, isSelected, isHovered));
        (marker as any)._iconStateKey = iconStateKey;
      }
      scheduleMarkerAnimation(car.id, marker, latLng[0], latLng[1]);
    } else {
      const icon = createCarIcon(car, isSelected, isHovered);
      marker = L.marker(latLng, { icon }).addTo(map);
      (marker as any)._iconStateKey = iconStateKey;
      marker.on('click', (e) => {
        if (e && e.originalEvent) {
          e.originalEvent.stopPropagation();
        }
        carsStore.selectCar(car.id, true, true);
      });
      markers.set(car.id, marker);
    }

    marker.setZIndexOffset(isSelected ? 1000 : isHovered ? 500 : 0);
  }

  for (const [id, marker] of markers.entries()) {
    if (!visibleIndividualIds.has(id)) {
      activeAnimations.delete(id);
      marker.remove();
      markers.delete(id);
    }
  }

  if (
    carsStore.followSelectedCar &&
    carsStore.selectedCar?.position &&
    !isFlying &&
    !activeAnimations.has(carsStore.selectedCar.id)
  ) {
    map.panTo([carsStore.selectedCar.position.lat, carsStore.selectedCar.position.lng], {
      animate: true,
      duration: 0.7,
      easeLinearity: 0.25,
    });
  }
}

watch(
  () => [
    carsStore.filteredCars,
    carsStore.selectedCarId,
    carsStore.hoveredCarId,
    carsStore.followSelectedCar,
  ],
  () => syncMarkers(),
);
</script>

<style>
.leaflet-container .leaflet-tile,
.leaflet-container img.leaflet-tile {
  max-width: none !important;
  max-height: none !important;
}
</style>
