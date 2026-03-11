# NetLab — ネットワーク学習サイト

## プロジェクト概要

ブラウザだけで CLI を打ってネットワークを構築・学習できるインタラクティブサイト。
ITエンジニア入門者が「コマンドを入力→キャンバスにトポロジーが描画される」体験を通じて、
実務で使えるネットワーク知識を段階的に習得することを目的とする。

詳細な要件・設計は以下を参照：
- @docs/requirements.md — プロダクト全体要件
- @docs/lessons.md     — レッスン構成（Chapter 1〜2、全15レッスン）
- @docs/commands.md    — コマンド体系・プラグイン設計
- @docs/architecture.md — 技術スタック・デプロイ構成

---

## 技術スタック


- **フレームワーク**: Vue 3 + Composition API + TypeScript
- **ビルド**: Vite
- **状態管理**: Pinia
- **ルーティング**: Vue Router
- **スタイル**: Tailwind CSS
- **トポロジー描画**: SVG（インライン、Vueテンプレートで直接バインド）
- **デプロイ**: Vercel（フロントエンドのみ、静的サイト）

---

## 開発コマンド

```bash
npm run dev      # 開発サーバー起動 (http://localhost:5173)
npm run build    # 本番ビルド
npm run preview  # ビルド結果をローカルプレビュー
npm run lint     # ESLint チェック
npm run typecheck # TypeScript 型チェック
```

---

## ディレクトリ構成

```
src/
├── views/
│   ├── HomeView.vue       # ホーム（フリーモード / レッスンモードの2択）
│   ├── WorkbenchView.vue  # フリーモード（/free）
│   └── LessonView.vue     # レッスンモード（/lesson）
├── components/
│   ├── canvas/        # SVGトポロジーキャンバス
│   ├── terminal/      # CLIターミナルエリア
│   ├── panels/        # 左パネル（レッスン選択・進捗）・右パネル
│   └── ui/            # 共通UIコンポーネント
├── stores/
│   ├── topology.ts    # デバイス・リンク状態（Pinia）
│   ├── terminal.ts    # コマンド履歴・出力（Pinia）
│   └── lesson.ts      # レッスン進捗（Pinia）
├── cli/
│   ├── engine.ts      # CLIコアエンジン（パース・バリデーション・履歴）
│   └── plugins/
│       ├── linux.ts   # Linux/iproute2 コマンド定義（Phase 1 デフォルト）
│       ├── cisco.ts   # Cisco IOS コマンド定義（Phase 3〜4）
│       └── windows.ts # Windows netsh/PowerShell（Phase 4）
├── lessons/
│   └── index.ts       # レッスン定義データ（ロジックと分離）
├── router/
│   └── index.ts
└── App.vue
```

---

## 設計原則・コーディング規約

- **CLIエンジンとコマンドプラグインは必ず分離する**
  エンジン（`cli/engine.ts`）はコマンド体系に依存しない。
  プラグインファイルを1つ追加するだけで新しいコマンド体系を追加できること。

- **トポロジー状態はすべて Pinia（topology store）で管理する**
  コンポーネントがローカル状態でデバイス情報を持つことを禁止。

- **レッスン定義はデータとして外出しする**
  `src/lessons/index.ts` にデータとして定義し、UIロジックと混在させない。

- **TypeScript strict モード。`any` 型は使用禁止**

- **コンポーネントは SFC（.vue）形式。`<script setup>` 構文を使う**

---

## デプロイルール

コードを変更・修正した際は、**必ず以下を実行すること**。

1. 変更ファイルをステージング・コミット（`git add` → `git commit`）
2. `main` ブランチへプッシュ（`git push origin main`）
3. Vercel が自動デプロイするので、完了後に本番URL（https://netlab-jade.vercel.app/）で動作確認

> ユーザーから明示的に「pushして」「デプロイして」と指示された場合に限らず、
> コード修正が完了したタイミングで毎回コミット・プッシュまで行うこと。

---

## ドキュメント管理ルール

コードを変更・修正した際は、**必ず以下を同時に行う**こと。

### 1. 変更履歴を `docs/CHANGELOG.md` に追記する

- 新しいエントリは**ファイルの先頭（最新が上）**に追加する
- バージョン番号とISODate（例: `[0.2.0] — 2026-03-10`）を記載する
- 記載する内容：
  - 変更の種別（追加 / 変更 / 修正 / 削除）
  - 変更前後の動作の差分
  - 変更したファイル名
  - バグ修正の場合は**原因と修正内容**も記述する

### 2. 関連する `docs/` ファイルを最新状態に更新する

| 変更の種類 | 更新するファイル |
|-----------|----------------|
| 画面構成・ルーティング・コンポーネント設計の変更 | `docs/architecture.md` |
| コマンド追加・仕様変更 | `docs/commands.md` |
| レッスン内容・ゴール・ステップの変更 | `docs/lessons.md` |
| 機能要件・非機能要件の変更 | `docs/requirements.md` |

> **原則**: コードが正であり、docsはコードに追従する。
> ただし設計を先に決める場合はdocsを先に更新してからコードを書く。

---

## 実装済みフェーズ

**全フェーズ完了（2026-03-10）**

| フェーズ | 内容 | ステータス |
|---------|------|----------|
| Phase 1 | CLIコア + Lesson 01〜04（基本構築・IP設定・ルーティング・NAT） | ✅ 完了 |
| Phase 2 | VLAN + Lesson 05〜06（セグメント分割・Router-on-a-Stick） | ✅ 完了 |
| Phase 3 | 障害切り分け・ACL + Lesson 07〜08（デバッグ・iptables） | ✅ 完了 |
| Phase 4 | 冗長化・HA + Lesson 09〜15（STP/LACP/VRRP/OSPF/BGP/LB） | ✅ 完了 |

本番URL: https://netlab-jade.vercel.app/
GitHub:  https://github.com/tamaryo0317/netlab

---

## 重要な注意事項

- GUIのドラッグ＆ドロップはキャンバス上のデバイス移動のみ実装済み。CLIコマンドのエコーバックは将来対応。
- バックエンドは現時点では不要。将来の Vercel Functions 追加（進捗保存・認証・AI ヒント）を見据えた設計を維持する。
- `src/lessons/` のデータ定義は変更しやすい形にしておく（JSONに移行できる構造）。
- cisco.ts / windows.ts プラグインは将来フェーズ（Phase 5以降）で追加予定。現在は linux.ts のみ有効。
