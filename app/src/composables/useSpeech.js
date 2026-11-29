import { ref } from 'vue'

export const speakingKana = ref(null)
let highlightTimer = null

export function speakChar(char) {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(char)
  utter.lang = 'ja-JP'
  utter.rate = 0.85
  const voices = window.speechSynthesis.getVoices()
  const jaVoice = voices.find((v) => v.lang && v.lang.toLowerCase().includes('ja'))
  if (jaVoice) utter.voice = jaVoice
  window.speechSynthesis.speak(utter)
}

export function tapKana(kana) {
  if (!kana) return
  if (highlightTimer) clearTimeout(highlightTimer)
  speakingKana.value = kana
  speakChar(kana)
  highlightTimer = setTimeout(() => {
    speakingKana.value = null
  }, 420)
}

export function cancelSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
  if (highlightTimer) clearTimeout(highlightTimer)
  highlightTimer = null
  speakingKana.value = null
}

export function primeVoices() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices()
  }
}

export function useSpeech() {
  return { speakingKana, speakChar, tapKana, cancelSpeech }
}
