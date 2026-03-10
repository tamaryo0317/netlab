# CHANGELOG — NetLab

変更は新しいものが上に来るよう記述する。

本番URL: https://netlab-jade.vercel.app/
GitHub:  https://github.com/tamaryo0317/netlab

---

## [0.6.0] — 2026-03-10

### 追加: Phase 4 — 冗長化・HA（Lesson 09〜15）

**変更ファイル**: `src/stores/topology.ts`, `src/cli/plugins/linux.ts`, `src/components/canvas/TopologyCanvas.vue`, `src/lessons/index.ts`

#### 新規型定義（topology.ts）
StpLink / BondGroup / VrrpGroup / OspfConfig / BgpConfig / LbBackend / LbConfig

#### 新規アクション（topology.ts）
- STP: `enableStp`, `getStpState`（リング検出・blocking割り当て）
- LACP: `createBond`, `addBondMember`
- VRRP: `addVrrpMember`（最高優先度を自動MASTER選出）
- OSPF: `enableOspf`（同エリアルーターを自動ネイバー）, `addOspfNetwork`
- BGP: `setBgpAs`, `addBgpNeighbor`（両側設定でEstablished）
- LB: `createLb`, `addLbBackend`

#### 新規CLIコマンド（linux.ts）
- `spanning-tree enable dev <sw>` / `show spanning-tree`
- `ip link add <bond> type bond mode 802.3ad dev <device>` / `ip link set <peer> master <bond> dev <device>` / `show bonding`
- `ip vrrp <id> ip <vip> dev <device>` / `ip vrrp <id> priority <prio> dev <device>` / `show vrrp`
- `ip ospf enable [area <area>] dev <device>` / `ip ospf network <cidr> area <area> dev <device>` / `show ip ospf neighbor` / `show ip ospf route`
- `ip bgp as <asn> dev <device>` / `ip bgp neighbor <ip> remote-as <asn> dev <device>` / `show ip bgp summary` / `show ip bgp`
- `lb create <device> [vip <ip>]` / `lb vip <ip> dev <device>` / `lb backend add <name> <ip> dev <device>` / `show lb`

#### キャンバス可視化（TopologyCanvas.vue）
- STP blocking リンク: オレンジ破線＋BLOCKINGラベル
- VRRP VIP: マスターデバイス上に👑VIPラベル
- LB ファンアウト: LBデバイスからバックエンドへシアン破線

#### レッスン追加（lessons/index.ts）
- Lesson 09: スイッチ冗長化（STP/RSTP）- リング3スイッチシナリオ
- Lesson 10: リンクアグリゲーション（LAG/LACP）- 2リンクボンディングシナリオ
- Lesson 11: ゲートウェイ冗長化（VRRP）- R1/R2デュアルルーターシナリオ
- Lesson 12: 動的ルーティング（OSPF）- 三角ルーター + サーバーシナリオ
- Lesson 13: BGPとAS間ルーティング - eBGPデュアルASシナリオ
- Lesson 14: ロードバランサー（L4/L7）- VIP + 2バックエンドシナリオ
- Lesson 15: HA構成の総合演習 - VRRP + OSPF + LBの多層冗長構成

---

## [0.5.0] — 2026-03-10

### 追加: Phase 3 — 障害切り分け・ACL/ファイアウォール

**変更ファイル**: `src/stores/topology.ts`, `src/cli/plugins/linux.ts`, `src/lessons/index.ts`, `src/components/panels/LeftPanel.vue`, `src/cli/engine.ts`

#### topology.ts
- `AclRule` 型追加（chain, srcCidr, dstCidr, protocol, dstPort, action）
- `aclRules` リアクティブ状態追加（device.name → AclRule[]）
- `addAclRule / getAclRules / getAllAclRules` アクション追加
- `LessonScenario` を読み込む `loadScenario(scenario)` アクション追加
  - デバイス・リンク・ルートを一括セットアップ、ifDown で DOWN 状態のIF配置も対応

#### linux.ts（CLIプラグイン）
- `traceroute <ip>` コマンド追加: ホップ表示・到達不可時は * * * timeout
- `ip neigh show [device]` コマンド追加: 同一サブネットの ARP エントリを擬似表示
- `iptables -A <chain> [...] -j ACCEPT|DROP [dev <device>]` コマンド追加
- `iptables -L [device]` コマンド追加: ACLルール一覧表示
- `ping` コマンドに ACL チェック追加: ICMP DROP ルールがある場合は Packet filtered エラー
- `cidrContains(cidr, ip)` ヘルパー関数追加

#### lessons/index.ts
- `ScenarioDevice`, `LessonScenario` 型追加
- `Lesson` に `initialScenario?: LessonScenario` フィールド追加
- Lesson 07「障害切り分け・デバッグ」（6ステップ, phase 3）: PC1のIF DOWN・IP未設定・ルートなしの3重障害シナリオ
- Lesson 08「ACL・ファイアウォール基礎」（6ステップ, phase 3）: FW1経由の2サブネット構成、iptablesでHTTP許可/SSH DROP/ICMP DROPを設定

