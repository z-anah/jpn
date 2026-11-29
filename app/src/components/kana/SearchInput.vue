<script setup>
defineProps({
  placeholder: { type: String, default: 'Search...' },
})

const model = defineModel({ type: String, default: '' })
</script>

<template>
  <input
    v-model="model"
    type="search"
    :placeholder="placeholder"
    class="w-full rounded-lg border border-[#fde68a] bg-white px-3 py-1.5 text-sm text-[#2c3e50] outline-none focus:border-[#d97706] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
  />
</template>
