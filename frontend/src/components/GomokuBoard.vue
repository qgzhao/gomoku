<template>
  <div class="board-wrap" ref="wrapRef">
    <!-- 三层 Canvas：静态棋盘 / 棋子 / 动画特效 -->
    <canvas ref="boardCanvas"  class="layer layer-board"  />
    <canvas ref="stoneCanvas"  class="layer layer-stones" />
    <canvas ref="effectCanvas" class="layer layer-effects" />

    <!-- 触摸/鼠标预览层（透明 div 捕获事件） -->
    <div
      class="input-layer"
      @mousemove="onMouseMove"
      @mouseleave="onMouseLeave"
      @click="onBoardClick"
      @touchstart.prevent="onTouchStart"
      @touchend.prevent="onTouchEnd"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import type { Cell, Color } from '@/stores/game'

// ─── Props ────────────────────────────────────────────────────
const props = defineProps<{
  board: Cell[][]
  currentTurn: Color
  lastMove: { x: number; y: number; color: Color } | null
  winningCells: [number, number][] | null
  isMyTurn: boolean
  myColor: Color | null
  disabled?: boolean
}>()

const emit = defineEmits<{
  move: [x: number, y: number]
}>()

// ─── Canvas 引用 ──────────────────────────────────────────────
const wrapRef     = ref<HTMLDivElement>()
const boardCanvas = ref<HTMLCanvasElement>()
const stoneCanvas = ref<HTMLCanvasElement>()
const effectCanvas = ref<HTMLCanvasElement>()

const BOARD_SIZE = 15
let canvasSize = 0
let cellSize   = 0
let padding    = 0

// ─── 动画系统 ─────────────────────────────────────────────────
interface Ripple {
  x: number; y: number; progress: number; maxRadius: number; color: string
}
interface Particle {
  x: number; y: number; vx: number; vy: number
  life: number; maxLife: number; radius: number
  color: string; rotation: number; vr: number; isStar: boolean
}

let ripples: Ripple[]     = []
let particles: Particle[] = []
let hoverCell = { x: -1, y: -1 }
let hoverPulse = 0           // 呼吸动画相位
let winAnimProgress = 0      // 胜利动画进度
let animFrame: number | null = null

// 棋子入场动画队列
interface StoneAnim { x: number; y: number; color: Color; progress: number }
let stoneAnims: StoneAnim[] = []

// ─── 音效（Web Audio API）────────────────────────────────────
let audioCtx: AudioContext | null = null

function getAudioCtx(): AudioContext {
  if (!audioCtx) audioCtx = new AudioContext()
  return audioCtx
}

function playStoneSound(color: Color) {
  try {
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') ctx.resume()

    const osc    = ctx.createOscillator()
    const gainN  = ctx.createGain()
    osc.connect(gainN)
    gainN.connect(ctx.destination)

    // 黑子低频，白子稍高
    osc.frequency.setValueAtTime(color === 'black' ? 280 : 420, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(color === 'black' ? 140 : 210, ctx.currentTime + 0.08)
    osc.type = 'sine'

    gainN.gain.setValueAtTime(0.3, ctx.currentTime)
    gainN.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)

    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.12)
  } catch { /* 浏览器限制时静默失败 */ }
}

function playWinSound() {
  try {
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') ctx.resume()
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5] // C5 E5 G5 C6 E6
    notes.forEach((freq, i) => {
      const osc   = ctx.createOscillator()
      const gainN = ctx.createGain()
      osc.connect(gainN); gainN.connect(ctx.destination)
      osc.frequency.value = freq
      osc.type = 'sine'
      const t = ctx.currentTime + i * 0.1
      gainN.gain.setValueAtTime(0.2, t)
      gainN.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
      osc.start(t); osc.stop(t + 0.3)
    })
  } catch { /* */ }
}

// ─── 尺寸初始化 ───────────────────────────────────────────────
function resize() {
  if (!wrapRef.value) return
  const dpr  = window.devicePixelRatio || 1
  const size = Math.min(wrapRef.value.clientWidth, wrapRef.value.clientHeight)
  canvasSize = size
  padding    = Math.round(size * 0.04)
  cellSize   = (size - padding * 2) / (BOARD_SIZE - 1)

  ;[boardCanvas, stoneCanvas, effectCanvas].forEach(c => {
    if (!c.value) return
    c.value.width  = size * dpr
    c.value.height = size * dpr
    c.value.style.width  = `${size}px`
    c.value.style.height = `${size}px`
    c.value.getContext('2d')!.scale(dpr, dpr)
  })

  drawBoard()
  drawStones()
}