#### LeftPanel.vue
- `selectLesson()` が `initialScenario` を持つレッスン選択時に `topologyStore.loadScenario()` を呼び出し
- シナリオ説明文をターミナルに `system` タイプで出力

---

## [0.4.0] — 2026-03-10

### 追加: Phase 2 VLAN機能

**変更ファイル**: `src/stores/topology.ts`, `src/cli/plugins/linux.ts`, `src/components/canvas/TopologyCanvas.vue`, `src/lessons/index.ts`, `src/components/panels/RightPanel.vue`

#### topology.ts
- `VlanConfig` 型を追加（`id`, `name`, `color`, `strokeColor`）
- `vlans` の型を `Record<number, VlanConfig>` に更新
- `addVlan(id, name)` アクション追加: VLAN IDに応じてカラーパレットから自動割り当て（8色ローテーション）
- `setPortVlan(deviceName, ifName, vlanId)` アクション追加: インターフェースにVLAN IDを設定
- `setTrunk(deviceNameA, deviceNameB)` アクション追加: 2デバイス間リンクを trunk に設定
- `getVlanMembers(vlanId)` アクション追加: 指定VLANのメンバーデバイス一覧を返す

#### linux.ts（CLIプラグイン）
- `vlan add <id> dev <switch>` コマンド追加: VLAN作成とスイッチへの割り当て
- `bridge vlan add dev <port> vid <id>` コマンド追加: ポートをVLANに割り当て
- `ip link set <device> type vlan id <id>` コマンド追加: サブインターフェース設定（Router-on-a-Stick用）
- `show vlan` コマンド追加: VLAN一覧とメンバーデバイスをテキスト表示
- `help` テキストにVLANコマンドセクションを追記

#### TopologyCanvas.vue
- `vlanZones` computed を追加: VLANメンバーデバイスのバウンディングボックスを計算（padding 80px）
- SVGにVLANゾーンを背景として描画（破線枠 + 半透明塗りつぶし + VLANラベル）

#### lessons/index.ts
- Lesson 05「VLAN設計とセグメント分割」（7ステップ, phase 2）を追加
- Lesson 06「VLAN間ルーティング（Router-on-a-Stick）」（7ステップ, phase 2）を追加

#### RightPanel.vue
- `vlanList` computed を追加
- VLAN一覧をカラードットと共にサイドパネルに表示（VLANが存在する場合のみ）

---

## [0.3.1] — 2026-03-10

### インフラ: GitHub + Vercel デプロイ完了

- GitHub リポジトリ作成: https://github.com/tamaryo0317/netlab
- Vercel 本番デプロイ: https://netlab-jade.vercel.app/
- main ブランチへの push で自動デプロイが走る設定

---

## [0.3.0] — 2026-03-10

### 追加: キャンバスでデバイスをドラッグして移動できる

**変更ファイル**: `src/components/canvas/TopologyCanvas.vue`, `src/stores/topology.ts`

- デバイスノードを掴んでドラッグすると自由に配置を変更できる
- Pointer Events API（`setPointerCapture`）を使用しており、SVG外にカーソルが出てもドラッグが継続する
- リンク線はデバイス位置の computed に依存しているため、移動と同時に自動追従する
- `topology.ts` に `moveDevice(id, x, y)` アクションを追加

### 追加: ping コマンド実行時にSVGキャンバス上でパケットアニメーション

**変更ファイル**: `src/stores/topology.ts`, `src/cli/types.ts`, `src/cli/plugins/linux.ts`, `src/components/terminal/Terminal.vue`, `src/components/canvas/TopologyCanvas.vue`

**アーキテクチャ**:
1. `linux.ts` の ping コマンドが `CommandResult.animation` フィールドに送信元/宛先デバイスID・成功/失敗情報を格納
2. `Terminal.vue` が `result.animation` を受け取り `topologyStore.triggerPing()` を呼び出す
3. `TopologyCanvas.vue` が `store.lastPingEvent` を watch してアニメーションを再生

**アニメーション仕様**:
- 成功時（緑の光点）: 往路 600ms → 折り返して復路 500ms → フェードアウト
- 失敗時（赤の光点）: 途中（40%地点）まで進み 400ms でフェードアウト
- `requestAnimationFrame` + イーズイン/アウト補間で 60fps を維持
- 複数 ping の並行アニメーションに対応（`particles` 配列で管理）
- `onUnmounted` で RAF をキャンセル（メモリリークなし）

**外部IP（8.8.8.8等）への ping**:
- キャンバス右上に常設の「🌐 Internet」ノードを配置
- 宛先がキャンバス上にないIPへの ping はこのノードを終点としてアニメーション

**topology.ts の追加**:
- `PingEvent` 型（`id`, `fromDeviceId`, `toDeviceId?`, `targetIp`, `success`）
- `lastPingEvent` リアクティブ状態
- `triggerPing(event)` アクション

**types.ts の追加**:
- `PingAnimationEvent` 型
- `CommandResult.animation?: PingAnimationEvent` フィールド

### 改善: タブ補完がデバイス名を動的に候補として提示

