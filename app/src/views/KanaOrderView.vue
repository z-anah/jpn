<script setup>
import { orderPhraseGroups } from '../data/kanaOrder'
import ScriptToggle from '../components/kana/ScriptToggle.vue'
import { useKanaPrefs } from '../composables/useKanaPrefs'
import { speakingKana, tapKana } from '../composables/useSpeech'

const { orderScript } = useKanaPrefs()

const charFor = (item) => (orderScript.value === 'hiragana' ? item.hira : item.kata)
</script>

<template>
  <div class="flex h-full flex-col bg-[#FFC666] p-3 dark:bg-slate-900">
    <div class="mb-3 flex items-center justify-between gap-2">
      <router-link
        to="/"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >← Home</router-link
      >
      <h1 class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">Order</h1>
      <router-link
        to="/chart"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >Chart →</router-link
      >
    </div>

    <div class="mb-3">
      <ScriptToggle v-model="orderScript" />
    </div>

    <div class="min-h-0 flex-1 space-y-3 overflow-y-auto pb-2">
      <section
        v-for="group in orderPhraseGroups"
        :key="group.id"
        class="rounded-2xl bg-[#F9E8CC] p-4 shadow-lg dark:bg-slate-800"
      >
        <p class="text-xs font-bold text-[#d97706]">{{ group.subtitle }}</p>
        <h2 class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">{{ group.title }}</h2>
        <p class="mt-1 font-mono text-sm tracking-wide text-[#2c3e50]/80 dark:text-slate-300">
          {{ group.code }}
        </p>

        <p
          class="mt-2 rounded-xl bg-white p-3 text-sm text-[#2c3e50] dark:bg-slate-900 dark:text-slate-200"
        >
          <span v-for="(token, idx) in group.sentenceTokens" :key="idx"
            ><b class="text-[#d97706]">{{ token.lead }}</b
            >{{ token.rest }}</span
          >
        </p>

        <div class="mt-3 flex flex-wrap gap-2">
          <button
            v-for="(item, idx) in group.items"
            :key="idx"
            type="button"
            class="jp-font flex flex-col items-center rounded-lg border border-[#fde68a] bg-white px-3 py-1.5 transition-colors dark:border-slate-600 dark:bg-slate-900"
            :class="[
              item.spacer ? 'mr-1.5' : '',
              speakingKana === charFor(item)
                ? 'bg-[#d97706] text-white'
                : 'text-[#2c3e50] hover:bg-[#fff7e6] dark:text-slate-100',
            ]"
            @click="tapKana(charFor(item))"
          >
            <span class="text-xs font-bold opacity-70">{{ item.letter }}</span>
            <span class="text-xl leading-tight">{{ charFor(item) }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
