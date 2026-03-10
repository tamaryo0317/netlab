<script setup lang="ts">
import { useLessonStore } from '@/stores/lesson'
import { useTopologyStore } from '@/stores/topology'
import { computed } from 'vue'

defineProps<{ mode: 'free' | 'lesson' }>()

const lessonStore = useLessonStore()
const topologyStore = useTopologyStore()
const lesson = computed(() => lessonStore.currentLesson)

const deviceCount = computed(() => topologyStore.devices.length)
const linkCount = computed(() => topologyStore.links.length)
const vlanList = computed(() => Object.values(topologyStore.vlans))
</script>

<template>
  <aside class="w-64 bg-slate-900 border-l border-slate-700 flex flex-col overflow-hidden shrink-0">
    <div class="p-3 border-b border-slate-700">
      <h2 class="text-xs font-semibold text-slate-400 uppercase tracking-wider">
        {{ mode === 'free' ? 'トポロジー情報' : 'レッスン情報' }}
      </h2>
    </div>

    <div class="flex-1 overflow-y-auto p-4">
      <!-- Topology summary (always shown) -->
      <div class="mb-5">
        <h4 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">現在の状態</h4>
        <div class="grid grid-cols-2 gap-2">
          <div class="bg-slate-800 rounded-lg p-2 text-center">
            <p class="text-xl font-bold text-blue-400">{{ deviceCount }}</p>
            <p class="text-xs text-slate-500 mt-0.5">デバイス</p>
          </div>
          <div class="bg-slate-800 rounded-lg p-2 text-center">
            <p class="text-xl font-bold text-purple-400">{{ linkCount }}</p>
            <p class="text-xs text-slate-500 mt-0.5">接続</p>
          </div>
        </div>
      </div>

      <!-- VLAN情報 -->
      <div v-if="vlanList.length > 0" class="mt-4">
        <h4 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">VLAN</h4>
        <div v-for="vlan in vlanList" :key="vlan.id" class="flex items-center gap-2 mb-1">
          <span class="w-2 h-2 rounded-full shrink-0" :style="{ background: vlan.strokeColor }"/>
          <span class="text-xs text-slate-300 font-mono">VLAN {{ vlan.id }}</span>
          <span class="text-xs text-slate-500">{{ vlan.name }}</span>
        </div>
      </div>

      <!-- Lesson info (lesson mode only) -->
      <template v-if="mode === 'lesson' && lesson">
        <div class="mb-4">
          <h4 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">ゴール</h4>
          <ul class="space-y-1.5">
            <li v-for="obj in lesson.objectives" :key="obj"
                class="flex items-start gap-1.5 text-xs text-slate-300">
              <span class="text-blue-400 shrink-0 mt-0.5">▸</span>
              {{ obj }}
            </li>
          </ul>
        </div>
      </template>

      <!-- Free mode help -->
      <template v-if="mode === 'free'">
        <div>
          <h4 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">クイックコマンド</h4>
          <div class="space-y-1.5 font-mono text-xs">
            <p class="text-slate-500">
              <span class="text-blue-300">add router</span> R1
            </p>
            <p class="text-slate-500">
              <span class="text-blue-300">add switch</span> SW1
            </p>
            <p class="text-slate-500">
              <span class="text-blue-300">add pc</span> PC1
            </p>
            <p class="text-slate-500">
              <span class="text-blue-300">connect</span> R1 SW1
            </p>
            <p class="text-slate-500">
              <span class="text-blue-300">ip addr add</span> 192.168.1.1/24 dev R1
            </p>
            <p class="text-slate-500">
              <span class="text-blue-300">ping</span> 192.168.1.1
            </p>
          </div>
          <p class="text-xs text-slate-600 mt-3">
            <span class="text-slate-500">help</span> でコマンド一覧を表示
          </p>
        </div>
      </template>
    </div>
  </aside>
</template>
