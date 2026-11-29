import { onMounted, onUnmounted, watch } from 'vue'
import { useTheme } from './useTheme'

export function useCanvas(boardRef, containerRef) {
  const { isDark } = useTheme()
  let ctx = null
  let drawing = false
  let strokes = []
  let currentStroke = []

  const strokeColor = () => (isDark.value ? '#ffffff' : '#000000')

  const applyStrokeStyle = (width) => {
    ctx.strokeStyle = strokeColor()
    ctx.lineWidth = Math.max(8, width * 0.032)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  const redraw = () => {
    if (!ctx || !boardRef.value) return
    const rect = boardRef.value.getBoundingClientRect()
    ctx.clearRect(0, 0, rect.width, rect.height)
    applyStrokeStyle(rect.width)

    for (const stroke of strokes) {
      if (!stroke.length) continue
      ctx.beginPath()
      ctx.moveTo(stroke[0].x * rect.width, stroke[0].y * rect.height)
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x * rect.width, stroke[i].y * rect.height)
      }
      ctx.stroke()
    }
  }

  const init = () => {
    const canvas = boardRef.value
    const container = containerRef.value
    if (!canvas || !container) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    redraw()
  }

  const clear = () => {
    strokes = []
    currentStroke = []
    if (!ctx || !boardRef.value) return
    const rect = boardRef.value.getBoundingClientRect()
    ctx.clearRect(0, 0, rect.width, rect.height)
  }

  const getNormalizedPos = (e) => {
    const rect = boardRef.value.getBoundingClientRect()
    const point = e.touches && e.touches.length ? e.touches[0] : e
    return {
      x: (point.clientX - rect.left) / rect.width,
      y: (point.clientY - rect.top) / rect.height,
    }
  }

  const start = (e) => {
    if (!ctx || !boardRef.value) return
    drawing = true
    const pos = getNormalizedPos(e)
    currentStroke = [pos]
    strokes.push(currentStroke)
    const rect = boardRef.value.getBoundingClientRect()
    applyStrokeStyle(rect.width)
    ctx.beginPath()
    ctx.moveTo(pos.x * rect.width, pos.y * rect.height)
    ctx.lineTo(pos.x * rect.width + 0.1, pos.y * rect.height + 0.1)
    ctx.stroke()
  }

  const move = (e) => {
    if (!drawing || !ctx || !boardRef.value) return
    const pos = getNormalizedPos(e)
    currentStroke.push(pos)
    const rect = boardRef.value.getBoundingClientRect()
    ctx.lineTo(pos.x * rect.width, pos.y * rect.height)
    ctx.stroke()
  }

  const end = () => {
    drawing = false
    currentStroke = []
  }

  const handleResize = () => init()

  onMounted(() => {
    window.addEventListener('resize', handleResize)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', handleResize)
  })

  watch(isDark, redraw)

  return { init, clear, start, move, end }
}
