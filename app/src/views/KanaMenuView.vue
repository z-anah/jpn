<script setup>
const links = [
  { to: '/chart', label: 'Chart', desc: 'Hiragana & katakana grid' },
  { to: '/practice', label: 'Practice', desc: 'Write with the guide or guess' },
  { to: '/mnemonics', label: 'Mnemonics', desc: 'Sounds and visual cues' },
  { to: '/order', label: 'Order', desc: 'Gojūon row order' },
  { to: '/lessons', label: 'Lessons', desc: 'Lesson list' },
]
</script>

<template>
  <div
    class="flex h-full flex-col items-center justify-center gap-4 bg-[#FFC666] p-4 dark:bg-slate-900"
  >
    <h1 class="text-3xl font-bold text-[#2c3e50] dark:text-slate-100">Kana Studio</h1>
    <nav class="flex w-full max-w-xs flex-col gap-3">
      <router-link
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="flex flex-col rounded-2xl bg-[#F9E8CC] p-4 shadow-lg transition-transform hover:-translate-y-0.5 dark:bg-slate-800"
      >
        <span class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">{{ link.label }}</span>
        <span class="text-sm text-[#2c3e50]/70 dark:text-slate-300">{{ link.desc }}</span>
      </router-link>
    </nav>
  </div>
</template>
