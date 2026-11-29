import { ref } from 'vue'

const isDark = ref(false)
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
let initialized = false

function applyTheme() {
  isDark.value = darkQuery.matches
  document.documentElement.classList.toggle('dark', darkQuery.matches)
}

export function useTheme() {
  if (!initialized) {
    initialized = true
    applyTheme()
    darkQuery.addEventListener('change', applyTheme)
  }
  return { isDark }
}
