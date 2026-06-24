<template>
  <canvas ref="canvas" :width="width" :height="height" class="wave-canvas" />
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  level:  { type: Number, default: 0 },   // 0~1
  active: { type: Boolean, default: false },
  color:  { type: String, default: '#60a5fa' },
  width:  { type: Number, default: 300 },
  height: { type: Number, default: 80 },
})

const canvas = ref(null)
let ctx, rafId, phase = 0

function draw() {
  if (!ctx) return
  ctx.clearRect(0, 0, props.width, props.height)

  const amplitude = props.active ? (12 + props.level * 36) : 3
  const bars = 40
  const barW = props.width / bars

  for (let i = 0; i < bars; i++) {
    const x = i * barW + barW / 2
    const noise = Math.sin(i * 0.4 + phase) * Math.sin(i * 0.15 + phase * 0.7)
    const h = Math.max(3, amplitude * (0.3 + 0.7 * Math.abs(noise)))
    const alpha = props.active ? 0.7 + 0.3 * Math.abs(noise) : 0.3

    ctx.fillStyle = props.color + Math.round(alpha * 255).toString(16).padStart(2, '0')
    ctx.beginPath()
    ctx.roundRect(x - barW * 0.3, props.height / 2 - h / 2, barW * 0.6, h, 2)
    ctx.fill()
  }

  phase += props.active ? 0.06 + props.level * 0.08 : 0.01
  rafId = requestAnimationFrame(draw)
}

onMounted(() => {
  ctx = canvas.value.getContext('2d')
  draw()
})
onUnmounted(() => cancelAnimationFrame(rafId))
</script>

<style scoped>
.wave-canvas { display: block; }
</style>
