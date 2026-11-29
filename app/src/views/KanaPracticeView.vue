<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import PracticeCanvas from '../components/kana/PracticeCanvas.vue'
import ScriptToggle from '../components/kana/ScriptToggle.vue'
import { usePracticeQueue, resolveGuideUrl } from '../composables/usePracticeQueue'
import { cancelSpeech, speakChar } from '../composables/useSpeech'

const {
  practiceMode,
  practiceScript,
  guessOrder,
  targetReps,
  currentRep,
  showGuide,
  guessQueue,
  guessIndex,
  guessRevealed,
  practiceMatrixItems,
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
} = usePracticeQueue()

const step = ref(1)
const canvasRef = ref(null)
const failedUrls = reactive({})

onMounted(() => {
  cancelSpeech()
  step.value = 1
})

const onScriptChange = (script) => {
  practiceScript.value = script
  if (practiceMode.value === 'guess') {
    startGuess()
    step.value = 2
    nextTick(() => canvasRef.value?.clear())
  }
}

const onMatrixTap = (cell) => {
  if (!cell || practiceMode.value !== 'practice') return
  startPractice(cell.kana)
  step.value = 2
}

const onStartGuess = () => {
  startGuess()
  step.value = 2
}

const onNext = () => {
  canvasRef.value?.clear()
  if (practiceMode.value === 'practice') {
    if (!nextRep()) finish()
    return
  }
  if (nextGuess() === null) finish()
}

const finish = () => {
  cancelSpeech()
  step.value = 1
}

const goBack = () => {
  cancelSpeech()
  step.value = 1
}

const listen = () => speakChar(guessQueue.value[guessIndex.value] || activeChar.value)

const guessProgress = computed(() => `${guessIndex.value + 1} / ${guessQueue.value.length}`)

const guideFailed = computed(() => failedUrls[guideUrl.value] === true)

const matrixUrl = (char) => resolveGuideUrl(char)

const markFailed = (url) => {
  failedUrls[url] = true
}

const isGuessCard = computed(() => practiceMode.value === 'guess')

const showCardGuide = computed(() => (isGuessCard.value ? guessRevealed.value : showGuide.value))
</script>

