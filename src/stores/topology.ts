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

export interface RouteEntry {
  prefix: string
  via?: string
  dev?: string
  metric: number
}

export interface PingEvent {
  id: string
  fromDeviceId: string
  toDeviceId?: string   // undefined = 外部IP（キャンバス外）
  targetIp: string
  success: boolean
}

export const useTopologyStore = defineStore('topology', () => {
  const devices = ref<Device[]>([])
  const links = ref<Link[]>([])
  const vlans = ref<Record<number, { id: number; name: string; color: string }>>({})
  const routingTables = ref<Record<string, RouteEntry[]>>({})
  const lastPingEvent = ref<PingEvent | null>(null)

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
    triggerPing,
    reset,
  }
})
