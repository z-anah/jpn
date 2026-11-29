<script setup>
defineProps({
  cell: { type: Object, default: null },
  showRomaji: { type: Boolean, default: true },
  active: { type: Boolean, default: false },
})

const emit = defineEmits(['tap'])
</script>

<template>
  <div v-if="!cell" />
  <button
    v-else
    type="button"
    class="flex min-h-0 flex-col items-center justify-center rounded-lg border p-1 transition-colors"
    :class="
      active
        ? 'border-[#d97706] bg-[#d97706] text-white'
        : 'border-[#fde68a] bg-white text-[#2c3e50] hover:bg-[#fff7e6] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
    "
    @click="emit('tap', cell.kana)"
  >
    <span class="jp-font text-xl leading-none sm:text-2xl">{{ cell.kana }}</span>
    <span v-if="showRomaji" class="mt-0.5 text-[10px] opacity-70 sm:text-xs">{{
      cell.romaji
    }}</span>
  </button>
</template>
