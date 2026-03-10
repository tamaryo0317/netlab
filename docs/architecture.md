# 技術スタック・アーキテクチャ — NetLab

## フロントエンド

| 技術 | 用途 | 選定理由 |
|------|------|---------|
| Vue 3 + Composition API | UIフレームワーク | SFC（.vue）でテンプレート・ロジック・スタイルを1ファイルで管理。リアクティブなトポロジー更新に適合 |
| TypeScript | 型安全 | コマンドプラグインの型定義・デバイス型を厳密に管理 |
| Vite | ビルド・開発サーバー | HMRが高速。Vue 3 と公式に統合。Vercel デプロイとも相性が良い |
| Pinia | グローバル状態管理 | トポロジー状態・コマンド履歴・進捗をストアで一元管理 |
| Vue Router | ページルーティング | レッスン選択・進捗URLを管理。将来の認証ガード追加も容易 |
| Tailwind CSS | スタイリング | ユーティリティクラスで統一されたデザインを効率よく実装 |
| SVG（インライン） | トポロジー図・リンク・アニメーション | Vueテンプレート内で直接バインディングしリアルタイム更新 |

---

## インフラ・デプロイ

| 技術 | 用途 | 備考 |
|------|------|------|
| Vercel | フロントエンドホスティング | GitHub連携で自動デプロイ。無料枠で十分 |
| GitHub Actions | CI/CD | lint・typecheck・build を PR 時に自動実行 |
| Vercel Functions（将来） | サーバーレスAPI | ユーザー進捗保存・認証・AIヒントが必要になった時点で追加 |
| Supabase / PlanetScale（将来） | ユーザー進捗・スコア保存 | Vercel とネイティブ統合あり |

---

## アーキテクチャ方針

```
Phase 1〜3：フロントエンドのみ
  ├── Vercel に静的サイトとしてデプロイ
  └── シミュレーションロジックは全てクライアントサイドで完結

Phase 4以降：バックエンド追加
  ├── Vercel Functions で API Route を追加
  ├── 外部DB（Supabase）でユーザー進捗を保存
  └── バックエンドは最初から分離した設計で実装し、後付けでも破綻しない構造にする
```

---

## 画面・ルーティング構成

```
/            HomeView.vue        ホーム（フリーモード / レッスンモードの2択）
/free        WorkbenchView.vue   フリーモード（制約なし自由操作）
/lesson      LessonView.vue      レッスンモード（左パネルでレッスン選択）
```

### モード別レイアウト

| エリア | フリーモード (`/free`) | レッスンモード (`/lesson`) |
|--------|----------------------|--------------------------|
| ヘッダー | 「フリーモード」表示 | レッスン番号・タイトル表示 |
| 左パネル | なし | レッスン一覧 ↔ ステップ（スライド切り替え） |
| 中央キャンバス | SVGトポロジー | SVGトポロジー |
| 右パネル | クイックコマンド一覧 | レッスンのゴール・トポロジー情報 |
| 下部ターミナル | CLIターミナル | CLIターミナル |

### 左パネルの動作（レッスンモード）

1. **一覧モード（初期）**: Chapter別レッスンリスト。完了済み=緑チェック、選択中=青ハイライト
2. レッスン選択 → スライドアニメーションで**ステップモード**へ切り替わり、同時にトポロジーをリセット
3. **ステップモード**: ステップ一覧＋プログレスバー表示。「← レッスン一覧に戻る」で一覧に戻れる
4. 全ステップ完了時: 完了メッセージ＋次レッスンへのリンク

---

## 状態管理設計（Pinia Stores）

### topology.ts（トポロジー状態）

```typescript
interface Device {
  id: string
  type: 'router' | 'switch' | 'pc' | 'server'
  name: string
  x: number           // SVGキャンバス上のX座標
  y: number           // SVGキャンバス上のY座標
  interfaces: NetInterface[]
}

interface NetInterface {
  id: string
  name: string        // 'eth0', 'GigabitEthernet0/0' 等
  ip?: string         // CIDR表記 '192.168.1.2/24'
  vlanId?: number
  up: boolean
}

interface Link {
  id: string
  from: string        // Device.id
  to: string          // Device.id
  fromPort?: string   // NetInterface.id
  toPort?: string
  isTrunk: boolean
  lagGroupId?: string // LACPボンドグループ
}

interface VlanConfig {
  id: number
  name: string
  color: string       // 背景色（半透明）
  strokeColor: string // 枠線色
}

interface RouteEntry {
  prefix: string      // CIDR or 'default'
  via: string         // ゲートウェイIP
  dev?: string        // 出力デバイス名
}

interface AclRule {
  chain: 'INPUT' | 'OUTPUT' | 'FORWARD'
  protocol?: string
  dstPort?: number
  srcCidr?: string
  dstCidr?: string
  action: 'ACCEPT' | 'DROP'
}

interface PingEvent {
  id: string
  fromDeviceId?: string
  toDeviceId?: string
  targetIp: string
  success: boolean
}

// Phase 4 冗長化・HA型
interface StpLink { linkId: string; state: 'forwarding' | 'blocking' }
interface BondGroup { id: string; deviceName: string; members: string[] }
interface VrrpGroup {
  groupId: number; deviceName: string; vip: string
  priority: number; state: 'MASTER' | 'BACKUP'
}
interface OspfConfig { deviceName: string; area: string; networks: string[]; neighbors: string[] }
interface BgpConfig { deviceName: string; asn: number; neighbors: { ip: string; remoteAs: number; state: string }[] }
interface LbBackend { name: string; ip: string }
interface LbConfig { deviceName: string; vip: string; backends: LbBackend[] }

interface TopologyState {
  devices: Device[]
  links: Link[]
  vlans: Record<number, VlanConfig>
  routingTables: Record<string, RouteEntry[]>  // device.name → routes
  aclRules: Record<string, AclRule[]>          // device.name → rules
  lastPingEvent: PingEvent | null
  // Phase 4
  stpLinks: StpLink[]
  bondGroups: BondGroup[]
  vrrpGroups: VrrpGroup[]
  ospfConfigs: OspfConfig[]
  bgpConfigs: BgpConfig[]
  lbConfigs: LbConfig[]
}
```

### terminal.ts（ターミナル状態）

```typescript
interface TerminalState {
  history: string[]       // コマンド履歴（↑↓キー用）
  historyIndex: number
  output: OutputLine[]    // 表示中の出力行
  activePlugin: 'linux' | 'cisco' | 'windows'
}
```

### lesson.ts（レッスン進捗）

```typescript
interface LessonState {
  currentLesson: number
  steps: StepStatus[]   // 各ステップの達成状況
  completedLessons: number[]
}
```

---

## Vercel デプロイ設定

```json
// vercel.json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

GitHub の `main` ブランチへの push で自動デプロイが走る。
PR 時は Preview URL が自動生成される。
