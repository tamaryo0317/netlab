import type { CommandPlugin, CommandResult } from '../types'
import type { TopologyStore } from '../types'
import type { Device } from '@/stores/topology'

const PRIVATE_RE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/

function ipToInt(ip: string): number {
  return ip.split('.').reduce((acc, oct) => (acc << 8) + parseInt(oct), 0)
}

function hasDefaultRoute(deviceName: string, store: TopologyStore): boolean {
  return store.getRoutingTable(deviceName).some(
    r => r.prefix === '0.0.0.0/0' || r.prefix === 'default'
  )
}

// Find the best source device for pinging `to`.
// For external IPs: prefer a device that has a default route.
// For private IPs: prefer a device on the same subnet as `to`.
function findSource(to: string, store: TopologyStore): { device: Device | undefined, reachable: boolean } {
  const isPrivate = PRIVATE_RE.test(to)

  if (!isPrivate) {
    // External IP: any device with a default route can reach it
    const withRoute = store.devices.find(d => hasDefaultRoute(d.name, store))
    if (withRoute) return { device: withRoute, reachable: true }
    // Fallback: first device with an IP, but unreachable
    const fallback = store.devices.find(d => d.interfaces.some(i => i.ip))
    return { device: fallback, reachable: false }
  }

  // Private IP: find device on same subnet
  for (const dev of store.devices) {
    for (const iface of dev.interfaces) {
      if (!iface.ip) continue
      const [srcIp, prefixStr] = iface.ip.split('/')
      const prefix = parseInt(prefixStr)
      const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
      const srcNet = (ipToInt(srcIp) & mask) >>> 0
      const dstNet = (ipToInt(to) & mask) >>> 0
      if (srcNet === dstNet) return { device: dev, reachable: true }
    }
  }

  // No same-subnet device: check if any device has a default route
  const withRoute = store.devices.find(d => hasDefaultRoute(d.name, store))
  if (withRoute) return { device: withRoute, reachable: true }

  const fallback = store.devices.find(d => d.interfaces.some(i => i.ip))
  return { device: fallback, reachable: false }
}

