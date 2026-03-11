import type { CommandPlugin, CommandResult } from '../types'
import type { TopologyStore } from '../types'
import type { Device } from '@/stores/topology'

const PRIVATE_RE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/

function ipToInt(ip: string): number {
  return ip.split('.').reduce((acc, oct) => (acc << 8) + parseInt(oct), 0)
}

function cidrContains(cidr: string, ip: string): boolean {
  const [network, prefixStr] = cidr.split('/')
  if (!prefixStr) return network === ip
  const prefix = parseInt(prefixStr)
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
  return (ipToInt(network) & mask) >>> 0 === (ipToInt(ip) & mask) >>> 0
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
  remove <name>               デバイスを削除（接続リンクも同時に削除）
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

【ACL/ファイアウォール】
  iptables -A FORWARD [-s <src>] [-d <dst>] [-p <proto>] [--dport <port>] -j ACCEPT|DROP [dev <device>]
  iptables -L [device]                   ACLルール一覧

【診断コマンド】
  traceroute <ip>                        経路追跡
  ip neigh show [device]                 ARPテーブルを表示

【冗長化コマンド (Phase 4)】
  spanning-tree enable dev <switch>          STP を有効化
  show spanning-tree                         STP 状態表示
  ip link add <bond> type bond mode 802.3ad dev <device>  ボンド作成
  ip link set <peer> master <bond> dev <device>           ボンドメンバー追加
  show bonding                               ボンドグループ表示
  ip vrrp <id> ip <vip> dev <device>        VRRP VIP 設定
  ip vrrp <id> priority <prio> dev <device> VRRP 優先度設定
  show vrrp                                  VRRP 状態表示
  ip ospf enable [area <area>] dev <device> OSPF 有効化
  ip ospf network <cidr> area <area> dev <device>  OSPF ネットワーク追加
  show ip ospf neighbor                      OSPF ネイバー表示
  show ip ospf route                         OSPF 経路表示
  ip bgp as <asn> dev <device>              BGP AS 設定
  ip bgp neighbor <ip> remote-as <asn> dev <device>  BGP ネイバー追加
  show ip bgp summary                        BGP サマリー表示
  show ip bgp                                BGP 経路表示
  lb create <device> [vip <ip>]             LB 設定
  lb vip <ip> dev <device>                  LB VIP 設定
  lb backend add <name> <ip> dev <device>   LB バックエンド追加
  show lb                                    LB 設定表示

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

    // remove <name>
    {
      pattern: /^remove\s+(\S+)$/i,
      hint: 'remove <name>',
      description: 'デバイスを削除',
      execute: (match, store): CommandResult => {
        const name = match[1]
        const removed = store.removeDevice(name)
        if (!removed) {
          return {
            success: false,
            output: `エラー: デバイス "${name}" が存在しません。\n💡 "show topology" で現在のデバイス一覧を確認してください。`,
            type: 'error',
          }
        }
        return {
          success: true,
          output: `🗑 デバイス "${name}" を削除しました（接続リンクも同時に削除）。`,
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

    // spanning-tree enable dev <switch>
    {
      pattern: /^spanning-tree\s+enable\s+dev\s+(\S+)$/i,
      hint: 'spanning-tree enable dev <switch>',
      description: 'STP を有効化',
      execute: (match, store): CommandResult => {
        const name = match[1]
        if (!store.deviceByName(name)) {
          return { success: false, output: `エラー: デバイス "${name}" が存在しません。`, type: 'error' }
        }
        const ok = store.enableStp(name)
        if (!ok) return { success: false, output: `エラー: STP の有効化に失敗しました。`, type: 'error' }
        return {
          success: true,
          output: `✅ ${name} で STP を有効化しました。ループ検出が開始されます。`,
          type: 'success',
        }
      },
    },

    // show spanning-tree
    {
      pattern: /^show\s+spanning-tree$/i,
      hint: 'show spanning-tree',
      description: 'STP 状態を表示',
      execute: (_match, store): CommandResult => {
        if (store.links.length === 0) {
          return { success: true, output: 'リンクがありません。', type: 'info' }
        }
        const lines: string[] = ['【Spanning Tree 状態】']
        for (const link of store.links) {
          const a = store.devices.find(d => d.id === link.from)
          const b = store.devices.find(d => d.id === link.to)
          if (!a || !b) continue
          const state = store.getStpState(link.id)
          const stateLabel: Record<string, string> = {
            forwarding: '✅ FORWARDING',
            blocking:   '🚫 BLOCKING  ',
            listening:  '👂 LISTENING ',
            learning:   '📚 LEARNING  ',
            disabled:   '❌ DISABLED  ',
          }
          lines.push(`  ${a.name} ↔ ${b.name}  ${stateLabel[state] ?? state}`)
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // ip link add <bond> type bond mode 802.3ad dev <device>
    {
      pattern: /^ip\s+link\s+add\s+(\S+)\s+type\s+bond(?:\s+mode\s+(\S+))?\s+dev\s+(\S+)$/i,
      hint: 'ip link add <bond> type bond mode 802.3ad dev <device>',
      description: 'ボンドインターフェースを作成',
      execute: (match, store): CommandResult => {
        const bondName  = match[1]
        const mode      = (match[2] ?? '802.3ad') as '802.3ad' | 'active-backup'
        const devName   = match[3]
        if (!store.deviceByName(devName)) {
          return { success: false, output: `エラー: デバイス "${devName}" が存在しません。`, type: 'error' }
        }
        const ok = store.createBond(devName, bondName, mode)
        if (!ok) return { success: false, output: `エラー: "${bondName}" はすでに存在します。`, type: 'error' }
        return {
          success: true,
          output: `✅ ${devName} に ${bondName} (mode: ${mode}) を作成しました。`,
          type: 'success',
        }
      },
    },

    // ip link set <peer> master <bond> dev <device>
    {
      pattern: /^ip\s+link\s+set\s+(\S+)\s+master\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'ip link set <peer> master <bond> dev <device>',
      description: 'リンクをボンドグループに追加',
      execute: (match, store): CommandResult => {
        const peerName = match[1]
        const bondName = match[2]
        const devName  = match[3]
        const ok = store.addBondMember(devName, bondName, peerName)
        if (!ok) {
          return {
            success: false,
            output: `エラー: ボンドメンバーの追加に失敗しました。\n💡 デバイス名・ボンド名・接続状態を確認してください。`,
            type: 'error',
          }
        }
        return {
          success: true,
          output: `✅ ${devName} → ${peerName} のリンクを ${bondName} に追加しました。`,
          type: 'success',
        }
      },
    },

    // show bonding
    {
      pattern: /^show\s+bonding$/i,
      hint: 'show bonding',
      description: 'ボンドグループ一覧を表示',
      execute: (_match, store): CommandResult => {
        if (store.bondGroups.length === 0) {
          return { success: true, output: 'ボンドグループがありません。', type: 'info' }
        }
        const lines: string[] = ['【Bonding グループ】']
        for (const bg of store.bondGroups) {
          lines.push(`  ${bg.deviceName}/${bg.name}  mode: ${bg.mode}  メンバー: ${bg.memberLinkIds.length} リンク`)
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // ip vrrp <id> ip <vip> dev <device>
    {
      pattern: /^ip\s+vrrp\s+(\d+)\s+ip\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'ip vrrp <id> ip <vip> dev <device>',
      description: 'VRRP グループに VIP を設定',
      execute: (match, store): CommandResult => {
        const groupId = parseInt(match[1])
        const vip     = match[2]
        const devName = match[3]
        if (!store.deviceByName(devName)) {
          return { success: false, output: `エラー: デバイス "${devName}" が存在しません。`, type: 'error' }
        }
        store.addVrrpMember(groupId, vip, devName, 100)
        return {
          success: true,
          output: `✅ ${devName} を VRRP グループ ${groupId} (VIP: ${vip}) に追加しました。`,
          type: 'success',
        }
      },
    },

    // ip vrrp <id> priority <prio> dev <device>
    {
      pattern: /^ip\s+vrrp\s+(\d+)\s+priority\s+(\d+)\s+dev\s+(\S+)$/i,
      hint: 'ip vrrp <id> priority <1-254> dev <device>',
      description: 'VRRP 優先度を設定',
      execute: (match, store): CommandResult => {
        const groupId  = parseInt(match[1])
        const priority = parseInt(match[2])
        const devName  = match[3]
        const group = store.vrrpGroups.find(g => g.id === groupId)
        if (!group) {
          return { success: false, output: `エラー: VRRP グループ ${groupId} が存在しません。先に "ip vrrp ${groupId} ip <vip> dev <device>" を実行してください。`, type: 'error' }
        }
        store.addVrrpMember(groupId, group.vip, devName, priority)
        return {
          success: true,
          output: `✅ ${devName} の VRRP ${groupId} 優先度を ${priority} に設定しました。`,
          type: 'success',
        }
      },
    },

    // show vrrp
    {
      pattern: /^show\s+vrrp$/i,
      hint: 'show vrrp',
      description: 'VRRP 状態を表示',
      execute: (_match, store): CommandResult => {
        if (store.vrrpGroups.length === 0) {
          return { success: true, output: 'VRRP グループがありません。', type: 'info' }
        }
        const lines: string[] = ['【VRRP グループ】']
        for (const g of store.vrrpGroups) {
          lines.push(`  グループ ${g.id}  VIP: ${g.vip}`)
          for (const m of g.members) {
            const role = m.isMaster ? '👑 MASTER' : '   BACKUP'
            lines.push(`    ${role}  ${m.deviceName.padEnd(10)} priority: ${m.priority}`)
          }
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // ip ospf enable [area <area>] dev <device>
    {
      pattern: /^ip\s+ospf\s+enable(?:\s+area\s+(\S+))?\s+dev\s+(\S+)$/i,
      hint: 'ip ospf enable [area <area>] dev <device>',
      description: 'OSPF を有効化',
      execute: (match, store): CommandResult => {
        const area    = match[1] ?? '0.0.0.0'
        const devName = match[2]
        if (!store.deviceByName(devName)) {
          return { success: false, output: `エラー: デバイス "${devName}" が存在しません。`, type: 'error' }
        }
        store.enableOspf(devName, area)
        const cfg = store.ospfConfigs.find(o => o.deviceName === devName)
        const neighbors = cfg?.neighborDeviceNames.join(', ') || 'なし'
        return {
          success: true,
          output: `✅ ${devName} で OSPF を有効化しました（エリア: ${area}）\n   ネイバー: ${neighbors}`,
          type: 'success',
        }
      },
    },

    // ip ospf network <cidr> area <area> dev <device>
    {
      pattern: /^ip\s+ospf\s+network\s+(\S+)\s+area\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'ip ospf network <cidr> area <area> dev <device>',
      description: 'OSPF にネットワークを追加',
      execute: (match, store): CommandResult => {
        const network = match[1]
        const area    = match[2]
        const devName = match[3]
        if (!store.ospfConfigs.find(o => o.deviceName === devName)) {
          store.enableOspf(devName, area)
        }
        store.addOspfNetwork(devName, network)
        return {
          success: true,
          output: `✅ ${devName} に OSPF ネットワーク ${network} (エリア ${area}) を追加しました。`,
          type: 'success',
        }
      },
    },

    // show ip ospf neighbor
    {
      pattern: /^show\s+ip\s+ospf\s+neighbor$/i,
      hint: 'show ip ospf neighbor',
      description: 'OSPF ネイバーを表示',
      execute: (_match, store): CommandResult => {
        if (store.ospfConfigs.length === 0) {
          return { success: true, output: 'OSPF が設定されていません。', type: 'info' }
        }
        const lines: string[] = ['【OSPF ネイバーテーブル】', '  Neighbor ID    State      Device']
        for (const cfg of store.ospfConfigs) {
          for (const nb of cfg.neighborDeviceNames) {
            const nbDevice = store.devices.find(d => d.name === nb)
            const nbIp = nbDevice?.interfaces[0]?.ip?.split('/')[0] ?? '?'
            lines.push(`  ${nbIp.padEnd(15)} FULL/DR    ${cfg.deviceName} ↔ ${nb}`)
          }
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // show ip ospf route
    {
      pattern: /^show\s+ip\s+ospf\s+route$/i,
      hint: 'show ip ospf route',
      description: 'OSPF 経路テーブルを表示',
      execute: (_match, store): CommandResult => {
        if (store.ospfConfigs.length === 0) {
          return { success: true, output: 'OSPF が設定されていません。', type: 'info' }
        }
        const lines: string[] = ['【OSPF 経路テーブル】']
        for (const cfg of store.ospfConfigs) {
          if (cfg.networks.length === 0) continue
          lines.push(`  [${cfg.deviceName}]`)
          for (const net of cfg.networks) {
            lines.push(`    O  ${net}  [110/1] via OSPF area ${cfg.area}`)
          }
        }
        return { success: true, output: lines.length > 1 ? lines.join('\n') : 'OSPF 経路がありません。', type: 'info' }
      },
    },

    // ip bgp as <asn> dev <device>
    {
      pattern: /^ip\s+bgp\s+as\s+(\d+)\s+dev\s+(\S+)$/i,
      hint: 'ip bgp as <asn> dev <device>',
      description: 'BGP AS 番号を設定',
      execute: (match, store): CommandResult => {
        const asn     = parseInt(match[1])
        const devName = match[2]
        if (!store.deviceByName(devName)) {
          return { success: false, output: `エラー: デバイス "${devName}" が存在しません。`, type: 'error' }
        }
        store.setBgpAs(devName, asn)
        return {
          success: true,
          output: `✅ ${devName} の BGP AS 番号を ${asn} に設定しました。`,
          type: 'success',
        }
      },
    },

    // ip bgp neighbor <ip> remote-as <asn> dev <device>
    {
      pattern: /^ip\s+bgp\s+neighbor\s+(\S+)\s+remote-as\s+(\d+)\s+dev\s+(\S+)$/i,
      hint: 'ip bgp neighbor <ip> remote-as <asn> dev <device>',
      description: 'BGP ネイバーを追加',
      execute: (match, store): CommandResult => {
        const peerIp    = match[1]
        const remoteAsn = parseInt(match[2])
        const devName   = match[3]
        const cfg = store.bgpConfigs.find(b => b.deviceName === devName)
        if (!cfg) {
          return {
            success: false,
            output: `エラー: ${devName} の BGP AS が未設定です。先に "ip bgp as <asn> dev ${devName}" を実行してください。`,
            type: 'error',
          }
        }
        const ok = store.addBgpNeighbor(devName, peerIp, remoteAsn)
        if (!ok) return { success: false, output: `エラー: BGP ネイバーの追加に失敗しました。`, type: 'error' }
        const neighbor = cfg.neighbors.find(n => n.ip === peerIp)
        const stateLabel = neighbor?.state === 'established' ? '✅ Established' : '⏳ Active（相手の設定待ち）'
        return {
          success: true,
          output: `✅ ${devName} に BGP ネイバー ${peerIp} (AS ${remoteAsn}) を追加しました。\n   状態: ${stateLabel}`,
          type: 'success',
        }
      },
    },

    // show ip bgp summary
    {
      pattern: /^show\s+ip\s+bgp\s+summary$/i,
      hint: 'show ip bgp summary',
      description: 'BGP サマリーを表示',
      execute: (_match, store): CommandResult => {
        if (store.bgpConfigs.length === 0) {
          return { success: true, output: 'BGP が設定されていません。', type: 'info' }
        }
        const lines: string[] = ['【BGP サマリー】', '  デバイス     AS      ネイバー  状態']
        for (const cfg of store.bgpConfigs) {
          for (const nb of cfg.neighbors) {
            const stateStr = nb.state === 'established' ? '✅ Established' : '⏳ Active'
            lines.push(`  ${cfg.deviceName.padEnd(10)} ${String(cfg.asn).padEnd(8)} ${nb.ip.padEnd(16)} ${stateStr}`)
          }
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // show ip bgp
    {
      pattern: /^show\s+ip\s+bgp$/i,
      hint: 'show ip bgp',
      description: 'BGP 経路テーブルを表示',
      execute: (_match, store): CommandResult => {
        if (store.bgpConfigs.length === 0) {
          return { success: true, output: 'BGP が設定されていません。', type: 'info' }
        }
        const lines: string[] = ['【BGP 経路テーブル】', '  Network          Next Hop        AS-PATH']
        for (const cfg of store.bgpConfigs) {
          for (const nb of cfg.neighbors) {
            if (nb.state !== 'established') continue
            const peerCfg = store.bgpConfigs.find(b => b.deviceName === nb.deviceName)
            if (!peerCfg) continue
            const peerDevice = store.devices.find(d => d.name === peerCfg.deviceName)
            for (const iface of peerDevice?.interfaces ?? []) {
              if (!iface.ip) continue
              const [net] = iface.ip.split('/')
              lines.push(`  ${iface.ip.padEnd(18)} ${net.padEnd(16)} ${nb.remoteAsn}`)
            }
          }
        }
        return { success: true, output: lines.length > 2 ? lines.join('\n') : 'BGP 経路がありません。', type: 'info' }
      },
    },

    // lb create <name> [vip <ip>]
    {
      pattern: /^lb\s+create\s+(\S+)(?:\s+vip\s+(\S+))?$/i,
      hint: 'lb create <device> [vip <ip>]',
      description: 'ロードバランサーを設定',
      execute: (match, store): CommandResult => {
        const devName = match[1]
        const vip     = match[2] ?? '0.0.0.0'
        if (!store.deviceByName(devName)) {
          return { success: false, output: `エラー: デバイス "${devName}" が存在しません。\n💡 先に "add server <名前>" でデバイスを追加してください。`, type: 'error' }
        }
        const ok = store.createLb(devName, vip)
        if (!ok) return { success: false, output: `エラー: ${devName} にはすでに LB が設定されています。`, type: 'error' }
        return {
          success: true,
          output: `✅ ${devName} をロードバランサーとして設定しました${vip !== '0.0.0.0' ? '（VIP: ' + vip + '）' : ''}。`,
          type: 'success',
        }
      },
    },

    // lb vip <ip> dev <device>
    {
      pattern: /^lb\s+vip\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'lb vip <ip> dev <device>',
      description: 'LB に VIP を設定',
      execute: (match, store): CommandResult => {
        const vip     = match[1]
        const devName = match[2]
        const cfg = store.lbConfigs.find(l => l.deviceName === devName)
        if (!cfg) {
          return { success: false, output: `エラー: ${devName} に LB が設定されていません。先に "lb create ${devName}" を実行してください。`, type: 'error' }
        }
        cfg.vip = vip
        return { success: true, output: `✅ ${devName} の VIP を ${vip} に設定しました。`, type: 'success' }
      },
    },

    // lb backend add <name> <ip> dev <device>
    {
      pattern: /^lb\s+backend\s+add\s+(\S+)\s+(\S+)\s+dev\s+(\S+)$/i,
      hint: 'lb backend add <name> <ip> dev <device>',
      description: 'LB にバックエンドを追加',
      execute: (match, store): CommandResult => {
        const backendName = match[1]
        const backendIp   = match[2]
        const devName     = match[3]
        const ok = store.addLbBackend(devName, backendName, backendIp)
        if (!ok) {
          return { success: false, output: `エラー: バックエンドの追加に失敗しました。LB の設定と名前の重複を確認してください。`, type: 'error' }
        }
        return {
          success: true,
          output: `✅ ${devName} にバックエンド ${backendName} (${backendIp}) を追加しました。`,
          type: 'success',
        }
      },
    },

    // show lb
    {
      pattern: /^show\s+lb$/i,
      hint: 'show lb',
      description: 'ロードバランサー設定を表示',
      execute: (_match, store): CommandResult => {
        if (store.lbConfigs.length === 0) {
          return { success: true, output: 'ロードバランサーが設定されていません。', type: 'info' }
        }
        const lines: string[] = ['【ロードバランサー設定】']
        for (const cfg of store.lbConfigs) {
          lines.push(`  LB: ${cfg.deviceName}  VIP: ${cfg.vip}  アルゴリズム: ${cfg.algorithm}`)
          lines.push(`  バックエンド:`)
          if (cfg.backends.length === 0) {
            lines.push('    （なし）')
          }
          for (const b of cfg.backends) {
            lines.push(`    ${b.healthy ? '✅' : '❌'} ${b.name.padEnd(12)} ${b.ip}`)
          }
        }
        return { success: true, output: lines.join('\n'), type: 'info' }
      },
    },

    // traceroute <ip>
    {
      pattern: /^traceroute\s+(\S+)$/i,
      hint: 'traceroute <ip>',
      description: '経路追跡',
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

        const lines: string[] = [`traceroute to ${target}, 30 hops max`]
        const routers = store.devices.filter(d => d.type === 'router')
        let hopIndex = 1

        if (reachable) {
          // 送信元がルーターでなければ最初のルーターを中間ホップとして追加
          if (source.type !== 'router' && routers.length > 0) {
            const firstRouter = routers[0]
            const routerIp = firstRouter.interfaces[0]?.ip?.split('/')[0] ?? firstRouter.name
            const ms = (Math.random() * 2 + 0.5).toFixed(3)
            lines.push(` ${hopIndex}  ${routerIp} (${firstRouter.name})     ${ms} ms`)
            hopIndex++
          }
          // ターゲットIPを持つデバイスがあれば最終ホップとして追加
          const toDevice = store.devices.find(d =>
            d.interfaces.some(i => i.ip?.split('/')[0] === target)
          )
          if (toDevice) {
            const ms = (Math.random() * 2 + 0.3).toFixed(3)
            lines.push(` ${hopIndex}  ${target} (${toDevice.name})  ${ms} ms`)
          } else {
            const ms = (Math.random() * 2 + 0.3).toFixed(3)
            lines.push(` ${hopIndex}  ${target}  ${ms} ms`)
          }
        } else {
          // 到達不可: 最初のルーターまで表示して timeout
          if (routers.length > 0) {
            const firstRouter = routers[0]
            const routerIp = firstRouter.interfaces[0]?.ip?.split('/')[0] ?? firstRouter.name
            const ms = (Math.random() * 2 + 0.5).toFixed(3)
            lines.push(` ${hopIndex}  ${routerIp} (${firstRouter.name})     ${ms} ms`)
            hopIndex++
          }
          lines.push(` ${hopIndex}  * * *  Request timeout`)
        }

        return {
          success: reachable,
          output: lines.join('\n'),
          type: reachable ? 'info' : 'error',
        }
      },
    },

    // ip neigh show [device]
    {
      pattern: /^ip\s+neigh\s+show(?:\s+(\S+))?$/i,
      hint: 'ip neigh show [device]',
      description: 'ARPテーブルを表示',
      execute: (_match, store): CommandResult => {
        if (store.devices.length === 0) {
          return {
            success: true,
            output: 'デバイスがありません。',
            type: 'info',
          }
        }

        const lines: string[] = []
        let macCounter = 1

        for (const dev of store.devices) {
          const iface = dev.interfaces[0]
          if (!iface?.ip) continue
          const [ip, prefixStr] = iface.ip.split('/')
          const prefix = parseInt(prefixStr ?? '24')

          // 同一サブネット上の他デバイスを列挙
          for (const other of store.devices) {
            if (other.id === dev.id) continue
            for (const otherIface of other.interfaces) {
              if (!otherIface.ip) continue
              const [otherIp] = otherIface.ip.split('/')
              if (cidrContains(`${ip}/${prefix}`, otherIp)) {
                const mac = `00:11:22:33:44:${String(macCounter).padStart(2, '0')}`
                macCounter++
                lines.push(`${otherIp} dev eth0 lladdr ${mac} REACHABLE  # ${other.name}`)
              }
            }
          }
        }

        return {
          success: true,
          output: lines.length ? lines.join('\n') : 'ARPテーブルが空です。デバイスにIPを設定してください。',
          type: 'info',
        }
      },
    },

    // iptables -A <chain> [...] -j ACCEPT|DROP [dev <device>]
    {
      pattern: /^iptables\s+-A\s+(INPUT|FORWARD|OUTPUT)(?:\s+-s\s+(\S+))?(?:\s+-d\s+(\S+))?(?:\s+-p\s+(\S+))?(?:\s+--dport\s+(\d+))?(?:\s+-j\s+(ACCEPT|DROP|REJECT))(?:\s+dev\s+(\S+))?$/i,
      hint: 'iptables -A <chain> [-s <src>] [-d <dst>] [-p <proto>] [--dport <port>] -j ACCEPT|DROP [dev <device>]',
      description: 'ACLルールを追加',
      execute: (match, store): CommandResult => {
        const chain = match[1].toUpperCase() as 'INPUT' | 'FORWARD' | 'OUTPUT'
        const srcCidr = match[2]
        const dstCidr = match[3]
        const protocol = (match[4]?.toLowerCase() ?? 'all') as 'tcp' | 'udp' | 'icmp' | 'all'
        const dstPort = match[5] ? parseInt(match[5]) : undefined
        const action = match[6].toUpperCase() as 'ACCEPT' | 'DROP' | 'REJECT'
        const deviceName = match[7] ?? store.devices.find(d => d.type === 'router')?.name ?? ''

        if (!deviceName) {
          return {
            success: false,
            output: `エラー: デバイスが指定されていません。"dev <デバイス名>" を末尾に追加するか、ルーターを追加してください。`,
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

        const ok = store.addAclRule(deviceName, { chain, srcCidr, dstCidr, protocol, dstPort, action })
        if (!ok) {
          return {
            success: false,
            output: `エラー: デバイス "${deviceName}" へのACLルール追加に失敗しました。`,
            type: 'error',
          }
        }

        const srcPart = srcCidr ? ` ${srcCidr}` : ''
        const dstPart = dstCidr ? ` → ${dstCidr}` : ''
        const portPart = dstPort ? ` --dport ${dstPort}` : ''
        return {
          success: true,
          output: `✅ [${deviceName}] ${chain}: ${action} ${protocol}${portPart}${srcPart}${dstPart}`,
          type: 'success',
        }
      },
    },

    // iptables -L [device]
    {
      pattern: /^iptables\s+-L(?:\s+(\S+))?$/i,
      hint: 'iptables -L [device]',
      description: 'ACLルール一覧を表示',
      execute: (match, store): CommandResult => {
        const filterDevice = match[1]
        const allRules = store.getAllAclRules()

        if (allRules.length === 0) {
          return {
            success: true,
            output: 'ACLルールが設定されていません。',
            type: 'info',
          }
        }

        const filtered = filterDevice
          ? allRules.filter(({ deviceName }) => deviceName === filterDevice)
          : allRules

        if (filtered.length === 0) {
          return {
            success: true,
            output: filterDevice
              ? `デバイス "${filterDevice}" にACLルールはありません。`
              : 'ACLルールが設定されていません。',
            type: 'info',
          }
        }

        // デバイス名ごとにグループ化して表示
        const byDevice = new Map<string, typeof filtered>()
        for (const entry of filtered) {
          if (!byDevice.has(entry.deviceName)) byDevice.set(entry.deviceName, [])
          byDevice.get(entry.deviceName)!.push(entry)
        }

        const lines: string[] = []
        for (const [devName, entries] of byDevice) {
          // chain でさらにグループ化
          const byChain = new Map<string, typeof entries>()
          for (const e of entries) {
            if (!byChain.has(e.rule.chain)) byChain.set(e.rule.chain, [])
            byChain.get(e.rule.chain)!.push(e)
          }
          for (const [chain, chainEntries] of byChain) {
            lines.push(`[${devName}] Chain ${chain}`)
            for (const { rule } of chainEntries) {
              const srcPart = rule.srcCidr ? ` ${rule.srcCidr}` : ''
              const dstPart = rule.dstCidr ? ` → ${rule.dstCidr}` : ''
              const portPart = rule.dstPort ? `  dport:${rule.dstPort}` : ''
              lines.push(`  ${rule.action.padEnd(7)} ${rule.protocol.padEnd(4)}${srcPart}${dstPart}${portPart}`)
            }
          }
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
          // ACLチェック（reachable でも DROP ルールがあれば失敗）
          const allRules = store.getAllAclRules()
          for (const { rule } of allRules) {
            if (rule.action !== 'DROP' && rule.action !== 'REJECT') continue
            if (rule.protocol !== 'icmp' && rule.protocol !== 'all') continue
            // src/dst CIDR マッチ（簡易: IPアドレスの前半一致）
            const srcMatch = !rule.srcCidr || source.interfaces.some(i => i.ip && cidrContains(rule.srcCidr!, i.ip.split('/')[0]))
            const dstMatch = !rule.dstCidr || cidrContains(rule.dstCidr, target)
            if (srcMatch && dstMatch) {
              return {
                success: false,
                output: `PING ${target}:\nFrom ${source.name}: Packet filtered\n\n❌ ACLルールによってブロックされました。\n💡 "iptables -L" でルールを確認してください。`,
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
          }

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
