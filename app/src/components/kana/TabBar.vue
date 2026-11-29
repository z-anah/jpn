<script setup>
defineProps({
  tabs: { type: Array, required: true },
})

const model = defineModel({ type: String, default: 'seion' })
</script>

<template>
  <div class="flex gap-1.5">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="rounded-lg border px-3 py-1.5 text-sm font-bold transition-colors"
      :class="
        model === tab.id
          ? 'border-[#d97706] bg-[#d97706] text-white'
          : 'border-[#fde68a] bg-white text-[#2c3e50] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
      "
      @click="model = tab.id"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
