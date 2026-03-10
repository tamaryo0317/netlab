import type { CommandPlugin, CommandResult } from './types'
import type { TopologyStore } from './types'
import { linuxPlugin } from './plugins/linux'

// デバイス名が来るべきコンテキストかどうかを判定するパターン
const DEVICE_ARG_PATTERNS = [
  /^connect\s+\S+\s+(\S*)$/,          // connect A <ここ>
  /^connect\s+(\S*)$/,                  // connect <ここ>
  /^ip\s+addr\s+add\s+\S+\s+dev\s+(\S*)$/,  // ip addr add x.x.x.x/x dev <ここ>
  /^ip\s+addr\s+show\s+(\S*)$/,        // ip addr show <ここ>
  /^ip\s+link\s+set\s+(\S*)$/,         // ip link set <ここ>
  /^ip\s+link\s+show\s+(\S*)$/,        // ip link show <ここ>
  /^ip\s+route\s+show\s+(\S*)$/,       // ip route show <ここ>
  /^ip\s+route\s+add\s+\S+\s+via\s+\S+\s+dev\s+(\S*)$/, // ip route add ... dev <ここ>
  /^ip\s+route\s+add\s+default\s+via\s+\S+\s+dev\s+(\S*)$/, // ip route add default via x dev <ここ>
  /^iptables\s+-L\s+(\S*)$/,             // iptables -L <device>
  /^iptables\s+.*dev\s+(\S*)$/,          // iptables ... dev <device>
  /^ip\s+neigh\s+show\s+(\S*)$/,        // ip neigh show <device>
]

export class CLIEngine {
  private plugins: CommandPlugin[]
  private activePlugin: CommandPlugin
  private topologyStore: TopologyStore

  constructor(topologyStore: TopologyStore) {
    this.topologyStore = topologyStore
    this.plugins = [linuxPlugin]
    this.activePlugin = linuxPlugin
  }

  execute(input: string): CommandResult {
    const trimmed = input.trim()
    if (!trimmed) {
      return { success: true, output: '', type: 'info' }
    }

    for (const cmd of this.activePlugin.commands) {
      const match = trimmed.match(cmd.pattern)
      if (match) {
        return cmd.execute(match, this.topologyStore)
      }
    }

    return {
      success: false,
      output: `コマンドが見つかりません: "${trimmed}"\n💡 "help" でコマンド一覧を確認してください。`,
      type: 'error',
    }
  }

  getCompletions(partial: string): string[] {
    if (!partial) return []

    // デバイス名補完が必要なコンテキストかチェック
    for (const pattern of DEVICE_ARG_PATTERNS) {
      const m = partial.match(pattern)
      if (m !== null) {
        const prefix = m[1] ?? ''
        return this.topologyStore.devices
          .map(d => d.name)
          .filter(name => name.toLowerCase().startsWith(prefix.toLowerCase()))
          .map(name => partial.slice(0, partial.length - prefix.length) + name)
      }
    }

    // コマンドヒントの前方一致
    const completions: string[] = []
    for (const cmd of this.activePlugin.commands) {
      if (cmd.hint.startsWith(partial)) {
        completions.push(cmd.hint)
      }
    }
    return completions
  }

  setPlugin(name: string) {
    const plugin = this.plugins.find(p => p.name === name)
    if (plugin) this.activePlugin = plugin
  }
}