// ─── 绘制棋盘（静态层，只绘制一次）──────────────────────────
function drawBoard() {
  const ctx = boardCanvas.value?.getContext('2d')
  if (!ctx) return
  const s = canvasSize

  ctx.clearRect(0, 0, s, s)

  // 木纹底色（渐变模拟）
  const bg = ctx.createLinearGradient(0, 0, s, s)
  bg.addColorStop(0,   '#c8a060')
  bg.addColorStop(0.4, '#b8903a')
  bg.addColorStop(1,   '#9a7020')
  ctx.fillStyle = bg
  roundRect(ctx, 0, 0, s, s, 10)
  ctx.fill()

  // 木纹纹理（水平浅条纹）
  for (let i = 0; i < 30; i++) {
    ctx.beginPath()
    ctx.moveTo(0,     i * (s / 30) + Math.sin(i * 1.3) * 3)
    ctx.lineTo(s * 0.8, i * (s / 30) + Math.sin(i * 1.3 + 0.5) * 4)
    ctx.strokeStyle = `rgba(${i % 2 === 0 ? '80,40,0' : '200,150,60'}, 0.07)`
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // 棋盘线
  ctx.strokeStyle = 'rgba(80, 50, 20, 0.7)'
  ctx.lineWidth   = 1

  for (let i = 0; i < BOARD_SIZE; i++) {
    const x = padding + i * cellSize
    const y = padding + i * cellSize
    // 纵线
    ctx.beginPath()
    ctx.moveTo(x, padding)
    ctx.lineTo(x, padding + (BOARD_SIZE - 1) * cellSize)
    ctx.stroke()
    // 横线
    ctx.beginPath()
    ctx.moveTo(padding, y)
    ctx.lineTo(padding + (BOARD_SIZE - 1) * cellSize, y)
    ctx.stroke()
  }

  // 星位点（天元 + 8星）
  const starPoints = [
    [3, 3], [3, 11], [11, 3], [11, 11],
    [3, 7],  [7, 3],  [7, 11], [11, 7],
    [7, 7],  // 天元
  ]
  starPoints.forEach(([sx, sy]) => {
    const px = padding + sx * cellSize
    const py = padding + sy * cellSize
    ctx.beginPath()
    ctx.arc(px, py, cellSize * 0.08, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(80, 50, 20, 0.75)'
    ctx.fill()
  })

  // 棋盘外框（加粗）
  ctx.strokeStyle = 'rgba(80, 50, 20, 0.9)'
  ctx.lineWidth = 2
  ctx.strokeRect(padding, padding, (BOARD_SIZE - 1) * cellSize, (BOARD_SIZE - 1) * cellSize)

  // 棋盘阴影（内嵌感）
  const inset = ctx.createLinearGradient(0, 0, 0, s)
  inset.addColorStop(0,   'rgba(255,200,100,0.12)')
  inset.addColorStop(0.5, 'rgba(0,0,0,0)')
  inset.addColorStop(1,   'rgba(0,0,0,0.2)')
  ctx.fillStyle = inset
  roundRect(ctx, 0, 0, s, s, 10)
  ctx.fill()
}

// ─── 绘制棋子层 ───────────────────────────────────────────────
function drawStones(animating?: StoneAnim) {
  const ctx = stoneCanvas.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvasSize, canvasSize)

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const cell = props.board[y]?.[x]
      if (!cell) continue

      const isAnimating = animating && animating.x === x && animating.y === y
      const scale = isAnimating ? easeSpring(animating.progress) : 1
      const alpha = isAnimating ? Math.min(1, animating.progress / 0.4) : 1

      const cx = padding + x * cellSize
      const cy = padding + y * cellSize

      drawStone(ctx, cx, cy, cell === 1 ? 'black' : 'white', scale, alpha)

      // 最后落子标记
      if (props.lastMove?.x === x && props.lastMove?.y === y && !isAnimating) {
        const r = cellSize * 0.14
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fillStyle = cell === 1 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)'
        ctx.fill()
      }
    }
  }

  // 悬浮预览
  if (hoverCell.x >= 0 && props.isMyTurn && !props.disabled) {
    const cx = padding + hoverCell.x * cellSize
    const cy = padding + hoverCell.y * cellSize
    const pulse = 0.35 + 0.06 * Math.sin(hoverPulse)
    drawStone(ctx, cx, cy, props.myColor || 'black', 0.9, pulse)
  }
}

