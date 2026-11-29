<script setup>
import { tapKana } from '../../composables/useSpeech'

defineProps({
  item: { type: Object, required: true },
  active: { type: Boolean, default: false },
})
</script>

<template>
  <div
    class="flex items-start gap-3 rounded-xl border border-[#fde68a] bg-white p-3 shadow-sm dark:border-slate-600 dark:bg-slate-800"
  >
    <button
      type="button"
      class="jp-font flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-3xl transition-colors"
      :class="
        active
          ? 'bg-[#d97706] text-white'
          : 'bg-[#F9E8CC] text-[#2c3e50] hover:bg-[#fde68a] dark:bg-slate-700 dark:text-slate-100'
      "
      @click="tapKana(item.kana)"
    >
      {{ item.kana }}
    </button>
    <div class="min-w-0 flex-1">
      <div class="flex items-center justify-between gap-2">
        <span class="text-base font-bold text-[#2c3e50] dark:text-slate-100">{{ item.sound }}</span>
        <span
          class="rounded-md bg-[#F9E8CC] px-1.5 py-0.5 text-xs font-bold text-[#d97706] dark:bg-slate-700"
          >{{ item.lang }}</span
        >
      </div>
      <p class="mt-0.5 text-sm text-[#2c3e50]/80 dark:text-slate-300">
        <template v-if="item.visual === '...'">No visual cue yet</template>
        <template v-else>{{ item.visual }}</template>
      </p>
    </div>
  </div>
</template>
