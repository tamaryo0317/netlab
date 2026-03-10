<script setup lang="ts">
import TopologyCanvas from '@/components/canvas/TopologyCanvas.vue'
import Terminal from '@/components/terminal/Terminal.vue'
import AppHeader from '@/components/ui/AppHeader.vue'
import RightPanel from '@/components/panels/RightPanel.vue'
</script>

<template>
  <div class="flex flex-col h-screen overflow-hidden bg-canvas-bg">
    <AppHeader mode="free" />
    <div class="flex flex-1 overflow-hidden">
      <TopologyCanvas />
      <RightPanel mode="free" />
    </div>
    <Terminal />
  </div>
</template>
