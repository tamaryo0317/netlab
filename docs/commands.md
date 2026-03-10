# コマンド体系・プラグイン設計 — NetLab

## 設計原則

CLIエンジンとコマンドプラグインを完全に分離する。

```
CLIエンジン（cli/engine.ts）
  ├── コマンド受付・パース
  ├── バリデーション
  ├── コマンド履歴管理
  └── タブ補完

コマンドプラグイン（cli/plugins/）
  ├── linux.ts   ← Linux/iproute2 体系
  ├── cisco.ts   ← Cisco IOS 体系
  └── windows.ts ← Windows netsh/PowerShell 体系
```

- 同じシミュレーションエンジン（トポロジー・ping・VLAN等）はどの体系でも共通
- 新しいコマンド体系の追加 = プラグインファイルを1つ追加するだけ
- ユーザーはレッスン開始時にコマンド体系を選択できる

---

## 対応コマンド体系ロードマップ

| 体系 | フェーズ | 主な用途 |
|------|---------|---------|
| Linux / iproute2 | Phase 1（デフォルト） | LinuxサーバーのNW設定。インフラエンジニアの実務基礎 |
| Cisco IOS | Phase 3〜4 | ネットワーク機器の設定。CCNA/CCNP学習との連携 |
| Windows netsh / PowerShell | Phase 4 | Windowsサーバー管理者向け。オンプレWindows環境 |
| 将来拡張（JunOS等） | Phase 5以降 | プラグイン追加で随時拡張可能 |

---

## コマンド機能の対応表

| 機能 | Linux/iproute2 | Cisco IOS | Windows |
|------|----------------|-----------|---------|
| デバイス追加 | `add router R1` | `hostname R1`（config mode）| —（GUI補助） |
| IP設定 | `ip addr add 192.168.1.2/24 dev eth0` | `ip address 192.168.1.2 255.255.255.0` | `netsh interface ip set address` / `New-NetIPAddress` |
| ルート設定 | `ip route add 0.0.0.0/0 via 192.168.1.1` | `ip route 0.0.0.0 0.0.0.0 192.168.1.1` | `route add` / `New-NetRoute` |
| IF確認 | `ip addr show` / `ip link show` | `show ip interface brief` | `Get-NetIPAddress` |
| ルート確認 | `ip route show` | `show ip route` | `Get-NetRoute` |
| 疎通確認 | `ping 192.168.1.1` | `ping 192.168.1.1` | `ping` / `Test-Connection` |
| VLAN設定 | `vlan add 10 dev SW1` / `bridge vlan add` | `vlan database` / `switchport` | —（Phase 4以降） |
| ルート追加 | `ip route add 10.0.0.0/8 via 192.168.1.1` | `ip route 10.0.0.0 255.0.0.0 192.168.1.1` | `route add 10.0.0.0 mask 255.0.0.0 192.168.1.1` |

---

## 実装済みコマンド一覧（Linux/iproute2）

### NetLab 独自コマンド（構築系）

```bash
add router <name>           # ルーターを追加しキャンバスに描画
add switch <name>           # スイッチを追加
add pc <name>               # PCを追加
add server <name>           # サーバーを追加
connect <deviceA> <deviceB> # ケーブルで2台を接続。SVGリンクを描画
show topology               # 現在のトポロジー構成をテキストで表示
reset                       # キャンバス・設定をリセット
help                        # コマンド一覧を表示
clear                       # ターミナル出力をクリア
```

### Linux/iproute2 コマンド（設定・確認系）

```bash
ip addr add <cidr> dev <device>          # IPアドレスを設定
ip addr show [device]                    # IPアドレス一覧を表示
ip link set <device> up                  # インターフェースを有効化
ip link show [device]                    # インターフェース状態を確認
ip route add <prefix> via <gateway>      # スタティックルートを追加
ip route add default via <gateway>       # デフォルトルートを設定
ip route show [device]                   # ルーティングテーブルを表示
ping <ip>                                # 疎通確認（パケットアニメーション付き）
traceroute <ip>                          # ホップ表示・到達不可時は * * * timeout
ip neigh show [device]                   # ARP テーブルを表示
```

### VLAN コマンド（Phase 2）

```bash
vlan add <id> dev <switch>               # VLAN を作成してスイッチに割り当て
bridge vlan add dev <port> vid <id>      # ポートを VLAN に割り当て
ip link set <device> type vlan id <id>   # サブインターフェース設定（Router-on-a-Stick）
show vlan                                # VLAN一覧とメンバーデバイスを表示
```

### ACL/ファイアウォール コマンド（Phase 3）

```bash
iptables -A <chain> -p <proto> --dport <port> -j ACCEPT|DROP [dev <device>]
                                         # ACLルールを追加（INPUT/OUTPUT/FORWARD）
iptables -L [device]                     # ACLルール一覧を表示
```

### STP/LACP コマンド（Phase 4）

```bash
spanning-tree enable dev <switch>        # STPを有効化（リング検出・blocking割り当て）
show spanning-tree                       # STP状態・ブロッキングポートを表示

ip link add <bond> type bond mode 802.3ad dev <device>
                                         # LACPボンドインターフェースを作成
ip link set <peer> master <bond> dev <device>
                                         # デバイスをボンドグループに追加
show bonding                             # ボンドグループ状態を表示
```

### VRRP コマンド（Phase 4）

```bash
ip vrrp <id> ip <vip> dev <device>       # VRRPグループに仮想IPで参加
ip vrrp <id> priority <prio> dev <device> # VRRP優先度を設定（高い値がMASTER）
show vrrp                                # VRRPグループ・MASTER/BACKUP状態を表示
```

### OSPF コマンド（Phase 4）

```bash
ip ospf enable [area <area>] dev <device> # OSPFを有効化（同エリアで自動ネイバー）
ip ospf network <cidr> area <area> dev <device>
                                         # OSPFに広告するネットワークを追加
show ip ospf neighbor                    # OSPFネイバー一覧を表示
show ip ospf route                       # OSPF学習経路を表示
```

### BGP コマンド（Phase 4）

```bash
ip bgp as <asn> dev <device>             # デバイスのAS番号を設定
ip bgp neighbor <ip> remote-as <asn> dev <device>
                                         # BGPネイバーを追加（両側設定でEstablished）
show ip bgp summary                      # BGPピア一覧・状態を表示
show ip bgp                              # BGP経路テーブルを表示
```

### ロードバランサー コマンド（Phase 4）

```bash
lb create <device> [vip <ip>]            # ロードバランサーを作成
lb vip <ip> dev <device>                 # VIPを設定
lb backend add <name> <ip> dev <device>  # バックエンドサーバーを追加
show lb                                  # LB状態・バックエンド一覧を表示
```

---

## プラグインのインターフェース定義（TypeScript）

```typescript
// cli/types.ts
export interface CommandPlugin {
  name: string            // 'linux' | 'cisco' | 'windows'
  label: string           // UI表示名 'Linux/iproute2'
  commands: CommandDef[]
}

export interface CommandDef {
  pattern: RegExp         // マッチパターン
  execute: (args: string[], store: TopologyStore) => CommandResult
  hint: string            // タブ補完用ヒント
  description: string     // helpコマンド用説明
}

export interface CommandResult {
  success: boolean
  output: string          // ターミナル出力テキスト
  type: 'success' | 'error' | 'info'
}
```
