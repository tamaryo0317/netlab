import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface OutputLine {
  id: string
  text: string
  type: 'success' | 'error' | 'info' | 'command' | 'system'
}

export const useTerminalStore = defineStore('terminal', () => {
  const history = ref<string[]>([])
  const historyIndex = ref(-1)
  const output = ref<OutputLine[]>([])
  const activePlugin = ref<'linux' | 'cisco' | 'windows'>('linux')

  function pushCommand(cmd: string) {
    if (cmd.trim() && (history.value.length === 0 || history.value[history.value.length - 1] !== cmd)) {
      history.value.push(cmd)
    }
    historyIndex.value = -1
  }

  function navigateHistory(direction: 'up' | 'down'): string {
    if (history.value.length === 0) return ''
    if (direction === 'up') {
      historyIndex.value = historyIndex.value === -1
        ? history.value.length - 1
        : Math.max(0, historyIndex.value - 1)
    } else {
      historyIndex.value = historyIndex.value === -1
        ? -1
        : historyIndex.value + 1 >= history.value.length
          ? -1
          : historyIndex.value + 1
    }
    return historyIndex.value === -1 ? '' : history.value[historyIndex.value]
  }

  function addOutput(text: string, type: OutputLine['type'] = 'info') {
    output.value.push({
      id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      type,
    })
    // keep last 500 lines
    if (output.value.length > 500) {
      output.value.splice(0, output.value.length - 500)
    }
  }

  function clearOutput() {
    output.value = []
  }

  return {
    history,
    historyIndex,
    output,
    activePlugin,
    pushCommand,
    navigateHistory,
    addOutput,
    clearOutput,
  }
})
