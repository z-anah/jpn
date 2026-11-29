<template>
  <!-- Full-screen wrapper to center the card -->
  <div class="flex items-center justify-center min-h-screen bg-[#FFC666] p-4 relative">
    <!-- Card Container -->
    <div
      v-if="words.length > 0"
      class="bg-[#F9E8CC] p-6 w-full max-w-[400px] text-[#2c3e50] rounded-2xl shadow-lg"
    >
      <!-- Top Header with Back Button & Counter -->
      <div class="flex justify-between items-center mb-4">
        <router-link
          to="/lessons"
          class="px-4 py-2 bg-white text-[#2c3e50] rounded-lg font-bold disabled:opacity-40"
        >
          Esc
        </router-link>

        <span class="text-xl font-bold tracking-[1px] truncate max-w-[160px]">{{
          lessonTitle
        }}</span>
        <span class="text-xl font-bold tracking-[1px]"
          >{{ currentIndex + 1 }}/{{ words.length }}</span
        >
      </div>

      <div
        class="bg-white border-2 border-[#e0c9a6] rounded-xl p-4 relative overflow-hidden flex items-center justify-center w-full aspect-square"
      >
        <img
          v-if="currentWord.image"
          :src="getImageUrl(currentWord.image)"
          :alt="currentWord.translation"
          class="relative z-10 w-full h-full object-contain"
        />
        <span
          v-else
          @click="speakJapanese"
          class="text-7xl font-bold cursor-pointer hover:text-pink-500 transition-colors"
        >
          {{ currentWord.japanese }}
        </span>
      </div>

      <!-- Description Box -->
      <div class="text-center mt-8 gap-3 flex flex-col">
        <!-- Japanese (Click to play audio) -->
        <p
          @click="speakJapanese"
          class="text-3xl font-bold cursor-pointer hover:text-pink-500 transition-colors"
          title="Click to listen"
        >
          {{ currentWord.japanese }}
        </p>

        <!-- Romaji -->
        <p class="text-base font-bold text-slate-500">
          {{ currentWord.romaji }}
        </p>

        <!-- Translation -->
        <p class="text-xl font-bold">
          {{ currentWord.translation }}
        </p>
      </div>

      <!-- Navigation Controls -->
      <div class="flex justify-between mt-8">
        <button
          @click="prevCard"
          :disabled="currentIndex === 0"
          class="px-4 py-2 bg-[#2c3e50] text-white rounded-lg font-bold disabled:opacity-40"
        >
          Pre
        </button>
        <button
          @click="nextCard"
          :disabled="currentIndex === words.length - 1"
          class="px-4 py-2 bg-[#2c3e50] text-white rounded-lg font-bold disabled:opacity-40"
        >
          Nex
        </button>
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
            <span>Next card</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >→ / D</kbd
            >
          </li>
          <li class="flex justify-between items-center">
            <span>Previous card</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >← / A</kbd
            >
          </li>
          <li class="flex justify-between items-center">
            <span>Listen audio</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >Space</kbd
            >
          </li>
          <li class="flex justify-between items-center">
            <span>Back to menu</span>
            <kbd class="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded font-mono text-xs"
              >Esc</kbd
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
const imageModules = import.meta.glob('../assets/**/*', { eager: true })

export default {
  data() {
    return {
      lessonTitle: '',
      currentIndex: 0,
      words: [],
      showShortcuts: true, // Starts open; click "—" or press "?" to minimize
    }
  },
  created() {
    const { category, id } = this.$route.params
    const allLessons = getAllLessons()
    const categoryLessons = allLessons[category] || []
    const currentLesson = categoryLessons.find((l) => l.id === id)

    if (currentLesson) {
      this.lessonTitle = currentLesson.title
      this.words = currentLesson.words
    }
  },
  mounted() {
    window.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown)
  },
  computed: {
    currentWord() {
      return this.words[this.currentIndex] || {}
    },
  },
  methods: {
    handleKeydown(e) {
      // Ignore shortcuts if typing inside an input/textarea
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return

      switch (e.key) {
        case 'ArrowRight':
        case 'd':
        case 'D':
          this.nextCard()
          break
        case 'ArrowLeft':
        case 'a':
        case 'A':
          this.prevCard()
          break
        case ' ':
        case 's':
        case 'S':
          e.preventDefault() // Prevents page scrolling on Spacebar
          this.speakJapanese()
          break
        case 'Escape':
          this.$router.push('/lessons')
          break
        case '?':
        case 'h':
        case 'H':
          this.showShortcuts = !this.showShortcuts
          break
      }
    },
    getImageUrl(imagePath) {
      if (!imagePath) return ''
      // Matches the path against pre-loaded assets
      const fullKey = `../assets/${imagePath}`
      if (imageModules[fullKey]) {
        return imageModules[fullKey].default
      }
      return ''
    },
    speakJapanese() {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(this.currentWord.japanese)
      utterance.lang = 'ja-JP'
      utterance.rate = 0.9
      window.speechSynthesis.speak(utterance)
    },
    nextCard() {
      if (this.currentIndex < this.words.length - 1) {
        this.currentIndex++
      }
    },
    prevCard() {
      if (this.currentIndex > 0) {
        this.currentIndex--
      }
    },
  },
}
</script>
