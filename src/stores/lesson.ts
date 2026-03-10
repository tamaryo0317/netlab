import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { lessons } from '@/lessons'

export interface StepStatus {
  stepId: string
  completed: boolean
}

export const useLessonStore = defineStore('lesson', () => {
  const currentLessonId = ref(1)
  const stepStatuses = ref<Record<string, StepStatus[]>>({})
  const completedLessons = ref<number[]>([])

  const currentLesson = computed(() => lessons.find(l => l.id === currentLessonId.value))

  const currentSteps = computed(() => {
    const lesson = currentLesson.value
    if (!lesson) return []
    const key = String(lesson.id)
    if (!stepStatuses.value[key]) {
      stepStatuses.value[key] = lesson.steps.map(s => ({ stepId: s.id, completed: false }))
    }
    return stepStatuses.value[key]
  })

  function completeStep(stepId: string) {
    const lesson = currentLesson.value
    if (!lesson) return
    const key = String(lesson.id)
    if (!stepStatuses.value[key]) {
      stepStatuses.value[key] = lesson.steps.map(s => ({ stepId: s.id, completed: false }))
    }
    const step = stepStatuses.value[key].find(s => s.stepId === stepId)
    if (step) step.completed = true

    // check if all steps completed
    if (stepStatuses.value[key].every(s => s.completed)) {
      if (!completedLessons.value.includes(lesson.id)) {
        completedLessons.value.push(lesson.id)
      }
    }
  }

  function setLesson(id: number) {
    currentLessonId.value = id
  }

  return {
    currentLessonId,
    stepStatuses,
    completedLessons,
    currentLesson,
    currentSteps,
    completeStep,
    setLesson,
  }
})
