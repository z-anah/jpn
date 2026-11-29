<template>
  <div class="p-6 max-w-[400px] mx-auto text-[#2c3e50] relative min-h-screen pb-20">
    <h1 class="text-3xl font-bold text-center mb-6">Japanese Daily</h1>

    <!-- Loop through each Category folder -->
    <div v-for="(lessons, categoryName) in categories" :key="categoryName" class="mb-6">
      <h2
        class="text-xl font-bold uppercase tracking-wider text-[#d97706] mb-3 border-b-2 border-[#fde68a] pb-1"
      >
        {{ categoryName }}
      </h2>

      <!-- List of daily lesson files inside this category -->
      <div class="flex flex-col gap-2">
        <router-link
          v-for="lesson in lessons"
          :key="lesson.id"
          :to="`/lesson/${categoryName}/${lesson.id}`"
          :class="[
            'p-4 rounded-xl font-bold flex justify-between items-center transition-all shadow-sm',
            isFocused(categoryName, lesson.id)
              ? 'ring-1 ring-[#2c3e50] bg-[#F9E8CC] scale-[1.008]'
              : 'bg-[#F9E8CC] hover:bg-[#fde68a]',
          ]"
        >
          <span>{{ lesson.title }}</span>
          <span class="text-sm bg-white px-2 py-1 rounded-lg text-slate-600">
            {{ lesson.words.length }} words
          </span>
        </router-link>
      </div>
    </div>

    <!-- Floating Keyboard Shortcut Sheet (Bottom-Right) -->
    <div class="fixed bottom-4 right-4 z-50 text-[#2c3e50]">
      <!-- Maximized Panel -->
      <div
        v-if="showShortcuts"
        class="bg-white/95 backdrop-blur-sm border-2 border-[#2c3e50] rounded-xl shadow-xl p-4 w-64"
      >
        <ul class="space-y-2 text-sm">
          <li class="flex justify-between items-center">
            <span>Select lesson</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >↑ / ↓</kbd
            >
          </li>
          <li class="flex justify-between items-center">
            <span>Open lesson</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >→</kbd
            >
          </li>
          <li class="flex justify-between items-center">
            <span>Toggle guide</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >?</kbd
            >
          </li>
        </ul>
      </div>

      <!-- Minimized Floating Button -->
      <button
        v-else
        @click="showShortcuts = true"
        class="bg-[#2c3e50] hover:bg-slate-700 text-white font-bold px-3.5 py-2.5 rounded-full shadow-lg flex items-center gap-2 transition-transform hover:scale-105"
        title="Show keyboard shortcuts"
      >
        <span class="text-sm">?</span>
      </button>
    </div>
  </div>
</template>

<script>
import { getAllLessons } from '../utils/lessonLoader.js'

export default {
  data() {
    return {
      categories: {},
      focusedIndex: 0,
      showShortcuts: true,
    }
  },
  created() {
    this.categories = getAllLessons()
  },
  mounted() {
    window.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown)
  },
  computed: {
    // Flatten all lessons into a single ordered list for tracking keyboard focus
    flattenLessons() {
      let list = []
      for (const categoryName in this.categories) {
        for (const lesson of this.categories[categoryName]) {
          list.push({
            id: lesson.id,
            category: categoryName,
          })
        }
      }
      return list
    },
  },
  methods: {
    isFocused(categoryName, lessonId) {
      const current = this.flattenLessons[this.focusedIndex]
      return current && current.category === categoryName && current.id === lessonId
    },
    handleKeydown(e) {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return

      const totalLessons = this.flattenLessons.length
      if (totalLessons === 0) return

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          this.focusedIndex = (this.focusedIndex + 1) % totalLessons
          break
        case 'ArrowUp':
          e.preventDefault()
          this.focusedIndex = (this.focusedIndex - 1 + totalLessons) % totalLessons
          break
        case 'ArrowRight':
        case ' ':
          e.preventDefault()
          const targetLesson = this.flattenLessons[this.focusedIndex]
          if (targetLesson) {
            this.$router.push(`/lesson/${targetLesson.category}/${targetLesson.id}`)
          }
          break
        case '?':
          this.showShortcuts = !this.showShortcuts
          break
      }
    },
  },
}
</script>
