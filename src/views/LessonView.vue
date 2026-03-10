<script setup lang="ts">
import LeftPanel from '@/components/panels/LeftPanel.vue'
import TopologyCanvas from '@/components/canvas/TopologyCanvas.vue'
import RightPanel from '@/components/panels/RightPanel.vue'
import Terminal from '@/components/terminal/Terminal.vue'
import AppHeader from '@/components/ui/AppHeader.vue'
</script>

<template>
  <div class="flex flex-col h-screen overflow-hidden bg-canvas-bg">
    <AppHeader mode="lesson" />
    <div class="flex flex-1 overflow-hidden">
      <LeftPanel />
      <TopologyCanvas />
      <RightPanel mode="lesson" />
    </div>
    <Terminal />
  </div>
</template>