**変更ファイル**: `src/cli/engine.ts`

- `connect R1 <Tab>` → 登録済みデバイス名（SW1, PC1 など）を候補表示
- `ip addr add 192.168.1.1/24 dev <Tab>` → デバイス名を補完
- `ip link set <Tab>` / `ip link show <Tab>` / `ip addr show <Tab>` / `ip route show <Tab>` も対応
- デバイス名補完が不要なコンテキストでは従来通りコマンドhintの前方一致
- デバイス名コンテキスト判定は `DEVICE_ARG_PATTERNS` 配列で定義（正規表現ベース）

## [0.2.1] — 2026-03-10

### 追加: ターミナルパネルの高さをドラッグでリサイズ可能に

**変更ファイル**: `src/components/terminal/Terminal.vue`

- ターミナル上部にリサイズハンドル（グレーのバー）を追加
- ハンドルを上下にドラッグすることでターミナルの高さをリアルタイムに変更できる
- 初期高さ: 208px（変更前と同じ h-52 相当）
- 最小高さ: 80px（入力バーだけ残る）
- 最大高さ: 700px
- ドラッグ中は `window` に `mousemove` / `mouseup` をアタッチし、パネル外でマウスを離しても正しく動作する
- `onUnmounted` でイベントリスナーをクリーンアップ

---

## [0.2.0] — 2026-03-10

### 変更: ナビゲーション構造の刷新

**変更前**
- `/` ホーム画面にレッスン一覧を表示し、クリックで `/lesson/:id` へ遷移

**変更後**
- `/` ホーム画面は「フリーモード」「レッスンモード」の2択のみ
- `/free` フリーモード（`WorkbenchView.vue`）: 制約なしで自由に操作できるキャンバス
- `/lesson` レッスンモード（`LessonView.vue`）: 左パネル内でレッスンを選択・進行

**追加ファイル**
- `src/views/WorkbenchView.vue` — フリーモード専用ビュー（左パネルなし）

**変更ファイル**
- `src/router/index.ts` — ルート定義を `/`, `/free`, `/lesson` の3本に変更
- `src/views/HomeView.vue` — 2択カードUIに全面刷新
- `src/views/LessonView.vue` — URLパラメータ廃止、左パネルでレッスン選択
- `src/components/ui/AppHeader.vue` — `mode: 'free' | 'lesson'` プロップを追加
- `src/components/panels/RightPanel.vue` — `mode` プロップ追加。フリーモード時はクイックコマンド表示、レッスン時はゴール表示

### 変更: 左パネルの動的レッスン選択UI

**変更ファイル**: `src/components/panels/LeftPanel.vue`

- **一覧モード**: Chapter別にレッスンをリスト表示。完了済みは緑チェック、選択中は青ハイライト
- **ステップモード**: レッスン選択後にスライドアニメーション（`<Transition>`）でステップ画面へ切り替わり
- プログレスバーで進捗（完了ステップ数/全ステップ数）を表示
- 全ステップ完了時に完了メッセージ＋次レッスンへのリンクを表示
- 「← レッスン一覧に戻る」ボタンでいつでも別レッスンに切り替え可能（トポロジーはリセット）

### 修正: `ping 8.8.8.8` がエラーになるバグ

**バグの原因**
`ping` コマンドが「最初にIPアドレスを持つデバイス」をsourceに選んでいた。
Lesson 4 でGWを先に追加してIPを設定すると、GWがsourceに選ばれるが、GWにはデフォルトルートがないため外部IPへのpingが常に失敗していた。

**修正内容** (`src/cli/plugins/linux.ts`)
- `canPing(from, to, store)` 関数を廃止
- `findSource(to, store)` 関数を新設。以下の優先順位でsourceデバイスを決定:
  1. 外部IP（非プライベートIP）の場合 → **デフォルトルートを持つ**デバイスを優先選択
  2. プライベートIPの場合 → 同一サブネットのインターフェースを持つデバイスを選択
  3. いずれも見つからない場合 → IPを持つ最初のデバイスをfallbackとして使用（unreachable扱い）
- 失敗時に外部IP専用のヒントメッセージ（デフォルトルート設定を促す）を表示

---

## [0.1.0] — 2026-03-10

### 追加: Phase 1 初期セットアップ

Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS によるプロジェクト初期構築。

**実装内容**
- CLIエンジン (`src/cli/engine.ts`) とLinuxプラグイン (`src/cli/plugins/linux.ts`) の分離設計
- Pinia ストア: `topology.ts` / `terminal.ts` / `lesson.ts`
- レッスン定義データ (`src/lessons/index.ts`): Lesson 01〜04
- SVGトポロジーキャンバス (`TopologyCanvas.vue`)
- CLIターミナル (`Terminal.vue`): コマンド履歴（↑↓）、タブ補完、エラーヒント
- `vercel.json` デプロイ設定

**実装済みコマンド (Linux/iproute2)**
- `add router/switch/pc/server <name>` / `connect <A> <B>` / `show topology`
- `ip addr add/show` / `ip link set/show` / `ip route add/show` / `ping` / `clear` / `reset` / `help`