function drawStone(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  color: Color,
  scale: number,
  alpha: number,
) {
  const r = cellSize * 0.44 * scale

  ctx.save()
  ctx.globalAlpha = alpha

  // 阴影（模拟深度）
  ctx.shadowColor   = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur    = r * 0.5 * scale
  ctx.shadowOffsetY = r * 0.15 * scale

  if (color === 'black') {
    // 黑子：深色主体 + 左上高光
    const grad = ctx.createRadialGradient(
      cx - r * 0.32, cy - r * 0.32, 0,
      cx, cy, r,
    )
    grad.addColorStop(0,   '#666666')
    grad.addColorStop(0.25,'#1a1a1a')
    grad.addColorStop(0.7, '#080808')
    grad.addColorStop(1,   '#000000')
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = grad
    ctx.fill()

    // 反光小亮点
    ctx.shadowColor = 'transparent'
    const highlight = ctx.createRadialGradient(
      cx - r * 0.3, cy - r * 0.3, 0,
      cx - r * 0.3, cy - r * 0.3, r * 0.28,
    )
    highlight.addColorStop(0,   'rgba(255,255,255,0.55)')
    highlight.addColorStop(1,   'rgba(255,255,255,0)')
    ctx.fillStyle = highlight
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // 白子：象牙白主体 + 立体感
    const grad = ctx.createRadialGradient(
      cx - r * 0.28, cy - r * 0.28, 0,
      cx, cy, r,
    )
    grad.addColorStop(0,   '#ffffff')
    grad.addColorStop(0.4, '#eeeeee')
    grad.addColorStop(0.8, '#cccccc')
    grad.addColorStop(1,   '#aaaaaa')
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = grad
    ctx.fill()

    // 边缘描边（区分棋盘）
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'
    ctx.lineWidth   = 0.8
    ctx.stroke()

    // 高光点
    const highlight = ctx.createRadialGradient(
      cx - r * 0.25, cy - r * 0.25, 0,
      cx - r * 0.25, cy - r * 0.25, r * 0.35,
    )
    highlight.addColorStop(0,   'rgba(255,255,255,0.8)')
    highlight.addColorStop(1,   'rgba(255,255,255,0)')
    ctx.fillStyle = highlight
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

// ─── 动画循环 ─────────────────────────────────────────────────
let lastTime = 0

function animate(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.05)  // 最大 dt 50ms
  lastTime = now

  hoverPulse += dt * 4.5

  // 更新棋子入场动画
  let needRedrawStones = stoneAnims.length > 0

  for (let i = stoneAnims.length - 1; i >= 0; i--) {
    const a = stoneAnims[i]
    a.progress = Math.min(1, a.progress + dt * 3.5)
    if (a.progress >= 1) stoneAnims.splice(i, 1)
  }

  // 更新涟漪
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].progress += dt * 2.2
    if (ripples[i].progress >= 1) ripples.splice(i, 1)
  }

  // 更新粒子
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.x   += p.vx * dt
    p.y   += p.vy * dt
    p.vy  += 500 * dt  // 重力
    p.rotation += p.vr * dt
    p.life -= dt
    if (p.life <= 0) particles.splice(i, 1)
  }

  // 胜利动画
  if (props.winningCells && winAnimProgress < 1) {
    winAnimProgress = Math.min(1, winAnimProgress + dt * 0.8)
  }

  // 重绘
  if (needRedrawStones || hoverCell.x >= 0) {
    drawStones(stoneAnims[0])
  }

  drawEffects(dt)

  animFrame = requestAnimationFrame(animate)
}

