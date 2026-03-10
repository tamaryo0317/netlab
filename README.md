# NetLab — ネットワーク学習サイト

ブラウザだけで CLI を打ってネットワークを構築・学習できるインタラクティブサイト。

**本番サイト**: https://netlab-jade.vercel.app/

---

## 概要

NetLab は「ITエンジニア入門者がブラウザだけで本物に近いネットワーク構築体験を積める」学習プラットフォームです。コマンドを打つと右のキャンバスにトポロジーがリアルタイムで描画され、概念と実操作を同時に学べます。

**2つのモード**

- **フリーモード** — 制約なし。自由にネットワークを組んで試せる
- **レッスンモード** — Chapter 1〜2 / 全15レッスンのガイド付き学習

---

## レッスン構成

### Chapter 1 — ネットワーク構築基礎

| # | タイトル | 内容 |
|---|----------|------|
| 01 | 物理設計と機器配置 | add / connect でデバイスを追加・接続 |
| 02 | IPアドレス設計 | ip addr add / ip addr show |
| 03 | デフォルトGW・ルーティング基礎 | ip route add / ping |
| 04 | インターネット接続（NAT/デフォルトルート） | pseudo-Internet (8.8.8.8) への ping |
| 05 | VLAN設計とセグメント分割 | vlan add / bridge vlan add |
| 06 | VLAN間ルーティング（Router-on-a-Stick） | サブインターフェース・トランク |
| 07 | 障害切り分け・デバッグ | 壊れたネットワークを修復するシナリオ |
| 08 | ACL・ファイアウォール基礎 | iptables -A / iptables -L |

### Chapter 2 — 冗長化・HA（高可用性）設計

| # | タイトル | 内容 |
|---|----------|------|
| 09 | スイッチ冗長化（STP/RSTP） | spanning-tree enable / ブロッキングポート可視化 |
| 10 | リンクアグリゲーション（LACP） | ip link add bond / ip link set master |
| 11 | ゲートウェイ冗長化（VRRP） | ip vrrp / 仮想IP・MASTER選出 |
| 12 | 動的ルーティング（OSPF） | ip ospf enable / 自動ネイバー・経路広告 |
| 13 | BGPとAS間ルーティング | ip bgp as / ip bgp neighbor |
| 14 | ロードバランサー（L4/L7） | lb create / lb backend add / ファンアウト表示 |
| 15 | HA構成の総合演習 | VRRP + OSPF + LB の多層冗長構成 |

---

## 機能

- **CLIターミナル** — Linux/iproute2 コマンド体系。↑↓で履歴、Tab でデバイス名補完
- **SVGトポロジーキャンバス** — コマンドと同期してリアルタイム更新。デバイスはドラッグで移動可能
- **ping アニメーション** — 成功（緑）・失敗（赤）のパケット光点が 60fps でアニメーション
- **VLAN ゾーン** — VLANごとに色分けされた背景ゾーンを表示
- **STP 可視化** — ブロッキングポートをオレンジ破線で表示
- **VRRP バッジ** — MASTER デバイスに仮想IP を表示
- **LB ファンアウト** — ロードバランサーからバックエンドへのシアン破線
- **ターミナルリサイズ** — ドラッグで高さを自由に変更（80px〜700px）

---

## 技術スタック

| 技術 | 用途 |
|------|------|
| Vue 3 + Composition API + TypeScript | UIフレームワーク |
| Vite | ビルド・開発サーバー |
| Pinia | グローバル状態管理 |
| Vue Router | ページルーティング |
| Tailwind CSS | スタイリング |
| SVG（インライン） | トポロジー図・リンク・アニメーション |
| Vercel | フロントエンドホスティング |

---

## 開発

```bash
npm install
npm run dev      # 開発サーバー起動 (http://localhost:5173)
npm run build    # 本番ビルド
npm run typecheck # TypeScript 型チェック
npm run lint     # ESLint チェック
```

---

## ドキュメント

- [`docs/requirements.md`](docs/requirements.md) — プロダクト全体要件
- [`docs/lessons.md`](docs/lessons.md) — レッスン構成（Chapter 1〜2、全15レッスン）
- [`docs/commands.md`](docs/commands.md) — コマンド体系・プラグイン設計
- [`docs/architecture.md`](docs/architecture.md) — 技術スタック・デプロイ構成
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — 変更履歴