<template>
  <div class="flex h-full flex-col bg-[#FFC666] p-3 dark:bg-slate-900">
    <div class="mb-3 flex items-center justify-between gap-2">
      <button
        v-if="step === 2"
        type="button"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        @click="goBack"
      >
        ← Back
      </button>
      <router-link
        v-else
        to="/"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >← Home</router-link
      >
      <h1 class="text-lg font-bold text-[#2c3e50] dark:text-slate-100">Practice</h1>
      <router-link
        v-if="step === 1"
        to="/mnemonics"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
        >Mnemonics →</router-link
      >
      <span v-else class="w-6" />
    </div>

    <template v-if="step === 1">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ScriptToggle :model-value="practiceScript" @update:model-value="onScriptChange" />
        <div class="flex gap-1">
          <button
            type="button"
            class="rounded-lg border px-3 py-1.5 text-sm font-bold"
            :class="
              practiceMode === 'practice'
                ? 'border-[#d97706] bg-[#d97706] text-white'
                : 'border-[#fde68a] bg-white text-[#2c3e50] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
            "
            @click="practiceMode = 'practice'"
          >
            Practice
          </button>
          <button
            type="button"
            class="rounded-lg border px-3 py-1.5 text-sm font-bold"
            :class="
              practiceMode === 'guess'
                ? 'border-[#d97706] bg-[#d97706] text-white'
                : 'border-[#fde68a] bg-white text-[#2c3e50] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
            "
            @click="practiceMode = 'guess'"
          >
            Guess
          </button>
        </div>
      </div>

      <div
        class="mb-3 flex items-center justify-between gap-2 rounded-xl bg-[#F9E8CC] p-2 text-sm text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-200"
      >
        <template v-if="practiceMode === 'practice'">
          <span>Reps</span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-lg bg-white px-2.5 py-1 font-bold dark:bg-slate-700"
              @click="decrementReps"
            >
              −
            </button>
            <span class="w-6 text-center font-bold">{{ targetReps }}</span>
            <button
              type="button"
              class="rounded-lg bg-white px-2.5 py-1 font-bold dark:bg-slate-700"
              @click="incrementReps"
            >
              +
            </button>
          </div>
        </template>
        <template v-else>
          <select
            v-model="guessOrder"
            class="rounded-lg border border-[#fde68a] bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-700"
          >
            <option value="order">In order</option>
            <option value="shuffle">Shuffle</option>
          </select>
          <button
            type="button"
            class="rounded-lg bg-[#d97706] px-3 py-1.5 font-bold text-white"
            @click="onStartGuess"
          >
            Start
          </button>
        </template>
      </div>

      <div
        class="grid min-h-0 flex-1 grid-cols-5 gap-1.5 overflow-y-auto rounded-2xl bg-[#F9E8CC] p-2 shadow-lg dark:bg-slate-800"
      >
        <button
          v-for="(cell, idx) in practiceMatrixItems"
          :key="idx"
          type="button"
          class="flex aspect-square items-center justify-center rounded-lg border border-[#fde68a] bg-white p-1 dark:border-slate-600 dark:bg-slate-900"
          :class="!cell ? 'invisible' : ''"
          :disabled="!cell || practiceMode !== 'practice'"
          @click="onMatrixTap(cell)"
        >
          <template v-if="cell">
            <img
              v-if="!failedUrls[matrixUrl(cell.kana)]"
              :src="matrixUrl(cell.kana)"
              :alt="cell.romaji"
              class="h-full w-full object-contain"
              @error="markFailed(matrixUrl(cell.kana))"
            />
            <span v-else class="jp-font text-xl text-[#2c3e50] dark:text-slate-100">{{
              cell.kana
            }}</span>
          </template>
        </button>
      </div>
    </template>

    <template v-else>
      <div
        class="mb-2 flex items-center justify-between text-sm font-bold text-[#2c3e50] dark:text-slate-200"
      >
        <span v-if="isGuessCard">Guess {{ guessProgress }}</span>
        <span v-else>Rep {{ currentRep }} / {{ targetReps }}</span>
        <div class="flex gap-1.5">
          <button
            v-if="!isGuessCard"
            type="button"
            class="rounded-lg bg-white px-3 py-1.5 dark:bg-slate-800"
            @click="toggleGuide"
          >
            {{ showGuide ? 'Hide guide' : 'Show guide' }}
          </button>
          <button
            v-if="isGuessCard"
            type="button"
            class="rounded-lg bg-white px-3 py-1.5 dark:bg-slate-800"
            @click="listen"
          >
            Listen
          </button>
          <button
            v-if="isGuessCard"
            type="button"
            class="rounded-lg bg-white px-3 py-1.5 dark:bg-slate-800"
            @click="revealGuess"
          >
            Show
          </button>
        </div>
      </div>

      <div class="flex min-h-0 flex-1 flex-col gap-3">
        <div
          class="flex items-center justify-center rounded-2xl bg-[#F9E8CC] p-3 shadow-lg dark:bg-slate-800"
        >
          <template v-if="showCardGuide">
            <img
              v-if="!guideFailed"
              :key="guideUrl"
              :src="guideUrl"
              :alt="activeChar"
              class="h-24 object-contain"
              @error="markFailed(guideUrl)"
            />
            <span v-else class="jp-font text-5xl text-[#2c3e50] dark:text-slate-100">{{
              activeChar
            }}</span>
          </template>
          <span v-else-if="isGuessCard" class="jp-font text-5xl text-[#2c3e50] dark:text-slate-100"
            >?</span
          >
          <span v-else class="text-sm text-[#2c3e50]/60 dark:text-slate-400">Guide hidden</span>
        </div>

        <PracticeCanvas v-if="step === 2" ref="canvasRef" />

        <div class="sticky bottom-2 flex justify-between gap-2">
          <button
            type="button"
            class="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#2c3e50] shadow-sm dark:bg-slate-800 dark:text-slate-100"
            @click="canvasRef?.clear()"
          >
            Clear
          </button>
          <button
            type="button"
            class="rounded-lg bg-[#d97706] px-3 py-1.5 text-sm font-bold text-white shadow-sm"
            @click="onNext"
          >
            {{
              isGuessCard
                ? guessIndex + 1 < guessQueue.length
                  ? 'Next'
                  : 'Finish'
                : currentRep < targetReps
                  ? 'Next'
                  : 'Finish'
            }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