function drawEffects(dt: number) {
  const ctx = effectCanvas.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvasSize, canvasSize)

  // 涟漪
  for (const r of ripples) {
    for (let i = 0; i < 3; i++) {
      const delay = i * 0.15
      const p = Math.max(0, r.progress - delay)
      if (p <= 0) continue
      const radius = r.maxRadius * easeOut(p)
      const alpha  = (1 - p) * 0.5
      ctx.beginPath()
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2)
      ctx.strokeStyle = r.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba')
      ctx.lineWidth   = 1.5
      ctx.stroke()
    }
  }

  // 粒子
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rotation)

    if (p.isStar) {
      drawStar(ctx, 0, 0, p.radius * 1.5, 5)
      ctx.fillStyle = p.color
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2)
      ctx.fillStyle = p.color
      ctx.fill()
    }
    ctx.restore()
  }

  // 胜利连线（发光描边）
  if (props.winningCells && winAnimProgress > 0) {
    drawWinLine(ctx)
  }
}

function drawWinLine(ctx: CanvasRenderingContext2D) {
  const cells = props.winningCells!
  const totalLen = cells.length - 1

  ctx.save()
  ctx.shadowColor = '#FFD700'
  ctx.shadowBlur  = 18
  ctx.strokeStyle = '#FFD700'
  ctx.lineWidth   = cellSize * 0.18
  ctx.lineCap     = 'round'

  // 逐步绘制流光（从第0个到最后一个）
  const drawLen = winAnimProgress * totalLen

  ctx.beginPath()
  for (let i = 0; i <= Math.floor(drawLen); i++) {
    const [x, y] = cells[i]
    const px = padding + x * cellSize
    const py = padding + y * cellSize
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  }

  // 最后一段部分绘制
  if (drawLen < totalLen) {
    const fi = Math.floor(drawLen)
    const t  = drawLen - fi
    const [x0, y0] = cells[fi]
    const [x1, y1] = cells[fi + 1] || cells[fi]
    ctx.lineTo(
      padding + (x0 + (x1 - x0) * t) * cellSize,
      padding + (y0 + (y1 - y0) * t) * cellSize,
    )
  }
  ctx.stroke()

  // 胜利棋子金色光晕
  const revealCount = Math.floor(winAnimProgress * cells.length * 1.2)
  for (let i = 0; i < Math.min(revealCount, cells.length); i++) {
    const [x, y] = cells[i]
    const px = padding + x * cellSize
    const py = padding + y * cellSize
    const glow = ctx.createRadialGradient(px, py, 0, px, py, cellSize * 0.55)
    glow.addColorStop(0,   'rgba(255,215,0,0.5)')
    glow.addColorStop(0.5, 'rgba(255,150,0,0.2)')
    glow.addColorStop(1,   'rgba(255,150,0,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(px, py, cellSize * 0.55, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

// ─── 触发落子特效 ──────────────────────────────────────────────
function triggerStoneEffect(x: number, y: number, color: Color) {
  const cx = padding + x * cellSize
  const cy = padding + y * cellSize

  // 入场动画
  stoneAnims.push({ x, y, color, progress: 0 })

  // 涟漪
  ripples.push({
    x: cx, y: cy,
    progress: 0,
    maxRadius: cellSize * 1.4,
    color: color === 'black' ? 'rgb(100,100,100)' : 'rgb(200,200,200)',
  })

  // 音效
  playStoneSound(color)
}

// ─── 触发胜利粒子 ──────────────────────────────────────────────
function triggerWinEffect(winnerColor: Color) {
  playWinSound()
  winAnimProgress = 0

  const cx = canvasSize / 2
  const cy = canvasSize / 2
  const COLORS = winnerColor === 'black'
    ? ['#FFD700', '#FFA500', '#FF8C00', '#FFFFFF', '#FFE680']
    : ['#FFD700', '#C0C0C0', '#FFFFFF', '#87CEEB', '#FFE680']

  for (let i = 0; i < 100; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 200 + Math.random() * 400
    particles.push({
      x: cx + (Math.random() - 0.5) * cellSize * 2,
      y: cy + (Math.random() - 0.5) * cellSize * 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 200,
      life: 1.5 + Math.random() * 1,
      maxLife: 2.5,
      radius: 2 + Math.random() * 4,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 10,
      isStar: Math.random() < 0.08,
    })
  }
}

// ─── 交互事件 ─────────────────────────────────────────────────
function getCellFromPos(clientX: number, clientY: number): { x: number; y: number } | null {
  if (!effectCanvas.value) return null
  const rect = effectCanvas.value.getBoundingClientRect()
  const bx   = clientX - rect.left
  const by   = clientY - rect.top
  const x    = Math.round((bx - padding) / cellSize)
  const y    = Math.round((by - padding) / cellSize)
  if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return null
  return { x, y }
}

function onMouseMove(e: MouseEvent) {
  if (!props.isMyTurn || props.disabled) return
  const cell = getCellFromPos(e.clientX, e.clientY)
  if (!cell) { hoverCell = { x: -1, y: -1 }; return }
  if (props.board[cell.y]?.[cell.x] !== 0) { hoverCell = { x: -1, y: -1 }; return }
  hoverCell = cell
}

function onMouseLeave() { hoverCell = { x: -1, y: -1 } }

function onBoardClick(e: MouseEvent) {
  if (!props.isMyTurn || props.disabled) return
  const cell = getCellFromPos(e.clientX, e.clientY)
  if (!cell) return
  if (props.board[cell.y]?.[cell.x] !== 0) return
  emit('move', cell.x, cell.y)
}

let touchCell: { x: number; y: number } | null = null

function onTouchStart(e: TouchEvent) {
  if (!props.isMyTurn || props.disabled) return
  const t = e.touches[0]
  touchCell = getCellFromPos(t.clientX, t.clientY)
  if (touchCell && props.board[touchCell.y]?.[touchCell.x] !== 0) touchCell = null
  if (touchCell) hoverCell = touchCell
}

function onTouchEnd() {
  if (touchCell && props.isMyTurn && !props.disabled) {
    emit('move', touchCell.x, touchCell.y)
  }
  touchCell = null
  hoverCell = { x: -1, y: -1 }
}

// ─── Watch 响应 ───────────────────────────────────────────────
watch(() => props.lastMove, (move) => {
  if (move) {
    triggerStoneEffect(move.x, move.y, move.color)
  }
}, { deep: true })

watch(() => props.winningCells, (cells) => {
  if (cells) {
    winAnimProgress = 0
    const winner = props.board[cells[0][1]]?.[cells[0][0]] === 1 ? 'black' : 'white'
    setTimeout(() => triggerWinEffect(winner), 300)
  }
}, { deep: true })

// ─── 生命周期 ─────────────────────────────────────────────────
const resizeObserver = new ResizeObserver(() => {
  resize()
})

onMounted(async () => {
  await nextTick()
  if (wrapRef.value) resizeObserver.observe(wrapRef.value)
  resize()
  animFrame = requestAnimationFrame(animate)
})

onUnmounted(() => {
  resizeObserver.disconnect()
  if (animFrame !== null) cancelAnimationFrame(animFrame)
})

// ─── 工具函数 ─────────────────────────────────────────────────
function easeSpring(t: number): number {
  // cubic-bezier(0.34, 1.56, 0.64, 1) 近似，有过冲
  if (t >= 1) return 1
  const c4 = (2 * Math.PI) / 3
  return t === 0 ? 0 : t === 1 ? 1
    : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y,     x + w, y + r,     r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x,     y + h, x,     y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x,     y,     x + r, y,         r)
  ctx.closePath()
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number) {
  ctx.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const angle  = (i * Math.PI) / n - Math.PI / 2
    const radius = i % 2 === 0 ? r : r * 0.45
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
  }
  ctx.closePath()
}

defineExpose({ triggerWinEffect })
</script>

<style scoped>
.board-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  max-width: min(90vw, 90vh - 160px);
  margin: 0 auto;
  border-radius: 10px;
  box-shadow: 0 8px 40px rgba(0,0,0,0.6), 0 2px 8px rgba(0,0,0,0.4);
}

.layer {
  position: absolute;
  inset: 0;
  border-radius: 10px;
}
.layer-board   { z-index: 1; }
.layer-stones  { z-index: 2; }
.layer-effects { z-index: 3; }

.input-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  cursor: crosshair;
}
</style>
