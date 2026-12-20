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
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { useCarsStore } from '../stores/cars';
import { useSocketStore } from '../stores/socket';
import HeaderBar from '../components/HeaderBar.vue';
import VehicleListPanel from '../components/VehicleListPanel.vue';
import LeafletMap from '../components/LeafletMap.vue';
import CarSidePanel from '../components/CarSidePanel.vue';

const carsStore = useCarsStore();
const socketStore = useSocketStore();

let fallbackTimer: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await carsStore.fetchCars();
  socketStore.connect();
  fallbackTimer = setInterval(() => {
    if (socketStore.status !== 'connected') {
      void carsStore.fetchCars();
    }
  }, 15000);
});

onUnmounted(() => {
  if (fallbackTimer) clearInterval(fallbackTimer);
  socketStore.disconnect();
});
</script>