export const linuxPlugin: CommandPlugin = {
  name: 'linux',
  label: 'Linux / iproute2',
  commands: [
    // help
    {
      pattern: /^help$/,
      hint: 'help',
      description: 'コマンド一覧を表示',
      execute: (_match, _store): CommandResult => ({
        success: true,
        type: 'info',
        output: `
═══════════════════════════════════════════
  NetLab コマンド一覧 (Linux/iproute2)
═══════════════════════════════════════════

【構築コマンド】
  add router <name>           ルーターを追加
  add switch <name>           スイッチを追加
  add pc <name>               PCを追加
  add server <name>           サーバーを追加
  connect <A> <B>             2台を接続
  show topology               トポロジーを表示

【IP設定コマンド】
  ip addr add <CIDR> dev <device>   IPアドレスを設定
  ip addr show [device]             IPアドレスを表示
  ip link set <device> up/down      インターフェースを有効/無効
  ip link show [device]             インターフェース状態を表示
  ip route add <prefix> via <gw>    スタティックルートを追加
  ip route add default via <gw>     デフォルトルートを設定
  ip route show                     ルーティングテーブルを表示
  ping <ip>                         疎通確認

【VLANコマンド】
  vlan add <id> dev <switch>              VLANを作成
  bridge vlan add dev <port> vid <id>    ポートをVLANに割り当て
  show vlan                              VLAN一覧を表示

【その他】
  clear     ターミナルをクリア
  reset     全設定をリセット
  help      このヘルプを表示
`.trim(),
      }),
    },

    // clear
    {
      pattern: /^clear$/,
      hint: 'clear',
      description: 'ターミナル出力をクリア',
      execute: (_match, _store): CommandResult => ({
        success: true,
        output: '__CLEAR__',
        type: 'info',
      }),
    },

    // reset
    {
      pattern: /^reset$/,
      hint: 'reset',
      description: '全設定をリセット',
      execute: (_match, store): CommandResult => {
        store.reset()
        return {
          success: true,
          output: 'トポロジーをリセットしました。',
          type: 'success',
        }
      },
    },

    // add <type> <name>
    {
      pattern: /^add\s+(router|switch|pc|server)\s+(\S+)$/i,
      hint: 'add <router|switch|pc|server> <name>',
      description: 'デバイスを追加',
      execute: (match, store): CommandResult => {
        const type = match[1].toLowerCase() as 'router' | 'switch' | 'pc' | 'server'
        const name = match[2]
        const device = store.addDevice(type, name)
        if (!device) {
          return {
            success: false,
            output: `エラー: "${name}" はすでに存在します。\n💡 別の名前を使用してください。`,
            type: 'error',
          }
        }
        const typeLabel: Record<string, string> = {
          router: 'ルーター',
          switch: 'スイッチ',
          pc: 'PC',
          server: 'サーバー',
        }
        return {
          success: true,
          output: `✅ ${typeLabel[type]} "${name}" をキャンバスに追加しました。`,
          type: 'success',
        }
      },
    },

    // connect <A> <B>
    {
      pattern: /^connect\s+(\S+)\s+(\S+)$/i,
      hint: 'connect <deviceA> <deviceB>',
      description: '2台のデバイスをケーブルで接続',
      execute: (match, store): CommandResult => {
        const nameA = match[1]
        const nameB = match[2]
        if (!store.deviceByName(nameA)) {
          return {
            success: false,
            output: `エラー: デバイス "${nameA}" が存在しません。\n💡 "add" コマンドでデバイスを追加してください。`,
            type: 'error',
          }
        }
        if (!store.deviceByName(nameB)) {
          return {
            success: false,
            output: `エラー: デバイス "${nameB}" が存在しません。\n💡 "add" コマンドでデバイスを追加してください。`,
            type: 'error',
          }
        }
        const link = store.connectDevices(nameA, nameB)
        if (!link) {
          return {
            success: false,
            output: `エラー: "${nameA}" と "${nameB}" はすでに接続されています。`,
            type: 'error',
          }
        }
        return {
          success: true,
          output: `✅ ${nameA} ↔ ${nameB} を接続しました。`,
          type: 'success',
        }
      },
    },

    // show topology
    {
      pattern: /^show\s+topology$/i,
      hint: 'show topology',
      description: 'トポロジーを表示',
      execute: (_match, store): CommandResult => {
        if (store.devices.length === 0) {
          return {
            success: true,
            output: 'デバイスがありません。"add" コマンドでデバイスを追加してください。',
            type: 'info',
          }
        }
        const lines: string[] = ['【デバイス一覧】']
        for (const d of store.devices) {
          const ips = d.interfaces.filter(i => i.ip).map(i => `${i.name}: ${i.ip}`)
          lines.push(`  ${d.type.toUpperCase().padEnd(8)} ${d.name}${ips.length ? ' (' + ips.join(', ') + ')' : ''}`)
        }
        lines.push('')
        lines.push('【接続一覧】')
        if (store.links.length === 0) {
          lines.push('  接続なし')
        }
        for (const l of store.links) {
          const a = store.deviceById(l.from)
          const b = store.deviceById(l.to)
          if (a && b) lines.push(`  ${a.name} ↔ ${b.name}`)
        }
        return {
          success: true,
          output: lines.join('\n'),
          type: 'info',
        }
      },
    },

    // ip addr add <cidr> dev <device>
    {
      pattern: /^ip\s+addr\s+add\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'ip addr add <CIDR> dev <device>',
      description: 'IPアドレスを設定',
      execute: (match, store): CommandResult => {
        const cidr = match[1]
        const deviceName = match[2]
        // validate CIDR roughly
        if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\/\d{1,2}$/.test(cidr)) {
          return {
            success: false,
            output: `エラー: "${cidr}" は正しいCIDR表記ではありません。\n💡 例: 192.168.1.1/24`,
            type: 'error',
          }
        }
        if (!store.deviceByName(deviceName)) {
          return {
            success: false,
            output: `エラー: デバイス "${deviceName}" が存在しません。`,
            type: 'error',
          }
        }
        store.setIpAddress(deviceName, 'eth0', cidr)
        return {
          success: true,
          output: `✅ ${deviceName}/eth0 に ${cidr} を設定しました。`,
          type: 'success',
        }
      },
    },

    // ip addr show [device]
    {
      pattern: /^ip\s+addr\s+show(?:\s+(\S+))?$/i,
      hint: 'ip addr show [device]',
      description: 'IPアドレス一覧を表示',
      execute: (match, store): CommandResult => {
        const filterName = match[1]
        const devs = filterName
          ? store.devices.filter(d => d.name === filterName)
          : store.devices

        if (devs.length === 0) {
          return {
            success: true,
            output: filterName ? `デバイス "${filterName}" が見つかりません。` : 'デバイスがありません。',
            type: 'info',
          }
        }

        const lines: string[] = []
        for (const dev of devs) {
          lines.push(`${dev.name} (${dev.type}):`)
          for (const iface of dev.interfaces) {
            lines.push(`  ${iface.name}: ${iface.ip ?? '(未設定)'} [${iface.up ? 'UP' : 'DOWN'}]`)
          }
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // ip link set <device> up|down
    {
      pattern: /^ip\s+link\s+set\s+(\S+)\s+(up|down)$/i,
      hint: 'ip link set <device> up|down',
      description: 'インターフェースを有効/無効化',
      execute: (match, store): CommandResult => {
        const deviceName = match[1]
        const state = match[2].toLowerCase()
        if (!store.deviceByName(deviceName)) {
          return {
            success: false,
            output: `エラー: デバイス "${deviceName}" が存在しません。`,
            type: 'error',
          }
        }
        store.setInterfaceUp(deviceName, 'eth0', state === 'up')
        return {
          success: true,
          output: `✅ ${deviceName}/eth0 を ${state === 'up' ? '有効' : '無効'} にしました。`,
          type: 'success',
        }
      },
    },

    // ip link show [device]
    {
      pattern: /^ip\s+link\s+show(?:\s+(\S+))?$/i,
      hint: 'ip link show [device]',
      description: 'インターフェース状態を表示',
      execute: (match, store): CommandResult => {
        const filterName = match[1]
        const devs = filterName
          ? store.devices.filter(d => d.name === filterName)
          : store.devices

        const lines: string[] = []
        for (const dev of devs) {
          for (const iface of dev.interfaces) {
            lines.push(`${dev.name}/${iface.name}: ${iface.up ? '<UP>' : '<DOWN>'} ${iface.ip ? `inet ${iface.ip}` : ''}`)
          }
        }
        return {
          success: true,
          output: lines.length ? lines.join('\n') : 'デバイスがありません。',
          type: 'info',
        }
      },
    },

    // ip route add default via <gw> [dev <device>]
    {
      pattern: /^ip\s+route\s+add\s+default\s+via\s+(\S+)(?:\s+dev\s+(\S+))?$/i,
      hint: 'ip route add default via <gateway> [dev <device>]',
      description: 'デフォルトルートを設定',
      execute: (match, store): CommandResult => {
        const gw = match[1]
        const devName = match[2]
        const targetDevice = devName ? store.deviceByName(devName) : store.devices[0]
        if (!targetDevice) {
          return {
            success: false,
            output: devName
              ? `エラー: デバイス "${devName}" が存在しません。`
              : 'エラー: デバイスが存在しません。まず "add" でデバイスを追加してください。',
            type: 'error',
          }
        }
        store.addRoute(targetDevice.name, { prefix: '0.0.0.0/0', via: gw, metric: 0 })
        return {
          success: true,
          output: `✅ ${targetDevice.name} にデフォルトルート (via ${gw}) を設定しました。`,
          type: 'success',
        }
      },
    },

    // ip route add <prefix> via <gw> [dev <device>]
    {
      pattern: /^ip\s+route\s+add\s+(\S+)\s+via\s+(\S+)(?:\s+dev\s+(\S+))?$/i,
      hint: 'ip route add <prefix> via <gateway> [dev <device>]',
      description: 'スタティックルートを追加',
      execute: (match, store): CommandResult => {
        const prefix = match[1]
        const gw = match[2]
        const devName = match[3]
        const targetDevice = devName ? store.deviceByName(devName) : store.devices[0]
        if (!targetDevice) {
          return {
            success: false,
            output: devName
              ? `エラー: デバイス "${devName}" が存在しません。`
              : 'エラー: デバイスが存在しません。',
            type: 'error',
          }
        }
        store.addRoute(targetDevice.name, { prefix, via: gw, metric: 0 })
        return {
          success: true,
          output: `✅ ${targetDevice.name} にルート (${prefix} via ${gw}) を追加しました。`,
          type: 'success',
        }
      },
    },

    // ip route show
    {
      pattern: /^ip\s+route\s+show(?:\s+(\S+))?$/i,
      hint: 'ip route show [device]',
      description: 'ルーティングテーブルを表示',
      execute: (match, store): CommandResult => {
        const devName = match[1]
        const lines: string[] = []
        const devs = devName ? store.devices.filter(d => d.name === devName) : store.devices
        for (const dev of devs) {
          const routes = store.getRoutingTable(dev.name)
          if (routes.length) {
            if (!devName) lines.push(`[${dev.name}]`)
            for (const r of routes) {
              lines.push(`  ${r.prefix} via ${r.via ?? '—'}${r.dev ? ' dev ' + r.dev : ''}`)
            }
          }
        }
        return {
          success: true,
          output: lines.length ? lines.join('\n') : 'ルーティングテーブルは空です。',
          type: 'info',
        }
      },
    },

    // vlan add <id> dev <switch>
    {
      pattern: /^vlan\s+add\s+(\d+)\s+dev\s+(\S+)$/i,
      hint: 'vlan add <id> dev <switch>',
      description: 'VLANを作成してスイッチに割り当て',
      execute: (match, store): CommandResult => {
        const vlanId = parseInt(match[1])
        const switchName = match[2]
        if (!store.deviceByName(switchName)) {
          return {
            success: false,
            output: `エラー: デバイス "${switchName}" が存在しません。\n💡 "add switch <名前>" でスイッチを追加してください。`,
            type: 'error',
          }
        }
        const vlanName = `VLAN${vlanId}`
        const created = store.addVlan(vlanId, vlanName)
        if (!created) {
          return {
            success: false,
            output: `エラー: VLAN ${vlanId} はすでに存在します。\n💡 "show vlan" で現在のVLAN一覧を確認してください。`,
            type: 'error',
          }
        }
        store.setPortVlan(switchName, 'vlan', vlanId)
        return {
          success: true,
          output: `✅ VLAN ${vlanId} (${vlanName}) を作成し ${switchName} に割り当てました。`,
          type: 'success',
        }
      },
    },

    // bridge vlan add dev <port> vid <id>
    {
      pattern: /^bridge\s+vlan\s+add\s+dev\s+(\S+)\s+vid\s+(\d+)$/i,
      hint: 'bridge vlan add dev <port> vid <id>',
      description: 'ポートをVLANに割り当て',
      execute: (match, store): CommandResult => {
        const portName = match[1]
        const vlanId = parseInt(match[2])
        if (!store.deviceByName(portName)) {
          return {
            success: false,
            output: `エラー: デバイス "${portName}" が存在しません。\n💡 "add" コマンドでデバイスを追加してください。`,
            type: 'error',
          }
        }
        if (!store.vlans[vlanId]) {
          return {
            success: false,
            output: `エラー: VLAN ${vlanId} が存在しません。\n💡 先に "vlan add ${vlanId} dev <スイッチ名>" でVLANを作成してください。`,
            type: 'error',
          }
        }
        store.setPortVlan(portName, 'eth0', vlanId)
        return {
          success: true,
          output: `✅ ${portName}/eth0 を VLAN ${vlanId} に割り当てました。`,
          type: 'success',
        }
      },
    },

    // ip link set <device> type vlan id <id>  (サブインターフェース設定)
    {
      pattern: /^ip\s+link\s+set\s+(\S+)\s+type\s+vlan\s+id\s+(\d+)$/i,
      hint: 'ip link set <device> type vlan id <id>',
      description: 'サブインターフェースにVLAN IDを設定',
      execute: (match, store): CommandResult => {
        const deviceName = match[1]
        const vlanId = parseInt(match[2])
        if (!store.deviceByName(deviceName)) {
          return {
            success: false,
            output: `エラー: デバイス "${deviceName}" が存在しません。`,
            type: 'error',
          }
        }
        if (!store.vlans[vlanId]) {
          return {
            success: false,
            output: `エラー: VLAN ${vlanId} が存在しません。\n💡 先に "vlan add ${vlanId} dev <スイッチ名>" でVLANを作成してください。`,
            type: 'error',
          }
        }
        store.setPortVlan(deviceName, 'eth0', vlanId)
        return {
          success: true,
          output: `✅ ${deviceName}/eth0 に VLAN ID ${vlanId} を設定しました（Router-on-a-Stick用サブインターフェース）。`,
          type: 'success',
        }
      },
    },

    // show vlan
    {
      pattern: /^show\s+vlan$/i,
      hint: 'show vlan',
      description: 'VLAN一覧を表示',
      execute: (_match, store): CommandResult => {
        const vlanEntries = Object.values(store.vlans)
        if (vlanEntries.length === 0) {
          return {
            success: true,
            output: 'VLANが存在しません。\n💡 "vlan add <id> dev <スイッチ名>" でVLANを作成してください。',
            type: 'info',
          }
        }
        const lines: string[] = ['【VLAN一覧】']
        for (const vlan of vlanEntries) {
          const members = store.getVlanMembers(vlan.id)
          const memberNames = members.map(d => d.name).join(', ') || '(なし)'
          lines.push(`  VLAN ${String(vlan.id).padEnd(4)} ${vlan.name.padEnd(10)} メンバー: ${memberNames}`)
        }
        return {
          success: true,
          output: lines.join('\n'),
          type: 'info',
        }
      },
    },

    // ping <ip>
    {
      pattern: /^ping\s+(\S+)$/i,
      hint: 'ping <ip>',
      description: '疎通確認（パケットアニメーション付き）',
      execute: (match, store): CommandResult => {
        const target = match[1]
        const { device: source, reachable } = findSource(target, store)

        if (!source) {
          return {
            success: false,
            output: `エラー: IPアドレスが設定されたデバイスがありません。\n💡 "ip addr add" でIPを設定してください。`,
            type: 'error',
          }
        }

        // 宛先デバイスをキャンバス上で探す（プライベートIPの場合）
        const toDevice = store.devices.find(d =>
          d.interfaces.some(i => i.ip?.split('/')[0] === target)
        )

        if (reachable) {
          return {
            success: true,
            output: `PING ${target} (${source.name} から):\n64 bytes from ${target}: icmp_seq=1 ttl=64 time=1.2 ms\n64 bytes from ${target}: icmp_seq=2 ttl=64 time=0.8 ms\n64 bytes from ${target}: icmp_seq=3 ttl=64 time=1.0 ms\n\n✅ ${target} への疎通確認成功！`,
            type: 'success',
            animation: {
              kind: 'ping',
              fromDeviceId: source.id,
              toDeviceId: toDevice?.id,
              targetIp: target,
              success: true,
            },
          }
        } else {
          const isExternal = !PRIVATE_RE.test(target)
          const hint = isExternal
            ? `💡 外部IPへのpingには "ip route add default via <GW-IP> dev <device>" でデフォルトルートを設定してください。`
            : `💡 IPアドレスとルーティングの設定を確認してください。`
          return {
            success: false,
            output: `PING ${target}:\nFrom ${source.name}: Destination Host Unreachable\n\n❌ ${target} への疎通確認失敗。\n${hint}`,
            type: 'error',
            animation: {
              kind: 'ping',
              fromDeviceId: source.id,
              toDeviceId: toDevice?.id,
              targetIp: target,
              success: false,
            },
          }
        }
      },
    },
  ],
}
