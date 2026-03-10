<script setup lang="ts">
import { ref, nextTick, watch, onMounted, onUnmounted } from 'vue'
import { useTerminalStore } from '@/stores/terminal'
import { useTopologyStore } from '@/stores/topology'
import { useLessonStore } from '@/stores/lesson'
import { CLIEngine } from '@/cli/engine'

const terminalStore = useTerminalStore()
const topologyStore = useTopologyStore()
const lessonStore = useLessonStore()

const input = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const outputEl = ref<HTMLDivElement | null>(null)

const engine = new CLIEngine(topologyStore)

// ── リサイズ ──────────────────────────────────────────────
const MIN_HEIGHT = 80   // 入力バーだけ見える最小値
const MAX_HEIGHT = 700  // 大きすぎないよう上限
const terminalHeight = ref(208) // h-52 相当の初期値

let dragStartY = 0
let dragStartHeight = 0
let dragging = false

function onHandleMousedown(e: MouseEvent) {
  dragging = true
  dragStartY = e.clientY
  dragStartHeight = terminalHeight.value
  document.body.style.cursor = 'row-resize'
  document.body.style.userSelect = 'none'
}

function onMousemove(e: MouseEvent) {
  if (!dragging) return
  const delta = dragStartY - e.clientY // 上にドラッグ → 高さ増加
  const next = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, dragStartHeight + delta))
  terminalHeight.value = next
}

function onMouseup() {
  if (!dragging) return
  dragging = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
}

onMounted(() => {
  window.addEventListener('mousemove', onMousemove)
  window.addEventListener('mouseup', onMouseup)
  terminalStore.addOutput('NetLab へようこそ！ "help" でコマンド一覧を表示します。', 'system')
  inputEl.value?.focus()
})

onUnmounted(() => {
  window.removeEventListener('mousemove', onMousemove)
  window.removeEventListener('mouseup', onMouseup)
})
// ──────────────────────────────────────────────────────────

// Auto-scroll to bottom on new output
watch(() => terminalStore.output.length, async () => {
  await nextTick()
  if (outputEl.value) {
    outputEl.value.scrollTop = outputEl.value.scrollHeight
  }
})

function executeCommand() {
  const cmd = input.value.trim()
  if (!cmd) return

  terminalStore.addOutput(`$ ${cmd}`, 'command')
  terminalStore.pushCommand(cmd)

  const result = engine.execute(cmd)

  if (result.output === '__CLEAR__') {
    terminalStore.clearOutput()
  } else if (result.output) {
    terminalStore.addOutput(result.output, result.type)
  }

  // ping アニメーションをキャンバスに転送
  if (result.animation?.kind === 'ping') {
    topologyStore.triggerPing({
      fromDeviceId: result.animation.fromDeviceId,
      toDeviceId:   result.animation.toDeviceId,
      targetIp:     result.animation.targetIp,
      success:      result.animation.success,
    })
  }

  checkLessonProgress(cmd, result.success)
  input.value = ''
}

function checkLessonProgress(cmd: string, success: boolean) {
  if (!success) return
  const lesson = lessonStore.currentLesson
  if (!lesson) return
  const steps = lessonStore.currentSteps

  for (let i = 0; i < lesson.steps.length; i++) {
    const step = lesson.steps[i]
    const status = steps[i]
    if (!status?.completed && step.checkCondition) {
      if (cmd.toLowerCase().includes(step.checkCondition.toLowerCase())) {
        lessonStore.completeStep(step.id)
        break
      }
    }
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    executeCommand()
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    input.value = terminalStore.navigateHistory('up')
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    input.value = terminalStore.navigateHistory('down')
  } else if (e.key === 'Tab') {
    e.preventDefault()
    const completions = engine.getCompletions(input.value)
    if (completions.length === 1) {
      input.value = completions[0]
    } else if (completions.length > 1) {
      terminalStore.addOutput(completions.join('  '), 'info')
    }
  }
}

function outputClass(type: string) {
  switch (type) {
    case 'success': return 'text-green-400'
    case 'error':   return 'text-red-400'
    case 'command': return 'text-blue-300 font-semibold'
    case 'system':  return 'text-yellow-300'
    default:        return 'text-slate-300'
  }
}
</script>

<template>
  <div
    class="bg-slate-950 border-t border-slate-700 flex flex-col shrink-0"
    :style="{ height: terminalHeight + 'px' }"
    @click="inputEl?.focus()"
  >
    <!-- リサイズハンドル -->
    <div
      class="resize-handle group flex items-center justify-center shrink-0"
      @mousedown.prevent="onHandleMousedown"
    >
      <div class="w-12 h-1 rounded-full bg-slate-700 group-hover:bg-blue-500 transition-colors" />
    </div>

    <!-- 出力エリア -->
    <div ref="outputEl" class="flex-1 overflow-y-auto px-4 py-1 font-mono text-xs space-y-0.5 min-h-0">
      <div
        v-for="line in terminalStore.output"
        :key="line.id"
        :class="['whitespace-pre-wrap break-all leading-relaxed', outputClass(line.type)]"
      >{{ line.text }}</div>
    </div>

    <!-- 入力エリア -->
    <div class="flex items-center gap-2 px-4 py-2 border-t border-slate-800 shrink-0">
      <span class="text-blue-300 font-mono text-sm shrink-0">$</span>
      <input
        ref="inputEl"
        v-model="input"
        @keydown="handleKeydown"
        type="text"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        class="flex-1 bg-transparent outline-none font-mono text-sm text-slate-100 placeholder-slate-600 caret-blue-400"
        placeholder="コマンドを入力... (help で一覧表示)"
      />
    </div>
  </div>
</template>

<style scoped>
.resize-handle {
  height: 12px;
  cursor: row-resize;
  flex-shrink: 0;
}
</style>
