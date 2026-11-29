<script setup>
import { computed } from 'vue'
import { kanaChartDatasets, chartTabs } from '../data/kanaChart'
import KanaCell from '../components/kana/KanaCell.vue'
import ScriptToggle from '../components/kana/ScriptToggle.vue'
import TabBar from '../components/kana/TabBar.vue'
import { useKanaPrefs } from '../composables/useKanaPrefs'
import { speakingKana, tapKana } from '../composables/useSpeech'

const { chartScript, chartTab, showRomaji } = useKanaPrefs()

const cells = computed(() => kanaChartDatasets[chartScript.value][chartTab.value])
</script>

<template>
  <div class="flex h-full flex-col bg-[#FFC666] p-3 dark:bg-slate-900">
    <div class="mb-3 flex items-center justify-between gap-2">
      <router-link
        to="/"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >← Home</router-link
      >
      <h1 class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">Chart</h1>
      <button
        type="button"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        @click="showRomaji = !showRomaji"
      >
        {{ showRomaji ? 'Hide romaji' : 'Show romaji' }}
      </button>
    </div>

    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <ScriptToggle v-model="chartScript" />
      <TabBar v-model="chartTab" :tabs="chartTabs" />
    </div>

    <div
      class="flex min-h-0 flex-1 flex-col rounded-2xl bg-[#F9E8CC] p-2 shadow-lg dark:bg-slate-800"
    >
      <div class="grid min-h-0 flex-1 grid-cols-5 grid-rows-[repeat(11,minmax(0,1fr))] gap-1">
        <KanaCell
          v-for="(cell, idx) in cells"
          :key="idx"
          :cell="cell"
          :show-romaji="showRomaji"
          :active="!!cell && speakingKana === cell.kana"
          @tap="tapKana"
        />
      </div>
    </div>
  </div>
</template>
