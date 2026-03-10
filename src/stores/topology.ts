import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export type DeviceType = 'router' | 'switch' | 'pc' | 'server'

export interface NetInterface {
  id: string
  name: string
  ip?: string
  vlanId?: number
  up: boolean
}

export interface Device {
  id: string
  type: DeviceType
  name: string
  x: number
  y: number
  interfaces: NetInterface[]
}

export interface Link {
  id: string
  from: string
  to: string
  fromPort?: string
  toPort?: string
  isTrunk: boolean
  lagGroupId?: string
}

export interface VlanConfig {
  id: number
  name: string
  color: string       // SVGゾーン描画用カラー（例: '#3b82f620'）
  strokeColor: string // ゾーン枠線色（例: '#3b82f6'）
}

export interface RouteEntry {
  prefix: string
  via?: string
  dev?: string
  metric: number
}

export interface AclRule {
  id: string
  chain: 'INPUT' | 'FORWARD' | 'OUTPUT'
  srcCidr?: string
  dstCidr?: string
  protocol: 'tcp' | 'udp' | 'icmp' | 'all'
  dstPort?: number
  action: 'ACCEPT' | 'DROP' | 'REJECT'
}

export interface PingEvent {
  id: string
  fromDeviceId: string
  toDeviceId?: string   // undefined = 外部IP（キャンバス外）
  targetIp: string
  success: boolean
}

export type StpState = 'forwarding' | 'blocking' | 'listening' | 'learning' | 'disabled'

export interface StpLink {
  linkId: string
  state: StpState
}

export interface BondGroup {
  id: string
  name: string
  mode: '802.3ad' | 'active-backup'
  deviceName: string
  memberLinkIds: string[]
}

export interface VrrpGroup {
  id: number
  vip: string
  members: { deviceName: string; priority: number; isMaster: boolean }[]
}

export interface OspfConfig {
  deviceName: string
  area: string
  networks: string[]
  neighborDeviceNames: string[]
}

export interface BgpConfig {
  deviceName: string
  asn: number
  neighbors: { ip: string; remoteAsn: number; deviceName?: string; state: 'established' | 'idle' | 'active' }[]
  networks: string[]
}

export interface LbBackend {
  name: string
  ip: string
  healthy: boolean
}

export interface LbConfig {
  id: string
  deviceName: string
  vip: string
  algorithm: 'round-robin'
  backends: LbBackend[]
}

