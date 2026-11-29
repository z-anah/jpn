<script setup>
import { onMounted, ref } from 'vue'
import { useCanvas } from '../../composables/useCanvas'

const boardRef = ref(null)
const containerRef = ref(null)
const { init, clear, start, move, end } = useCanvas(boardRef, containerRef)

onMounted(() => requestAnimationFrame(init))

defineExpose({ clear })
</script>

<template>
  <div
    ref="containerRef"
    class="aspect-square w-full overflow-hidden rounded-2xl border-2 border-[#fde68a] bg-white shadow-inner dark:border-slate-600 dark:bg-slate-800"
  >
    <canvas
      ref="boardRef"
      class="block h-full w-full touch-none"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end"
      @pointerleave="end"
      @pointercancel="end"
    />
  </div>
</template>
