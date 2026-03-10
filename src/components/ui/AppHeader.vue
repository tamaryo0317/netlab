<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useLessonStore } from '@/stores/lesson'
import { computed } from 'vue'

defineProps<{ mode: 'free' | 'lesson' }>()

const router = useRouter()
const lessonStore = useLessonStore()

const lessonTitle = computed(() => lessonStore.currentLesson?.title ?? '')
const lessonId = computed(() => lessonStore.currentLessonId)
</script>

<template>
  <header class="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-700 shrink-0">
    <div class="flex items-center gap-3">
      <button @click="router.push('/')" class="text-blue-300 hover:text-blue-100 font-bold text-lg">
        🌐 NetLab
      </button>
      <span class="text-slate-600">/</span>

      <template v-if="mode === 'free'">
        <span class="text-emerald-400 text-sm font-semibold">フリーモード</span>
      </template>
      <template v-else>
        <span class="text-slate-500 text-sm">レッスンモード</span>
        <template v-if="lessonTitle">
          <span class="text-slate-600">/</span>
          <span class="text-slate-300 text-sm">
            Lesson {{ lessonId.toString().padStart(2, '0') }} — {{ lessonTitle }}
          </span>
        </template>
      </template>
    </div>

    <div class="flex items-center gap-2">
      <span class="text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded">Linux / iproute2</span>
    </div>
  </header>
</template>