export const useTopologyStore = defineStore('topology', () => {
  const devices = ref<Device[]>([])
  const links = ref<Link[]>([])
  const vlans = ref<Record<number, VlanConfig>>({})
  const routingTables = ref<Record<string, RouteEntry[]>>({})
  const lastPingEvent = ref<PingEvent | null>(null)
  const aclRules = ref<Record<string, AclRule[]>>({})  // device.name → rules
  const stpLinks   = ref<Record<string, StpState>>({})   // link.id → state
  const bondGroups = ref<BondGroup[]>([])
  const vrrpGroups = ref<VrrpGroup[]>([])
  const ospfConfigs = ref<OspfConfig[]>([])
  const bgpConfigs  = ref<BgpConfig[]>([])
  const lbConfigs   = ref<LbConfig[]>([])

  const deviceByName = computed(() => {
    return (name: string) => devices.value.find(d => d.name === name)
  })

  const deviceById = computed(() => {
    return (id: string) => devices.value.find(d => d.id === id)
  })

  const linkedDevices = computed(() => {
    return (deviceId: string) => {
      return links.value
        .filter(l => l.from === deviceId || l.to === deviceId)
        .map(l => {
          const otherId = l.from === deviceId ? l.to : l.from
          return devices.value.find(d => d.id === otherId)
        })
        .filter((d): d is Device => d !== undefined)
    }
  })

  function addDevice(type: DeviceType, name: string): Device | null {
    if (devices.value.find(d => d.name === name)) {
      return null // already exists
    }
    // auto-layout: arrange in a grid
    const count = devices.value.length
    const cols = 4
    const col = count % cols
    const row = Math.floor(count / cols)
    const device: Device = {
      id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      name,
      x: 150 + col * 200,
      y: 120 + row * 160,
      interfaces: [
        { id: 'if-0', name: 'eth0', up: true }
      ],
    }
    devices.value.push(device)
    routingTables.value[device.id] = []
    return device
  }

  function connectDevices(nameA: string, nameB: string): Link | null {
    const a = devices.value.find(d => d.name === nameA)
    const b = devices.value.find(d => d.name === nameB)
    if (!a || !b) return null

    const exists = links.value.find(
      l => (l.from === a.id && l.to === b.id) || (l.from === b.id && l.to === a.id)
    )
    if (exists) return null

    const link: Link = {
      id: `link-${Date.now()}`,
      from: a.id,
      to: b.id,
      isTrunk: false,
    }
    links.value.push(link)
    return link
  }

  function setIpAddress(deviceName: string, ifName: string, cidr: string): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    let iface = device.interfaces.find(i => i.name === ifName)
    if (!iface) {
      iface = { id: `if-${device.interfaces.length}`, name: ifName, up: true }
      device.interfaces.push(iface)
    }
    iface.ip = cidr
    return true
  }

  function setInterfaceUp(deviceName: string, ifName: string, up: boolean): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    const iface = device.interfaces.find(i => i.name === ifName)
    if (!iface) return false
    iface.up = up
    return true
  }

  function addRoute(deviceName: string, route: RouteEntry): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (!routingTables.value[device.id]) {
      routingTables.value[device.id] = []
    }
    routingTables.value[device.id].push(route)
    return true
  }

  function getRoutingTable(deviceName: string): RouteEntry[] {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return []
    return routingTables.value[device.id] ?? []
  }

  function removeDevice(name: string): boolean {
    const idx = devices.value.findIndex(d => d.name === name)
    if (idx === -1) return false
    const device = devices.value[idx]
    devices.value.splice(idx, 1)
    links.value = links.value.filter(l => l.from !== device.id && l.to !== device.id)
    delete routingTables.value[device.id]
    return true
  }

  function moveDevice(id: string, x: number, y: number) {
    const device = devices.value.find(d => d.id === id)
    if (device) {
      device.x = x
      device.y = y
    }
  }

  const VLAN_COLORS = [
    { fill: '#3b82f620', stroke: '#3b82f6' }, // blue
    { fill: '#10b98120', stroke: '#10b981' }, // green
    { fill: '#f59e0b20', stroke: '#f59e0b' }, // amber
    { fill: '#ef444420', stroke: '#ef4444' }, // red
    { fill: '#8b5cf620', stroke: '#8b5cf6' }, // violet
    { fill: '#06b6d420', stroke: '#06b6d4' }, // cyan
    { fill: '#f9731620', stroke: '#f97316' }, // orange
    { fill: '#ec489920', stroke: '#ec4899' }, // pink
  ]

  function addVlan(id: number, name: string): boolean {
    if (vlans.value[id]) return false
    const palette = VLAN_COLORS[id % 8]
    vlans.value[id] = {
      id,
      name,
      color: palette.fill,
      strokeColor: palette.stroke,
    }
    return true
  }

  function setPortVlan(deviceName: string, ifName: string, vlanId: number): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    let iface = device.interfaces.find(i => i.name === ifName)
    if (!iface) {
      iface = { id: `if-${device.interfaces.length}`, name: ifName, up: true }
      device.interfaces.push(iface)
    }
    iface.vlanId = vlanId
    return true
  }

  function setTrunk(deviceNameA: string, deviceNameB: string): boolean {
    const a = devices.value.find(d => d.name === deviceNameA)
    const b = devices.value.find(d => d.name === deviceNameB)
    if (!a || !b) return false
    const link = links.value.find(
      l => (l.from === a.id && l.to === b.id) || (l.from === b.id && l.to === a.id)
    )
    if (!link) return false
    link.isTrunk = true
    return true
  }

  function getVlanMembers(vlanId: number): Device[] {
    return devices.value.filter(d =>
      d.interfaces.some(i => i.vlanId === vlanId)
    )
  }

  function addAclRule(deviceName: string, rule: Omit<AclRule, 'id'>): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (!aclRules.value[deviceName]) aclRules.value[deviceName] = []
    aclRules.value[deviceName].push({
      ...rule,
      id: `acl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    })
    return true
  }

  function getAclRules(deviceName: string): AclRule[] {
    return aclRules.value[deviceName] ?? []
  }

  // 全デバイスの ACL をまとめて返す（ping チェック用）
  function getAllAclRules(): { deviceName: string; rule: AclRule }[] {
    return Object.entries(aclRules.value).flatMap(([deviceName, rules]) =>
      rules.map(rule => ({ deviceName, rule }))
    )
  }

  // ── STP ────────────────────────────────────────────────────
  function enableStp(switchName: string): boolean {
    const sw = devices.value.find(d => d.name === switchName)
    if (!sw) return false
    // このスイッチが関わるリンクを検索し、ループがあれば1本をblockingに
    const myLinks = links.value.filter(l => l.from === sw.id || l.to === sw.id)
    // 相手先デバイスごとにリンク数を数える
    const peerCount: Record<string, string[]> = {}
    for (const l of myLinks) {
      const peerId = l.from === sw.id ? l.to : l.from
      if (!peerCount[peerId]) peerCount[peerId] = []
      peerCount[peerId].push(l.id)
    }
    // 別のスイッチとの間に複数リンクがある場合は最後のリンクをblocking
    let blocked = false
    for (const [peerId, linkIds] of Object.entries(peerCount)) {
      const peer = devices.value.find(d => d.id === peerId)
      if (peer?.type === 'switch' && linkIds.length >= 2) {
        stpLinks.value[linkIds[linkIds.length - 1]] = 'blocking'
        blocked = true
      }
    }
    // リング構成（スイッチが3台以上でループ）の検出
    // 全スイッチのリンクを見て、単純に最後のリンクをblockingにする簡易実装
    if (!blocked) {
      const switchIds = devices.value.filter(d => d.type === 'switch').map(d => d.id)
      const switchLinks = links.value.filter(l => switchIds.includes(l.from) && switchIds.includes(l.to))
      if (switchLinks.length >= switchIds.length && switchIds.length >= 2) {
        const lastLink = switchLinks[switchLinks.length - 1]
        stpLinks.value[lastLink.id] = 'blocking'
      }
    }
    // その他のリンクはforwarding
    for (const l of myLinks) {
      if (!stpLinks.value[l.id]) stpLinks.value[l.id] = 'forwarding'
    }
    return true
  }

  function getStpState(linkId: string): StpState {
    return stpLinks.value[linkId] ?? 'forwarding'
  }

  // ── LACP/Bond ───────────────────────────────────────────────
  function createBond(deviceName: string, bondName: string, mode: '802.3ad' | 'active-backup'): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (bondGroups.value.find(b => b.name === bondName && b.deviceName === deviceName)) return false
    bondGroups.value.push({
      id: `bond-${Date.now()}`,
      name: bondName,
      mode,
      deviceName,
      memberLinkIds: [],
    })
    return true
  }

  function addBondMember(deviceName: string, bondName: string, peerDeviceName: string): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    const peer   = devices.value.find(d => d.name === peerDeviceName)
    if (!device || !peer) return false
    const bond = bondGroups.value.find(b => b.name === bondName && b.deviceName === deviceName)
    if (!bond) return false
    const link = links.value.find(
      l => (l.from === device.id && l.to === peer.id) || (l.from === peer.id && l.to === device.id)
    )
    if (!link || bond.memberLinkIds.includes(link.id)) return false
    bond.memberLinkIds.push(link.id)
    link.lagGroupId = bond.id
    return true
  }

  // ── VRRP ────────────────────────────────────────────────────
  function addVrrpMember(groupId: number, vip: string, deviceName: string, priority: number): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    let group = vrrpGroups.value.find(g => g.id === groupId)
    if (!group) {
      group = { id: groupId, vip, members: [] }
      vrrpGroups.value.push(group)
    }
    group.vip = vip
    const existing = group.members.find(m => m.deviceName === deviceName)
    if (existing) { existing.priority = priority }
    else { group.members.push({ deviceName, priority, isMaster: false }) }
    // 最高優先度をmaster に
    const maxPrio = Math.max(...group.members.map(m => m.priority))
    for (const m of group.members) m.isMaster = m.priority === maxPrio
    return true
  }

  // ── OSPF ────────────────────────────────────────────────────
  function enableOspf(deviceName: string, area: string): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (!ospfConfigs.value.find(o => o.deviceName === deviceName)) {
      ospfConfigs.value.push({ deviceName, area, networks: [], neighborDeviceNames: [] })
    }
    // 接続されている同じエリアのOSPFルーターを自動ネイバー
    const myConfig = ospfConfigs.value.find(o => o.deviceName === deviceName)!
    for (const cfg of ospfConfigs.value) {
      if (cfg.deviceName === deviceName) continue
      if (cfg.area !== area) continue
      if (!myConfig.neighborDeviceNames.includes(cfg.deviceName)) {
        myConfig.neighborDeviceNames.push(cfg.deviceName)
      }
      if (!cfg.neighborDeviceNames.includes(deviceName)) {
        cfg.neighborDeviceNames.push(deviceName)
      }
    }
    return true
  }

  function addOspfNetwork(deviceName: string, network: string): boolean {
    const cfg = ospfConfigs.value.find(o => o.deviceName === deviceName)
    if (!cfg) return false
    if (!cfg.networks.includes(network)) cfg.networks.push(network)
    return true
  }

  // ── BGP ─────────────────────────────────────────────────────
  function setBgpAs(deviceName: string, asn: number): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (!bgpConfigs.value.find(b => b.deviceName === deviceName)) {
      bgpConfigs.value.push({ deviceName, asn, neighbors: [], networks: [] })
    }
    return true
  }

  function addBgpNeighbor(deviceName: string, peerIp: string, remoteAsn: number): boolean {
    const cfg = bgpConfigs.value.find(b => b.deviceName === deviceName)
    if (!cfg) return false
    // 相手がBGP設定済みかどうかで状態を決める
    const peerDevice = devices.value.find(d => d.interfaces.some(i => i.ip?.split('/')[0] === peerIp))
    const peerCfg = peerDevice ? bgpConfigs.value.find(b => b.deviceName === peerDevice.name) : null
    const state = peerCfg ? 'established' : 'active'
    cfg.neighbors.push({ ip: peerIp, remoteAsn, deviceName: peerDevice?.name, state })
    // 相手側にも自動追記
    if (peerCfg && peerDevice) {
      const myDevice = devices.value.find(d => d.name === deviceName)
      const myIp = myDevice?.interfaces[0]?.ip?.split('/')[0]
      if (myIp && !peerCfg.neighbors.find(n => n.ip === myIp)) {
        peerCfg.neighbors.push({ ip: myIp, remoteAsn: cfg.asn, deviceName, state: 'established' })
        // 相手の state も established に更新
        const existing = cfg.neighbors.find(n => n.ip === peerIp)
        if (existing) existing.state = 'established'
      }
    }
    return true
  }

  // ── LB ──────────────────────────────────────────────────────
  function createLb(deviceName: string, vip: string): boolean {
    const device = devices.value.find(d => d.name === deviceName)
    if (!device) return false
    if (lbConfigs.value.find(l => l.deviceName === deviceName)) return false
    lbConfigs.value.push({
      id: `lb-${Date.now()}`,
      deviceName,
      vip,
      algorithm: 'round-robin',
      backends: [],
    })
    return true
  }

  function addLbBackend(deviceName: string, backendName: string, backendIp: string): boolean {
    const cfg = lbConfigs.value.find(l => l.deviceName === deviceName)
    if (!cfg) return false
    if (cfg.backends.find(b => b.name === backendName)) return false
    cfg.backends.push({ name: backendName, ip: backendIp, healthy: true })
    return true
  }

  function loadScenario(scenario: import('@/lessons').LessonScenario) {
    // 既存状態をリセット
    devices.value = []
    links.value = []
    vlans.value = {}
    routingTables.value = {}
    aclRules.value = {}
    lastPingEvent.value = null
    stpLinks.value   = {}
    bondGroups.value = []
    vrrpGroups.value = []
    ospfConfigs.value = []
    bgpConfigs.value  = []
    lbConfigs.value   = []

    // デバイスを追加
    for (const sd of scenario.devices) {
      const device: Device = {
        id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: sd.type,
        name: sd.name,
        x: sd.x,
        y: sd.y,
        interfaces: [{ id: 'if-0', name: 'eth0', ip: sd.ip, up: !sd.ifDown }],
      }
      devices.value.push(device)
      routingTables.value[device.id] = []
    }

    // リンクを追加
    for (const [nameA, nameB] of scenario.links) {
      const a = devices.value.find(d => d.name === nameA)
      const b = devices.value.find(d => d.name === nameB)
      if (!a || !b) continue
      links.value.push({
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        from: a.id,
        to: b.id,
        isTrunk: false,
      })
    }

    // ルートを追加
    for (const r of scenario.routes ?? []) {
      const device = devices.value.find(d => d.name === r.deviceName)
      if (!device) continue
      routingTables.value[device.id].push({ prefix: '0.0.0.0/0', via: r.via, metric: 0 })
    }
  }

  function triggerPing(event: Omit<PingEvent, 'id'>) {
    lastPingEvent.value = {
      ...event,
      id: `ping-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    }
  }

  function reset() {
    devices.value = []
    links.value = []
    vlans.value = {}
    routingTables.value = {}
    lastPingEvent.value = null
    aclRules.value = {}
    stpLinks.value   = {}
    bondGroups.value = []
    vrrpGroups.value = []
    ospfConfigs.value = []
    bgpConfigs.value  = []
    lbConfigs.value   = []
  }

  return {
    devices,
    links,
    vlans,
    routingTables,
    lastPingEvent,
    deviceByName,
    deviceById,
    linkedDevices,
    addDevice,
    connectDevices,
    setIpAddress,
    setInterfaceUp,
    addRoute,
    getRoutingTable,
    removeDevice,
    moveDevice,
    addVlan,
    setPortVlan,
    setTrunk,
    getVlanMembers,
    aclRules,
    addAclRule,
    getAclRules,
    getAllAclRules,
    stpLinks, bondGroups, vrrpGroups, ospfConfigs, bgpConfigs, lbConfigs,
    enableStp, getStpState,
    createBond, addBondMember,
    addVrrpMember,
    enableOspf, addOspfNetwork,
    setBgpAs, addBgpNeighbor,
    createLb, addLbBackend,
    loadScenario,
    triggerPing,
    reset,
  }
})
