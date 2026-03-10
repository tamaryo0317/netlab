import type { useTopologyStore } from '@/stores/topology'

export type TopologyStore = ReturnType<typeof useTopologyStore>

export interface CommandPlugin {
  name: string
  label: string
  commands: CommandDef[]
}

export interface CommandDef {
  pattern: RegExp
  execute: (_args: RegExpMatchArray, _store: TopologyStore) => CommandResult
  hint: string
  description: string
}

export interface PingAnimationEvent {
  kind: 'ping'
  fromDeviceId: string
  toDeviceId?: string   // undefined = 外部IP
  targetIp: string
  success: boolean
}

export interface CommandResult {
  success: boolean
  output: string
  type: 'success' | 'error' | 'info'
  animation?: PingAnimationEvent
}
