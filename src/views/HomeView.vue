<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="min-h-screen bg-canvas-bg flex flex-col items-center justify-center p-8">
    <div class="max-w-2xl w-full text-center">
      <h1 class="text-5xl font-bold text-blue-300 mb-3">🌐 NetLab</h1>
      <p class="text-slate-400 text-lg mb-12">
        ブラウザだけで学ぶ、インタラクティブなネットワーク構築学習サイト
      </p>

      <div class="grid grid-cols-2 gap-6">
        <!-- フリーモード -->
        <button
          @click="router.push('/free')"
          class="group flex flex-col items-center gap-4 bg-slate-800 border-2 border-slate-700 hover:border-emerald-500 rounded-2xl p-8 transition-all duration-200 cursor-pointer text-left"
        >
          <span class="text-5xl">🛠️</span>
          <div>
            <h2 class="text-xl font-bold text-emerald-400 group-hover:text-emerald-300 mb-2">
              フリーモード
            </h2>
            <p class="text-sm text-slate-400">
              自由にネットワークを構築・実験できます。ステップ制約なしで好きなコマンドを試せます。
            </p>
          </div>
          <span class="text-xs text-slate-500 bg-slate-700 px-3 py-1 rounded-full mt-auto">
            制約なし・自由構築
          </span>
        </button>

        <!-- レッスンモード -->
        <button
          @click="router.push('/lesson')"
          class="group flex flex-col items-center gap-4 bg-slate-800 border-2 border-slate-700 hover:border-blue-500 rounded-2xl p-8 transition-all duration-200 cursor-pointer text-left"
        >
          <span class="text-5xl">📚</span>
          <div>
            <h2 class="text-xl font-bold text-blue-400 group-hover:text-blue-300 mb-2">
              レッスンモード
            </h2>
            <p class="text-sm text-slate-400">
              ステップに沿って段階的にネットワーク知識を習得できます。Chapter 1〜2、全15レッスン。
            </p>
          </div>
          <span class="text-xs text-slate-500 bg-slate-700 px-3 py-1 rounded-full mt-auto">
            4レッスン公開中
          </span>
        </button>
      </div>

      <p class="text-slate-600 text-xs mt-10">
        Linux / iproute2 コマンド体系 · Vue 3 + TypeScript 製
      </p>
    </div>
  </div>
</template>
