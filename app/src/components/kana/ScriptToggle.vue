<script setup>
const model = defineModel({ type: String, default: 'hiragana' })

const options = [
  { id: 'hiragana', label: 'Hiragana' },
  { id: 'katakana', label: 'Katakana' },
]
</script>

<template>
  <div
    class="inline-flex rounded-lg border border-[#fde68a] bg-white p-0.5 dark:border-slate-600 dark:bg-slate-800"
  >
    <button
      v-for="opt in options"
      :key="opt.id"
      type="button"
      class="rounded-md px-3 py-1.5 text-sm font-bold transition-colors"
      :class="model === opt.id ? 'bg-[#d97706] text-white' : 'text-[#2c3e50] dark:text-slate-200'"
      @click="model = opt.id"
    >
      {{ opt.label }}
    </button>
  </div>
</template>
