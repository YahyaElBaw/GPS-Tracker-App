import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiClient } from '../api/client';
import { CarWithLiveState, CarPosition, CarStatus } from '../types';
import { getCarAlertConfig, startAlertAlarm, stopAlertAlarm } from '../utils/alert-sounds';
import { useSocketStore } from './socket';

export interface OnlineAlertItem {
  id: string;
  carId: string;
  plate: string;
  brand: string;
  model: string;
  time: string;
}

export const useCarsStore = defineStore('cars', () => {
  const cars = ref<CarWithLiveState[]>([]);
  const selectedCarId = ref<string | null>(null);
  const hoveredCarId = ref<string | null>(null);
  const drawerOpen = ref<boolean>(false);
  const followSelectedCar = ref<boolean>(false);
  const zoomTrigger = ref<number>(0);
  const centerTrigger = ref<number>(0);
  const resetViewTrigger = ref<number>(0);
  const searchQuery = ref<string>('');
  const statusFilter = ref<'all' | 'moving' | 'idle' | 'offline'>('all');
  const loading = ref<boolean>(false);
  const error = ref<string | null>(null);
  const onlineAlerts = ref<OnlineAlertItem[]>([]);
  const lastAlertAtByCar = new Map<string, number>();
  const alertDismissTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const selectedCar = computed(() => {
    return cars.value.find((c) => c.id === selectedCarId.value) || null;
  });

  const filteredCars = computed(() => {
    const q = searchQuery.value.toLowerCase().trim();
    return cars.value.filter((car) => {
      // Filter by status
      if (statusFilter.value !== 'all' && car.status !== statusFilter.value) {
        return false;
      }
      // Filter by search query (plate, brand, model)
      if (q) {
        const matchPlate = car.plate.toLowerCase().includes(q);
        const matchBrand = car.brand.toLowerCase().includes(q);
        const matchModel = car.model.toLowerCase().includes(q);
        return matchPlate || matchBrand || matchModel;
      }
      return true;
    });
  });

  const metrics = computed(() => {
    let moving = 0;
    let idle = 0;
    let offline = 0;
    for (const car of cars.value) {
      if (car.status === 'moving') moving++;
      else if (car.status === 'idle') idle++;
      else offline++;
    }
    return {
      total: cars.value.length,
      moving,
      idle,
      offline,
    };
  });

  function triggerOnlineAlertIfNeeded(
    car: CarWithLiveState,
    prevStatus: CarStatus | undefined,
    status: CarStatus,
  ) {
    const carId = car.id;
    const becameOnline = prevStatus === 'offline' && status !== 'offline';
    const startedMoving = prevStatus !== 'moving' && status === 'moving';
    const movingFirstAlert = status === 'moving' && !lastAlertAtByCar.has(carId);
    if (!(becameOnline || startedMoving || movingFirstAlert)) return;

    const nowMs = Date.now();
    const lastAlert = lastAlertAtByCar.get(carId) || 0;
    if (nowMs - lastAlert < 60_000) return;

    const alertCfg = getCarAlertConfig(carId);
    if (!alertCfg.enabled) return;

    lastAlertAtByCar.set(carId, nowMs);
    startAlertAlarm(alertCfg.sound, 10000, {
      brand: car.brand,
      model: car.model,
      color: car.color,
      plate: car.plate,
    });
    const alertId = `${carId}-${Date.now()}`;
    const prevTimer = alertDismissTimers.get(carId);
    if (prevTimer) clearTimeout(prevTimer);
    alertDismissTimers.set(
      carId,
      setTimeout(() => {
        alertDismissTimers.delete(carId);
        onlineAlerts.value = onlineAlerts.value.filter((a) => a.id !== alertId);
      }, 10_000),
    );
    onlineAlerts.value = [
      {
        id: alertId,
        carId,
        plate: car.plate,
        brand: car.brand,
        model: car.model,
        time: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      },
      ...onlineAlerts.value.filter((a) => a.carId !== carId),
    ];
  }

  async function fetchCars() {
    loading.value = true;
    error.value = null;
    try {
      const prevStatusById = new Map(cars.value.map((c) => [c.id, c.status]));
      const hadCars = cars.value.length > 0;
      const response = await apiClient.get<CarWithLiveState[]>('/cars');
      cars.value = response.data;
      if (hadCars) {
        for (const car of response.data) {
          triggerOnlineAlertIfNeeded(car, prevStatusById.get(car.id), car.status);
        }
      }
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to fetch vehicles from fleet';
    } finally {
      loading.value = false;
    }
  }

  function updateCarPosition(
    carId: string,
    position: CarPosition,
    status: CarStatus,
    triggerAlert = true,
  ) {
    const index = cars.value.findIndex((c) => c.id === carId);
    if (index !== -1) {
      const prevStatus = cars.value[index].status;
      cars.value[index] = {
        ...cars.value[index],
        position,
        status,
      };
      if (triggerAlert) {
        triggerOnlineAlertIfNeeded(cars.value[index], prevStatus, status);
      }
    }
  }

  function markCarOffline(carId: string) {
    const index = cars.value.findIndex((c) => c.id === carId);
    if (index !== -1) {
      cars.value[index] = {
        ...cars.value[index],
        status: 'offline',
      };
    }
  }

  function selectCar(id: string, autoFollow = true, triggerZoom = true) {
    if (!id) {
      closeFollow();
      return;
    }
    selectedCarId.value = id;
    drawerOpen.value = true;
    if (autoFollow) {
      followSelectedCar.value = true;
    }
    if (triggerZoom) {
      zoomTrigger.value = Date.now();
    }
  }

  function minimizeDrawer() {
    drawerOpen.value = false;
  }

  function openDrawer() {
    if (selectedCarId.value) {
      drawerOpen.value = true;
    }
  }

  function focusCar(id: string) {
    selectCar(id, true, true);
  }

  function centerOnCar(id: string) {
    selectedCarId.value = id;
    centerTrigger.value = Date.now();
  }

  function setHoveredCar(id: string | null) {
    hoveredCarId.value = id;
  }

  function closeFollow() {
    drawerOpen.value = false;
    followSelectedCar.value = false;
    selectedCarId.value = null;
    resetViewTrigger.value = Date.now();
  }

  function resetToAllView() {
    closeFollow();
  }

  function toggleFollow(forceState?: boolean) {
    const nextState = typeof forceState === 'boolean' ? forceState : !followSelectedCar.value;
    followSelectedCar.value = nextState;
    if (nextState && selectedCarId.value) {
      zoomTrigger.value = Date.now();
    }
  }

  function setStatusFilter(status: 'all' | 'moving' | 'idle' | 'offline') {
    statusFilter.value = status;
  }

  function dismissOnlineAlert(alertId: string) {
    const target = onlineAlerts.value.find((a) => a.id === alertId);
    if (target) {
      const t = alertDismissTimers.get(target.carId);
      if (t) {
        clearTimeout(t);
        alertDismissTimers.delete(target.carId);
      }
      useSocketStore().emitAlertDismiss(target.carId, alertId);
    }
    onlineAlerts.value = onlineAlerts.value.filter((a) => a.id !== alertId);
    stopAlertAlarm();
  }

  function dismissOnlineAlertFromSync(payload: { carId?: string; alertId?: string }) {
    if (!payload) return;
    if (payload.carId) {
      const t = alertDismissTimers.get(payload.carId);
      if (t) {
        clearTimeout(t);
        alertDismissTimers.delete(payload.carId);
      }
    }
    onlineAlerts.value = onlineAlerts.value.filter((a) => {
      if (payload.alertId && a.id === payload.alertId) return false;
      if (payload.carId && a.carId === payload.carId) return false;
      return true;
    });
    stopAlertAlarm();
  }

  return {
    cars,
    selectedCarId,
    hoveredCarId,
    drawerOpen,
    followSelectedCar,
    zoomTrigger,
    centerTrigger,
    resetViewTrigger,
    searchQuery,
    statusFilter,
    loading,
    error,
    onlineAlerts,
    selectedCar,
    filteredCars,
    metrics,
    fetchCars,
    updateCarPosition,
    markCarOffline,
    selectCar,
    minimizeDrawer,
    openDrawer,
    focusCar,
    centerOnCar,
    setHoveredCar,
    closeFollow,
    resetToAllView,
    toggleFollow,
    setStatusFilter,
    dismissOnlineAlert,
    dismissOnlineAlertFromSync,
  };
});
