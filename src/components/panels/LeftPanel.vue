<script setup lang="ts">
import { useLessonStore } from '@/stores/lesson'
import { useTopologyStore } from '@/stores/topology'
import { useTerminalStore } from '@/stores/terminal'
import { computed, ref } from 'vue'
import { lessons } from '@/lessons'

const lessonStore = useLessonStore()
const topologyStore = useTopologyStore()
const terminalStore = useTerminalStore()
const lesson = computed(() => lessonStore.currentLesson)
const steps = computed(() => lessonStore.currentSteps)

// Panel mode: 'list' shows lesson list, 'steps' shows current lesson steps
const panelMode = ref<'list' | 'steps'>('list')

const completedCount = computed(() => steps.value.filter(s => s.completed).length)
const totalCount = computed(() => lesson.value?.steps.length ?? 0)

function selectLesson(id: number) {
  const selectedLesson = lessons.find(l => l.id === id)
  lessonStore.setLesson(id)

  // initialScenario があるレッスン（障害シナリオ等）はリセット+ロード
  // それ以外はトポロジー状態を引き継ぐ
  if (selectedLesson?.initialScenario) {
    topologyStore.reset()
    topologyStore.loadScenario(selectedLesson.initialScenario)
    terminalStore.addOutput(selectedLesson.initialScenario.description, 'system')
  }

  panelMode.value = 'steps'
}

function backToList() {
  panelMode.value = 'list'
}

function isLessonCompleted(id: number) {
  return lessonStore.completedLessons.includes(id)
}

const chapterGroups = computed(() => {
  const groups: Record<number, typeof lessons> = {}
  for (const l of lessons) {
    if (!groups[l.chapter]) groups[l.chapter] = []
    groups[l.chapter].push(l)
  }
  return groups
})
</script>

<template>
  <aside class="w-64 bg-slate-900 border-r border-slate-700 flex flex-col overflow-hidden shrink-0">

    <!-- ===== LESSON LIST ===== -->
    <Transition name="slide-left">
      <div v-if="panelMode === 'list'" class="flex flex-col h-full absolute inset-0 bg-slate-900">
        <div class="p-3 border-b border-slate-700 shrink-0">
          <h2 class="text-xs font-semibold text-slate-400 uppercase tracking-wider">レッスン一覧</h2>
        </div>
        <div class="flex-1 overflow-y-auto">
          <div v-for="(chapterLessons, chapter) in chapterGroups" :key="chapter">
            <div class="px-3 py-2 bg-slate-800 border-b border-slate-700">
              <span class="text-xs font-bold text-slate-500 uppercase tracking-widest">
                Chapter {{ chapter }}
              </span>
            </div>
            <button
              v-for="l in chapterLessons"
              :key="l.id"
              @click="selectLesson(l.id)"
              class="w-full text-left px-3 py-3 border-b border-slate-800 hover:bg-slate-800 transition-colors flex items-start gap-2 group"
              :class="lesson?.id === l.id ? 'bg-slate-800 border-l-2 border-l-blue-500' : ''"
            >
              <!-- Completion badge -->
              <span class="mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
                    :class="isLessonCompleted(l.id)
                      ? 'bg-green-600 text-white'
                      : lesson?.id === l.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-700 text-slate-400'">
                {{ isLessonCompleted(l.id) ? '✓' : l.id }}
              </span>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-slate-200 group-hover:text-white truncate">
                  {{ l.title }}
                </p>
                <p class="text-xs text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                  {{ l.description }}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ===== LESSON STEPS ===== -->
    <Transition name="slide-right">
      <div v-if="panelMode === 'steps' && lesson" class="flex flex-col h-full absolute inset-0 bg-slate-900">
        <!-- Back button + title -->
        <div class="shrink-0 border-b border-slate-700">
          <button
            @click="backToList"
            class="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors w-full"
          >
            <span>←</span>
            <span>レッスン一覧に戻る</span>
          </button>
          <div class="px-3 pb-3">
            <p class="text-xs text-slate-500">Lesson {{ lesson.id.toString().padStart(2, '0') }}</p>
            <h3 class="text-sm font-bold text-white">{{ lesson.title }}</h3>
            <!-- Progress bar -->
            <div class="mt-2 flex items-center gap-2">
              <div class="flex-1 bg-slate-700 rounded-full h-1.5">
                <div
                  class="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                  :style="{ width: totalCount ? `${(completedCount / totalCount) * 100}%` : '0%' }"
                />
              </div>
              <span class="text-xs text-slate-500 shrink-0">{{ completedCount }}/{{ totalCount }}</span>
            </div>
          </div>
        </div>

        <!-- Steps -->
        <div class="flex-1 overflow-y-auto p-3 space-y-2">
          <div
            v-for="(step, i) in lesson.steps"
            :key="step.id"
            class="flex items-start gap-2.5 p-2 rounded-lg transition-colors"
            :class="steps[i]?.completed ? 'bg-green-950/40' : 'bg-slate-800/50'"
          >
            <span
              class="mt-0.5 shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-xs font-bold"
              :class="steps[i]?.completed
                ? 'bg-green-600 border-green-500 text-white'
                : 'border-slate-600 text-slate-500'"
            >
              {{ steps[i]?.completed ? '✓' : i + 1 }}
            </span>
            <div class="min-w-0">
              <p
                class="text-xs leading-relaxed"
                :class="steps[i]?.completed ? 'text-green-400 line-through' : 'text-slate-300'"
              >
                {{ step.description }}
              </p>
              <p v-if="!steps[i]?.completed" class="text-xs text-slate-500 mt-1 leading-relaxed">
                {{ step.hint }}
              </p>
            </div>
          </div>

          <!-- Completion message -->
          <div
            v-if="completedCount === totalCount && totalCount > 0"
            class="mt-4 p-3 bg-green-900/30 border border-green-700/50 rounded-lg text-center"
          >
            <p class="text-green-400 text-sm font-bold">🎉 レッスン完了！</p>
            <button
              @click="backToList"
              class="mt-2 text-xs text-green-500 hover:text-green-300 underline"
            >
              次のレッスンへ →
            </button>
          </div>
        </div>
      </div>
    </Transition>

  </aside>
</template>

<style scoped>
aside {
  position: relative;
}

.slide-left-enter-active,
.slide-left-leave-active,
.slide-right-enter-active,
.slide-right-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.slide-left-enter-from { transform: translateX(-100%); opacity: 0; }
.slide-left-leave-to  { transform: translateX(-100%); opacity: 0; }
.slide-right-enter-from { transform: translateX(100%); opacity: 0; }
.slide-right-leave-to  { transform: translateX(100%); opacity: 0; }
</style>
