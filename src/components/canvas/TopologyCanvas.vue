<script setup lang="ts">
import { useTopologyStore } from '@/stores/topology'
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'

const store = useTopologyStore()

// ── アイコン・カラー定義 ─────────────────────────────────────
const deviceIcon: Record<string, string> = {
  router: '🔀',
  switch: '🔌',
  pc: '💻',
  server: '🖥️',
}
const deviceColor: Record<string, string> = {
  router: '#3b82f6',
  switch: '#8b5cf6',
  pc: '#10b981',
  server: '#f59e0b',
}

// インターネットの固定座標（外部IP ping のアニメーション終点）
const INTERNET = { x: 820, y: 60 }

// ── VLANゾーン計算 ───────────────────────────────────────────
const vlanZones = computed(() => {
  return Object.values(store.vlans).map(vlan => {
    const members = store.getVlanMembers(vlan.id)
    if (members.length === 0) return null

    // メンバーデバイスのバウンディングボックスを計算（余白80px）
    const padding = 80
    const xs = members.map(d => d.x)
    const ys = members.map(d => d.y)
    const x = Math.min(...xs) - padding
    const y = Math.min(...ys) - padding
    const width = Math.max(...xs) - Math.min(...xs) + padding * 2
    const height = Math.max(...ys) - Math.min(...ys) + padding * 2

    return { vlan, x, y, width: Math.max(width, 160), height: Math.max(height, 160) }
  }).filter((z): z is NonNullable<typeof z> => z !== null)
})

