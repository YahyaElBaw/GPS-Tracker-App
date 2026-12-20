<template>
  <div
    v-if="isElectron"
    class="h-[28px] sm:h-[30px] shrink-0 px-3 flex items-center justify-between border-b select-none z-50"
    style="background-color: var(--bg-app); border-color: var(--border-subtle); -webkit-app-region: drag;"
  >
    <!-- Left: App Title & Brand Dot -->
    <div class="flex items-center gap-2">
      <div class="w-4 h-4 rounded-[5px] brand-gradient flex items-center justify-center shadow-xs">
        <Navigation class="w-2.5 h-2.5 text-white" />
      </div>
      <span class="font-display font-semibold text-[11px] tracking-wide" style="color: var(--text-secondary);">
        AutoTrack · Contrôle de Flotte
      </span>
    </div>

    <!-- Right: Custom Window Controls -->
    <div class="flex items-center gap-1" style="-webkit-app-region: no-drag;">
      <button
        type="button"
        @click="minimize"
        class="w-7 h-6 rounded-[6px] flex items-center justify-center transition hover:bg-white/10"
        style="color: var(--text-secondary);"
        title="Réduire"
        aria-label="Réduire la fenêtre"
      >
        <Minus class="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        @click="maximizeToggle"
        class="w-7 h-6 rounded-[6px] flex items-center justify-center transition hover:bg-white/10"
        style="color: var(--text-secondary);"
        :title="isMaximized ? 'Restaurer' : 'Agrandir'"
        aria-label="Agrandir ou restaurer la fenêtre"
      >
        <Copy v-if="isMaximized" class="w-3 h-3" />
        <Square v-else class="w-3 h-3" />
      </button>

      <button
        type="button"
        @click="closeWindow"
        class="w-7 h-6 rounded-[6px] flex items-center justify-center transition hover:bg-[#F43F5E] hover:text-white"
        style="color: var(--text-secondary);"
        title="Fermer"
        aria-label="Fermer la fenêtre"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { Navigation, Minus, Square, Copy, X } from 'lucide-vue-next';

interface ElectronWindowBridge {
  minimize: () => void;
  maximizeToggle: () => void;
  close: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizedChange: (cb: (val: boolean) => void) => () => void;
}

const bridge = (window as any).electronWindow as ElectronWindowBridge | undefined;
const isElectron = Boolean(bridge);
const isMaximized = ref(false);
let cleanup: (() => void) | null = null;

onMounted(async () => {
  if (!bridge) return;
  isMaximized.value = await bridge.isMaximized().catch(() => false);
  cleanup = bridge.onMaximizedChange((val) => {
    isMaximized.value = val;
  });
});

onUnmounted(() => {
  if (cleanup) cleanup();
});

function minimize() {
  bridge?.minimize();
}

function maximizeToggle() {
  bridge?.maximizeToggle();
}

function closeWindow() {
  bridge?.close();
}
</script>
