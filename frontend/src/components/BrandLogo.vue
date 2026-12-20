<template>
  <div
    class="flex items-center justify-center shrink-0 overflow-hidden border"
    :class="roundedClass"
    :style="{
      backgroundColor: bgColor || 'rgba(255, 255, 255, 0.95)',
      borderColor: borderColor || 'rgba(255, 255, 255, 0.18)',
    }"
  >
    <img
      v-if="resolvedUrl && !imgError"
      :src="resolvedUrl"
      :alt="brand || 'Brand'"
      class="w-full h-full object-contain p-1.5"
      loading="lazy"
      @error="imgError = true"
    />
    <span
      v-else
      class="font-display font-bold text-xs select-none"
      :style="{ color: textHex ? `#${textHex}` : '#0f172a' }"
    >
      {{ fallbackLetter }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { getCarBrandLogoUrl } from '../utils/car-brands';

const props = withDefaults(
  defineProps<{
    brand?: string;
    roundedClass?: string;
    borderColor?: string;
    bgColor?: string;
    textHex?: string;
  }>(),
  {
    brand: '',
    roundedClass: 'rounded-[10px]',
    borderColor: '',
    bgColor: '',
    textHex: '',
  },
);

const imgError = ref(false);
const resolvedUrl = computed(() =>
  getCarBrandLogoUrl(props.brand, props.textHex || undefined),
);
const fallbackLetter = computed(() => (props.brand || 'V').trim().slice(0, 1).toUpperCase() || 'V');

watch(
  () => [props.brand, props.textHex],
  () => {
    imgError.value = false;
  },
);
</script>