// ── STP: blocking リンクの検出 ──────────────────────────────
const blockingLinks = computed(() =>
  store.links
    .filter(l => store.getStpState(l.id) === 'blocking')
    .map(l => {
      const a = store.devices.find(d => d.id === l.from)
      const b = store.devices.find(d => d.id === l.to)
      if (!a || !b) return null
      return { id: l.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
    })
    .filter((l): l is NonNullable<typeof l> => l !== null)
)

// ── VRRP: VIP ラベル ─────────────────────────────────────────
const vrrpLabels = computed(() =>
  store.vrrpGroups.map(g => {
    const master = g.members.find(m => m.isMaster)
    if (!master) return null
    const device = store.devices.find(d => d.name === master.deviceName)
    if (!device) return null
    return { vip: g.vip, x: device.x, y: device.y - 52 }
  }).filter((v): v is NonNullable<typeof v> => v !== null)
)

// ── LB: バックエンドへのファンアウト線 ──────────────────────
const lbFanouts = computed(() => {
  const result: { x1: number; y1: number; x2: number; y2: number; vip: string }[] = []
  for (const cfg of store.lbConfigs) {
    const lbDev = store.devices.find(d => d.name === cfg.deviceName)
    if (!lbDev) continue
    for (const be of cfg.backends) {
      const beDev = store.devices.find(d => d.interfaces.some(i => i.ip?.split('/')[0] === be.ip))
      if (!beDev) continue
      result.push({ x1: lbDev.x, y1: lbDev.y, x2: beDev.x, y2: beDev.y, vip: cfg.vip })
    }
  }
  return result
})

// ── リンク描画 ───────────────────────────────────────────────
const linkPaths = computed(() =>
  store.links.map(link => {
    const a = store.devices.find(d => d.id === link.from)
    const b = store.devices.find(d => d.id === link.to)
    if (!a || !b) return null
    return { id: link.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }).filter(Boolean)
)

// ── ビューポート（パン・ズーム）────────────────────────────
const BASE_W = 1000
const BASE_H = 700
const vb = ref({ x: 0, y: 0, w: BASE_W, h: BASE_H })
const viewBox = computed(() => `${vb.value.x} ${vb.value.y} ${vb.value.w} ${vb.value.h}`)
const zoomLevel = computed(() => Math.round((BASE_W / vb.value.w) * 100))

function resetView() {
  vb.value = { x: 0, y: 0, w: BASE_W, h: BASE_H }
}

function zoomIn() {
  const factor = 0.9
  const newW = vb.value.w * factor
  if (newW < BASE_W / 4.0) return
  const cx = vb.value.x + vb.value.w / 2
  const cy = vb.value.y + vb.value.h / 2
  vb.value = { x: cx - newW / 2, y: cy - newW / 2 * (BASE_H / BASE_W), w: newW, h: newW * (BASE_H / BASE_W) }
}

function zoomOut() {
  const factor = 1.12
  const newW = vb.value.w * factor
  if (newW > BASE_W / 0.3) return
  const cx = vb.value.x + vb.value.w / 2
  const cy = vb.value.y + vb.value.h / 2
  vb.value = { x: cx - newW / 2, y: cy - newW / 2 * (BASE_H / BASE_W), w: newW, h: newW * (BASE_H / BASE_W) }
}

// ── デバイスドラッグ ─────────────────────────────────────────
const svgEl = ref<SVGSVGElement | null>(null)
let draggingDeviceId: string | null = null
let dragOffset = { x: 0, y: 0 }

// クライアント座標 → SVGビューポート座標
function svgPoint(clientX: number, clientY: number) {
  const rect = svgEl.value!.getBoundingClientRect()
  return {
    x: vb.value.x + (clientX - rect.left) * (vb.value.w / rect.width),
    y: vb.value.y + (clientY - rect.top) * (vb.value.h / rect.height),
  }
}

function onDevicePointerdown(e: PointerEvent, deviceId: string) {
  e.stopPropagation()
  draggingDeviceId = deviceId
  const device = store.devices.find(d => d.id === deviceId)!
  const pt = svgPoint(e.clientX, e.clientY)
  dragOffset = { x: pt.x - device.x, y: pt.y - device.y }
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}

// ── パン ─────────────────────────────────────────────────────
const isPanning = ref(false)
let panStart = { x: 0, y: 0 }
let panStartVb = { x: 0, y: 0 }

function onSvgPointerdown(e: PointerEvent) {
  if (draggingDeviceId) return
  isPanning.value = true
  panStart = { x: e.clientX, y: e.clientY }
  panStartVb = { x: vb.value.x, y: vb.value.y }
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}

function onSvgPointermove(e: PointerEvent) {
  if (draggingDeviceId) {
    const pt = svgPoint(e.clientX, e.clientY)
    store.moveDevice(draggingDeviceId, pt.x - dragOffset.x, pt.y - dragOffset.y)
    return
  }
  if (isPanning.value) {
    const rect = svgEl.value!.getBoundingClientRect()
    const scaleX = vb.value.w / rect.width
    const scaleY = vb.value.h / rect.height
    vb.value.x = panStartVb.x - (e.clientX - panStart.x) * scaleX
    vb.value.y = panStartVb.y - (e.clientY - panStart.y) * scaleY
  }
}

function onSvgPointerup() {
  draggingDeviceId = null
  isPanning.value = false
}

// ── ホイールズーム ────────────────────────────────────────────
function onSvgWheel(e: WheelEvent) {
  e.preventDefault()
  const factor = e.deltaY > 0 ? 1.12 : 0.9
  const newW = vb.value.w * factor
  const newH = vb.value.h * factor
  // ズーム範囲制限: 30%〜400%
  if (newW > BASE_W / 0.3 || newW < BASE_W / 4.0) return
  const rect = svgEl.value!.getBoundingClientRect()
  const mx = vb.value.x + (e.clientX - rect.left) * (vb.value.w / rect.width)
  const my = vb.value.y + (e.clientY - rect.top) * (vb.value.h / rect.height)
  vb.value = {
    x: mx - (mx - vb.value.x) * factor,
    y: my - (my - vb.value.y) * factor,
    w: newW,
    h: newH,
  }
}

onMounted(() => {
  svgEl.value?.addEventListener('wheel', onSvgWheel, { passive: false })
})

// ── ping アニメーション ──────────────────────────────────────
interface Particle {
  id: string
  fromX: number; fromY: number
  toX:   number; toY:   number
  progress: number    // 0 → 1（往路 or 復路）
  phase: 'out' | 'return' | 'done'
  success: boolean
}

const particles = ref<Particle[]>([])
let rafId: number | null = null

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * easeInOut(Math.min(1, Math.max(0, t)))
}

watch(() => store.lastPingEvent, (event) => {
  if (!event) return

  const fromDev = store.devices.find(d => d.id === event.fromDeviceId)
  if (!fromDev) return

  const toDev = event.toDeviceId
    ? store.devices.find(d => d.id === event.toDeviceId)
    : null

  const toX = toDev ? toDev.x : INTERNET.x
  const toY = toDev ? toDev.y : INTERNET.y

  const p: Particle = {
    id: event.id,
    fromX: fromDev.x, fromY: fromDev.y,
    toX, toY,
    progress: 0,
    phase: 'out',
    success: event.success,
  }
  particles.value.push(p)
  startRaf()
}, { deep: true })

const DURATION_SUCCESS = 600  // ms 往路
const DURATION_RETURN  = 500  // ms 復路
const DURATION_FAIL    = 400  // ms 失敗時（途中で止まる）

function startRaf() {
  if (rafId !== null) return
  let last: number | null = null

  function tick(now: number) {
    if (last === null) last = now
    const dt = now - last
    last = now

    for (const p of particles.value) {
      if (p.phase === 'done') continue

      if (p.phase === 'out') {
        const dur = p.success ? DURATION_SUCCESS : DURATION_FAIL
        p.progress += dt / dur
        if (p.progress >= 1) {
          if (p.success) {
            // 往路完了 → 復路へ
            p.phase = 'return'
            p.progress = 0
          } else {
            p.phase = 'done'
          }
        }
      } else if (p.phase === 'return') {
        p.progress += dt / DURATION_RETURN
        if (p.progress >= 1) p.phase = 'done'
      }
    }

    // 完了したパーティクルを遅延削除
    particles.value = particles.value.filter(p => p.phase !== 'done')

    if (particles.value.length > 0) {
      rafId = requestAnimationFrame(tick)
    } else {
      rafId = null
    }
  }
  rafId = requestAnimationFrame(tick)
}

function particlePos(p: Particle) {
  if (p.phase === 'out') {
    const stopAt = p.success ? 1.0 : 0.4  // 失敗時は途中で止まる
    const t = p.progress * stopAt
    return { x: lerp(p.fromX, p.toX, t), y: lerp(p.fromY, p.toY, t) }
  } else {
    return { x: lerp(p.toX, p.fromX, p.progress), y: lerp(p.toY, p.fromY, p.progress) }
  }
}

function particleOpacity(p: Particle) {
  if (!p.success && p.phase === 'out') {
    // 失敗: 後半でフェードアウト
    return p.progress < 0.5 ? 1 : 1 - (p.progress - 0.5) * 2
  }
  if (p.phase === 'return' && p.progress > 0.7) {
    // 復路の後半でフェードアウト
    return 1 - (p.progress - 0.7) / 0.3
  }
  return 1
}

onUnmounted(() => {
  svgEl.value?.removeEventListener('wheel', onSvgWheel)
  if (rafId !== null) cancelAnimationFrame(rafId)
})
</script>

<template>
  <main class="flex-1 relative overflow-hidden bg-canvas-bg">
    <svg
      ref="svgEl"
      class="w-full h-full"
      xmlns="http://www.w3.org/2000/svg"
      :viewBox="viewBox"
      :style="{ touchAction: 'none', cursor: isPanning ? 'grabbing' : 'default' }"
      @pointerdown="onSvgPointerdown"
      @pointermove="onSvgPointermove"
      @pointerup="onSvgPointerup"
    >
      <!-- グリッド背景 -->
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" stroke-width="0.5"/>
        </pattern>
        <!-- パーティクルのグロー -->
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />

      <!-- VLANゾーン（リンクより後ろ、背景として描画） -->
      <g class="vlan-zones">
        <g v-for="zone in vlanZones" :key="zone.vlan.id">
          <rect
            :x="zone.x" :y="zone.y"
            :width="zone.width" :height="zone.height"
            rx="16"
            :fill="zone.vlan.color"
            :stroke="zone.vlan.strokeColor"
            stroke-width="1.5"
            stroke-dasharray="6 4"
          />
          <text
            :x="zone.x + 12" :y="zone.y + 20"
            font-size="11" font-weight="600"
            :fill="zone.vlan.strokeColor"
            font-family="monospace"
          >VLAN {{ zone.vlan.id }} — {{ zone.vlan.name }}</text>
        </g>
      </g>

      <!-- インターネットノード（常設） -->
      <g :transform="`translate(${INTERNET.x}, ${INTERNET.y})`">
        <circle r="28" fill="#0f172a" stroke="#334155" stroke-width="1.5" stroke-dasharray="4 3"/>
        <text text-anchor="middle" dominant-baseline="central" font-size="20" y="-2">🌐</text>
        <text text-anchor="middle" y="42" font-size="10" fill="#475569" font-family="monospace">Internet</text>
      </g>

      <!-- リンク -->
      <g>
        <line
          v-for="link in linkPaths"
          :key="link!.id"
          :x1="link!.x1" :y1="link!.y1"
          :x2="link!.x2" :y2="link!.y2"
          stroke="#334155"
          stroke-width="2"
          stroke-linecap="round"
        />
      </g>

      <!-- STP blocking リンク（橙色破線でオーバーレイ） -->
      <g>
        <line
          v-for="bl in blockingLinks"
          :key="'stp-' + bl.id"
          :x1="bl.x1" :y1="bl.y1" :x2="bl.x2" :y2="bl.y2"
          stroke="#f97316"
          stroke-width="3"
          stroke-dasharray="8 5"
          opacity="0.85"
        />
        <text
          v-for="bl in blockingLinks"
          :key="'stp-label-' + bl.id"
          :x="(bl.x1 + bl.x2) / 2"
          :y="(bl.y1 + bl.y2) / 2 - 8"
          text-anchor="middle"
          font-size="10"
          fill="#f97316"
          font-family="monospace"
        >BLOCKING</text>
      </g>

      <!-- VRRP VIP ラベル -->
      <g>
        <g v-for="vl in vrrpLabels" :key="vl.vip" :transform="`translate(${vl.x}, ${vl.y})`">
          <rect x="-38" y="-12" width="76" height="22" rx="6" fill="#7c3aed44" stroke="#7c3aed" stroke-width="1"/>
          <text text-anchor="middle" y="4" font-size="10" fill="#c4b5fd" font-family="monospace">
            👑 VIP: {{ vl.vip }}
          </text>
        </g>
      </g>

      <!-- LB ファンアウト線 -->
      <g>
        <line
          v-for="(f, i) in lbFanouts"
          :key="'lb-fan-' + i"
          :x1="f.x1" :y1="f.y1" :x2="f.x2" :y2="f.y2"
          stroke="#06b6d4"
          stroke-width="1.5"
          stroke-dasharray="5 3"
          opacity="0.7"
        />
      </g>

      <!-- デバイス -->
      <g
        v-for="device in store.devices"
        :key="device.id"
        :transform="`translate(${device.x}, ${device.y})`"
        style="cursor: grab"
        @pointerdown="onDevicePointerdown($event, device.id)"
      >
        <!-- 外側グロー（ホバー用） -->
        <circle r="36" fill="transparent" stroke="transparent" class="device-hover-ring"/>
        <!-- デバイス本体 -->
        <circle
          r="32"
          :fill="deviceColor[device.type] + '22'"
          :stroke="deviceColor[device.type]"
          stroke-width="2"
        />
        <!-- アイコン -->
        <text text-anchor="middle" dominant-baseline="central" font-size="22" y="-2">
          {{ deviceIcon[device.type] }}
        </text>
        <!-- IP表示 -->
        <text
          v-if="device.interfaces[0]?.ip"
          text-anchor="middle"
          y="18"
          font-size="9"
          fill="#94a3b8"
          font-family="monospace"
        >{{ device.interfaces[0].ip }}</text>
        <!-- デバイス名 -->
        <text
          text-anchor="middle"
          y="50"
          font-size="12"
          font-weight="600"
          :fill="deviceColor[device.type]"
          font-family="monospace"
        >{{ device.name }}</text>
      </g>

      <!-- ping パーティクル -->
      <g>
        <circle
          v-for="p in particles"
          :key="p.id"
          :cx="particlePos(p).x"
          :cy="particlePos(p).y"
          r="6"
          :fill="p.success ? '#22c55e' : '#ef4444'"
          :opacity="particleOpacity(p)"
          filter="url(#glow)"
        />
      </g>
    </svg>

    <!-- 空状態 -->
    <div
      v-if="store.devices.length === 0"
      class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
    >
      <p class="text-slate-600 text-sm">デバイスがまだありません</p>
      <p class="text-slate-700 text-xs mt-1">
        ターミナルで <span class="font-mono text-slate-500">add router R1</span> を試してみましょう
      </p>
    </div>

    <!-- キャンバスリセットボタン（左上） -->
    <div class="absolute top-3 left-3">
      <button
        @click="store.reset()"
        class="text-xs text-red-400 hover:text-red-200 bg-slate-900/80 hover:bg-red-900/60 border border-red-800/50 hover:border-red-600 px-3 py-1.5 rounded transition-colors"
        title="キャンバス上の全デバイス・設定を消去"
      >
        🗑 キャンバスをリセット
      </button>
    </div>

    <!-- ズームコントロール（右下） -->
    <div class="absolute bottom-3 right-3 flex items-center gap-1">
      <button
        @click="zoomOut"
        class="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white bg-slate-900/80 hover:bg-slate-800 rounded transition-colors text-base leading-none"
        title="ズームアウト"
      >−</button>
      <span class="text-xs text-slate-400 font-mono bg-slate-900/80 px-2 py-1 rounded min-w-[52px] text-center">
        {{ zoomLevel }}%
      </span>
      <button
        @click="zoomIn"
        class="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white bg-slate-900/80 hover:bg-slate-800 rounded transition-colors text-base leading-none"
        title="ズームイン"
      >+</button>
      <button
        @click="resetView"
        class="text-xs text-slate-500 hover:text-slate-200 bg-slate-900/80 hover:bg-slate-800 px-2 py-1 rounded transition-colors ml-1"
        title="ビューをリセット (100%)"
      >⊡</button>
    </div>
  </main>
</template>

<style scoped>
.device-hover-ring {
  transition: stroke 0.15s, fill 0.15s;
}
g:has(.device-hover-ring):hover .device-hover-ring {
  stroke: #475569;
  stroke-width: 1;
  fill: #ffffff08;
}
</style>
