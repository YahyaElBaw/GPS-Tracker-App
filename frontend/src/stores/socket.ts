import { defineStore } from 'pinia';
import { ref } from 'vue';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from './auth';
import { useCarsStore } from './cars';
import { applyServerPreferences, UserPreferences } from '../utils/user-prefs';
import { CarPosition, CarStatus } from '../types';

export const useSocketStore = defineStore('socket', () => {
  const socket = ref<Socket | null>(null);
  const status = ref<'connected' | 'connecting' | 'disconnected'>('disconnected');
  const lastUpdateReceived = ref<Date | null>(null);

  function connect() {
    const authStore = useAuthStore();
    const carsStore = useCarsStore();

    if (!authStore.token) {
      return;
    }

    if (socket.value) {
      socket.value.disconnect();
    }

    status.value = 'connecting';
    const socketUrl = import.meta.env.VITE_WS_URL || 'https://gps-tracker-app-9nms.onrender.com';

    socket.value = io(`${socketUrl}/live`, {
      auth: {
        token: authStore.token,
      },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
      transports: ['polling', 'websocket'],
    });

    socket.value.on('connect', () => {
      status.value = 'connected';
      console.log('⚡ Socket.IO Live namespace connected');
    });

    socket.value.on('disconnect', () => {
      status.value = 'disconnected';
      console.log('⚡ Socket.IO disconnected');
    });

    socket.value.on('connect_error', (err) => {
      status.value = 'disconnected';
      console.warn('⚡ Socket connection error:', err.message);
    });

    // Initial snapshot of authorized cars' positions (do not trigger alerts on initial load)
    socket.value.on('snapshot', (snapshotList: Array<{ carId: string; position: CarPosition | null; status: CarStatus }>) => {
      lastUpdateReceived.value = new Date();
      for (const item of snapshotList) {
        if (item.position) {
          carsStore.updateCarPosition(item.carId, item.position, item.status, false);
        }
      }
    });

    // Live position telemetry update
    socket.value.on('position:update', (payload: { carId: string; position: CarPosition; status: CarStatus }) => {
      lastUpdateReceived.value = new Date();
      carsStore.updateCarPosition(payload.carId, payload.position, payload.status);
    });

    // Offline event when vehicle passes offline threshold
    socket.value.on('car:offline', (payload: { carId: string; status: 'offline' }) => {
      carsStore.markCarOffline(payload.carId);
    });

    // Live cross-device notification dismissal
    socket.value.on('alert:dismissed', (payload: { carId?: string; alertId?: string }) => {
      carsStore.dismissOnlineAlertFromSync(payload);
    });

    // Live cross-device user preferences sync (theme, lang, carAlerts)
    socket.value.on('preferences:updated', (prefs: UserPreferences) => {
      applyServerPreferences(prefs);
    });
  }

  function emitAlertDismiss(carId: string, alertId?: string) {
    socket.value?.emit('alert:dismiss', { carId, alertId });
  }

  function disconnect() {
    if (socket.value) {
      socket.value.disconnect();
      socket.value = null;
    }
    status.value = 'disconnected';
  }

  return {
    socket,
    status,
    lastUpdateReceived,
    connect,
    disconnect,
    emitAlertDismiss,
  };
});
