<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border transition-colors duration-200',
      badgeClass,
    ]"
  >
    <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: dotColor }" />
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CarStatus } from '../types';

const props = defineProps<{
  status: CarStatus;
}>();

const label = computed(() => {
  switch (props.status) {
    case 'moving':
      return 'En route';
    case 'idle':
      return "À l'arrêt";
    case 'offline':
    default:
      return 'Hors ligne';
  }
});

const dotColor = computed(() => {
  switch (props.status) {
    case 'moving':
      return '#10B981';
    case 'idle':
      return '#F59E0B';
    case 'offline':
    default:
      return '#64748B';
  }
});

const badgeClass = computed(() => {
  switch (props.status) {
    case 'moving':
      return 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30';
    case 'idle':
      return 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30';
    case 'offline':
    default:
      return 'bg-[#64748B]/15 text-[#9AA0C3] border-[#64748B]/25';
  }
});
</script>
