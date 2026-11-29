import { ref } from 'vue'

export const chartScript = ref('hiragana')
export const chartTab = ref('seion')
export const showRomaji = ref(true)
export const mnemonicScript = ref('hiragana')
export const mnemonicLang = ref('ALL')
export const mnemonicSearch = ref('')
export const orderScript = ref('hiragana')

export function useKanaPrefs() {
  return {
    chartScript,
    chartTab,
    showRomaji,
    mnemonicScript,
    mnemonicLang,
    mnemonicSearch,
    orderScript,
  }
}
