<script setup>
import { computed } from 'vue'
import { useKanaPrefs } from '../composables/useKanaPrefs'
import { mnemonicLangFilters, hiraganaMnemonics, katakanaMnemonics } from '../data/kanaMnemonics'
import MnemonicCard from '../components/kana/MnemonicCard.vue'
import ScriptToggle from '../components/kana/ScriptToggle.vue'
import SearchInput from '../components/kana/SearchInput.vue'
import { speakingKana } from '../composables/useSpeech'

const { mnemonicScript, mnemonicLang, mnemonicSearch } = useKanaPrefs()

const sourceList = computed(() =>
  mnemonicScript.value === 'hiragana' ? hiraganaMnemonics : katakanaMnemonics,
)

const filteredList = computed(() => {
  const query = mnemonicSearch.value.trim().toLowerCase()
  return sourceList.value.filter((item) => {
    if (mnemonicLang.value !== 'ALL' && item.lang !== mnemonicLang.value) return false
    if (!query) return true
    return [item.kana, item.sound, item.visual, item.lang].some((field) =>
      String(field).toLowerCase().includes(query),
    )
  })
})
</script>

<template>
  <div class="flex h-full flex-col bg-[#FFC666] p-3 dark:bg-slate-900">
    <div class="mb-3 flex items-center justify-between gap-2">
      <router-link
        to="/"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >← Home</router-link
      >
      <h1 class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">Mnemonics</h1>
      <router-link
        to="/practice"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >Practice →</router-link
      >
    </div>

    <div class="mb-3 flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2">
        <ScriptToggle v-model="mnemonicScript" />
        <div class="flex gap-1">
          <button
            v-for="lang in mnemonicLangFilters"
            :key="lang.id"
            type="button"
            class="rounded-lg border px-2.5 py-1.5 text-sm font-bold transition-colors"
            :class="
              mnemonicLang === lang.id
                ? 'border-[#d97706] bg-[#d97706] text-white'
                : 'border-[#fde68a] bg-white text-[#2c3e50] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
            "
            @click="mnemonicLang = lang.id"
          >
            {{ lang.label }}
          </button>
        </div>
      </div>
      <SearchInput v-model="mnemonicSearch" placeholder="Search kana, sound, visual..." />
    </div>

    <div class="min-h-0 flex-1 space-y-2 overflow-y-auto pb-2">
      <MnemonicCard
        v-for="item in filteredList"
        :key="item.kana"
        :item="item"
        :active="speakingKana === item.kana"
      />
      <p
        v-if="!filteredList.length"
        class="rounded-xl bg-[#F9E8CC] p-4 text-center text-sm text-[#2c3e50] dark:bg-slate-800 dark:text-slate-300"
      >
        No matching mnemonics.
      </p>
    </div>
  </div>
</template>
