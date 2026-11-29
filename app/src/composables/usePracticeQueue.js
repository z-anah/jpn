import { computed, ref } from 'vue'
import { hiraganaList, katakanaList, kanaChartDatasets, romajiMap } from '../data/kanaChart'

export const practiceMode = ref('practice')
export const practiceScript = ref('hiragana')
export const selectedChar = ref('あ')
export const guessOrder = ref('order')
export const targetReps = ref(4)
export const currentRep = ref(1)
export const showGuide = ref(true)
export const guessQueue = ref([])
export const guessIndex = ref(0)
export const guessRevealed = ref(false)

const MAX_REPS = 20

export function resolveGuideUrl(char) {
  const romaji = romajiMap[char] || 'a'
  const folder = katakanaList.includes(char) ? 'kana' : 'hira'
  return `https://www3.nhk.or.jp/nhkworld/lesson/assets/images/letters/detail/${folder}/${romaji}.png`
}

export function usePracticeQueue() {
  const currentChars = computed(() =>
    practiceScript.value === 'hiragana' ? hiraganaList : katakanaList,
  )
  const practiceMatrixItems = computed(() => kanaChartDatasets[practiceScript.value].seion)
  const currentGuessChar = computed(() => guessQueue.value[guessIndex.value] || 'あ')
  const activeChar = computed(() =>
    practiceMode.value === 'practice' ? selectedChar.value : currentGuessChar.value,
  )
  const guideUrl = computed(() => resolveGuideUrl(activeChar.value))

  const incrementReps = () => {
    if (targetReps.value < MAX_REPS) targetReps.value++
  }

  const decrementReps = () => {
    if (targetReps.value > 1) targetReps.value--
  }

  const startPractice = (char) => {
    selectedChar.value = char
    currentRep.value = 1
    showGuide.value = true
  }

  const nextRep = () => {
    if (currentRep.value < targetReps.value) {
      currentRep.value++
      showGuide.value = false
      return true
    }
    return false
  }

  const startGuess = () => {
    const list = [...currentChars.value]
    if (guessOrder.value === 'shuffle') {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[list[i], list[j]] = [list[j], list[i]]
      }
    }
    guessQueue.value = list
    guessIndex.value = 0
    guessRevealed.value = false
    showGuide.value = false
    return list[0]
  }

  const revealGuess = () => {
    guessRevealed.value = true
    showGuide.value = true
  }

  const nextGuess = () => {
    if (guessIndex.value + 1 < guessQueue.value.length) {
      guessIndex.value++
      guessRevealed.value = false
      showGuide.value = false
      return guessQueue.value[guessIndex.value]
    }
    return null
  }

  const toggleGuide = () => {
    showGuide.value = !showGuide.value
  }

  return {
    practiceMode,
    practiceScript,
    selectedChar,
    guessOrder,
    targetReps,
    currentRep,
    showGuide,
    guessQueue,
    guessIndex,
    guessRevealed,
    currentChars,
    practiceMatrixItems,
    currentGuessChar,
    activeChar,
    guideUrl,
    incrementReps,
    decrementReps,
    startPractice,
    nextRep,
    startGuess,
    revealGuess,
    nextGuess,
    toggleGuide,
  }
}
