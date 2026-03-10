export interface LessonStep {
  id: string
  description: string
  hint: string
  checkCondition?: string // どのコマンドが実行されたかのキーワード
}

export interface Lesson {
  id: number
  chapter: number
  title: string
  description: string
  objectives: string[]
  steps: LessonStep[]
  phase: number
  initialScenario?: LessonScenario
}

export interface ScenarioDevice {
  type: 'router' | 'switch' | 'pc' | 'server'
  name: string
  x: number
  y: number
  ip?: string       // eth0 に設定するIP（CIDR形式）
  ifDown?: boolean  // true の場合 eth0 を DOWN 状態で配置
}

export interface LessonScenario {
  description: string  // シナリオの説明（ターミナルに表示）
  devices: ScenarioDevice[]
  links: [string, string][]           // [deviceNameA, deviceNameB]
  routes?: { deviceName: string; prefix: string; via: string }[]
}

export const lessons: Lesson[] = [
  {
    id: 1,
    chapter: 1,
    title: '物理設計と機器配置',
    description: '機器の種類（PC/スイッチ/ルーター/サーバー）の役割を学び、物理的な接続の考え方を理解します。',
    objectives: [
      '3種類以上のネットワーク機器を追加できる',
      '機器同士をケーブルで接続できる',
    ],
    steps: [
      {
        id: 'l01-s01',
        description: 'ルーターを1台追加する: `add router R1`',
        hint: '`add router <名前>` コマンドでルーターを追加します。例: add router R1',
        checkCondition: 'add router',
      },
      {
        id: 'l01-s02',
        description: 'スイッチを1台追加する: `add switch SW1`',
        hint: '`add switch <名前>` コマンドでスイッチを追加します。例: add switch SW1',
        checkCondition: 'add switch',
      },
      {
        id: 'l01-s03',
        description: 'PCを1台追加する: `add pc PC1`',
        hint: '`add pc <名前>` コマンドでPCを追加します。例: add pc PC1',
        checkCondition: 'add pc',
      },
      {
        id: 'l01-s04',
        description: 'R1 と SW1 を接続する: `connect R1 SW1`',
        hint: '`connect <機器A> <機器B>` コマンドでケーブル接続します。',
        checkCondition: 'connect',
      },
      {
        id: 'l01-s05',
        description: 'SW1 と PC1 を接続する: `connect SW1 PC1`',
        hint: '同様に SW1 と PC1 を接続します。',
        checkCondition: 'connect',
      },
    ],
    phase: 1,
  },
  {
    id: 2,
    chapter: 1,
    title: 'IPアドレス設計',
    description: 'IPアドレス・サブネットマスク・CIDR表記を学び、同一ネットワークの概念を理解します。',
    objectives: [
      'すべてのデバイスにIPアドレスを設定できる',
      'ip addr show でIPを確認できる',
    ],
    steps: [
      {
        id: 'l02-s01',
        description: 'ルーターにIPを設定: `ip addr add 192.168.1.1/24 dev R1`',
        hint: '`ip addr add <CIDR> dev <デバイス名>` でIPを設定します。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l02-s02',
        description: 'PCにIPを設定: `ip addr add 192.168.1.100/24 dev PC1`',
        hint: 'ルーターと同じサブネット（192.168.1.0/24）内のアドレスを設定します。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l02-s03',
        description: 'IPアドレスを確認: `ip addr show`',
        hint: '`ip addr show` で設定済みのIPアドレスを一覧表示します。',
        checkCondition: 'ip addr show',
      },
    ],
    phase: 1,
  },
  {
    id: 3,
    chapter: 1,
    title: 'デフォルトゲートウェイとルーティング基礎',
    description: 'ゲートウェイの役割を理解し、ip route コマンドでルーティングを設定します。',
    objectives: [
      'デフォルトルートを設定できる',
      'PCからルーターへのpingが成功する',
    ],
    steps: [
      {
        id: 'l03-s01',
        description: 'デフォルトルートを設定: `ip route add default via 192.168.1.1 dev PC1`',
        hint: '`ip route add default via <GW-IP> dev <デバイス名>` でデフォルトゲートウェイを設定します。',
        checkCondition: 'ip route add',
      },
      {
        id: 'l03-s02',
        description: 'ルーティングテーブルを確認: `ip route show`',
        hint: '`ip route show` で設定したルートを確認します。',
        checkCondition: 'ip route show',
      },
      {
        id: 'l03-s03',
        description: 'pingで疎通確認: `ping 192.168.1.1`',
        hint: '`ping <IP>` でネットワーク疎通を確認します。',
        checkCondition: 'ping',
      },
    ],
    phase: 1,
  },
  {
    id: 4,
    chapter: 1,
    title: 'インターネット接続（NAT/デフォルトルート）',
    description: 'パブリックIPとプライベートIPの違い、NATの概念、デフォルトルートの設定を学びます。',
    objectives: [
      'NATの概念を理解する',
      'PCから疑似インターネット（8.8.8.8）へのpingが成功する',
    ],
    steps: [
      {
        id: 'l04-s01',
        description: 'インターネット接続用ルーターを追加: `add router GW`',
        hint: 'インターネットゲートウェイとなるルーターを追加します。',
        checkCondition: 'add router',
      },
      {
        id: 'l04-s02',
        description: 'GWにパブリックIPを設定: `ip addr add 203.0.113.1/24 dev GW`',
        hint: '203.0.113.0/24 はドキュメント用のパブリックIPアドレス範囲です。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l04-s03',
        description: 'PCのデフォルトルートをGWに向ける: `ip route add default via 192.168.1.1 dev PC1`',
        hint: 'PCのデフォルトゲートウェイをGW（ルーター）のプライベートIPに向けます。',
        checkCondition: 'ip route add',
      },
      {
        id: 'l04-s04',
        description: '疑似インターネットへのping: `ping 8.8.8.8`',
        hint: 'デフォルトルートを通じて外部へのpingをシミュレートします。',
        checkCondition: 'ping',
      },
    ],
    phase: 1,
  },
  {
    id: 5,
    chapter: 1,
    title: 'VLAN設計とセグメント分割',
    description: 'VLANの概念を学び、スイッチで部署ごとにネットワークを分割します。',
    objectives: [
      'VLAN10（営業）とVLAN20（技術）を作成できる',
      '同一VLAN間でpingが通ることを確認できる',
    ],
    steps: [
      {
        id: 'l05-s01',
        description: 'スイッチを追加: `add switch SW1`',
        hint: '`add switch <名前>` でスイッチを追加します。',
        checkCondition: 'add switch',
      },
      {
        id: 'l05-s02',
        description: 'PCを2台追加: `add pc PC1` と `add pc PC2`',
        hint: '`add pc <名前>` でPCを追加します。PC1とPC2の2台追加してください。',
        checkCondition: 'add pc',
      },
      {
        id: 'l05-s03',
        description: 'VLAN10を作成: `vlan add 10 dev SW1`',
        hint: '`vlan add <ID> dev <スイッチ名>` でVLANを作成します。',
        checkCondition: 'vlan add',
      },
      {
        id: 'l05-s04',
        description: 'VLAN20を作成: `vlan add 20 dev SW1`',
        hint: '同様にVLAN20を作成します。',
        checkCondition: 'vlan add',
      },
      {
        id: 'l05-s05',
        description: 'PC1をVLAN10に参加: `bridge vlan add dev PC1 vid 10`',
        hint: '`bridge vlan add dev <デバイス名> vid <VLAN-ID>` でポートをVLANに割り当てます。',
        checkCondition: 'bridge vlan add',
      },
      {
        id: 'l05-s06',
        description: 'PC2をVLAN20に参加: `bridge vlan add dev PC2 vid 20`',
        hint: '同様にPC2をVLAN20に割り当てます。',
        checkCondition: 'bridge vlan add',
      },
      {
        id: 'l05-s07',
        description: 'VLANを確認: `show vlan`',
        hint: '`show vlan` でVLAN構成を確認します。',
        checkCondition: 'show vlan',
      },
    ],
    phase: 2,
  },
  {
    id: 6,
    chapter: 1,
    title: 'VLAN間ルーティング（Router-on-a-Stick）',
    description: 'ルーターのサブインターフェースを使い、異なるVLAN間で通信できるようにします。',
    objectives: [
      'ルーターにVLAN用サブインターフェースを設定できる',
      'VLAN10のPCからVLAN20のPCへpingが成功する',
    ],
    steps: [
      {
        id: 'l06-s01',
        description: 'ルーターを追加: `add router R1`',
        hint: '`add router <名前>` でルーターを追加します。',
        checkCondition: 'add router',
      },
      {
        id: 'l06-s02',
        description: 'R1とSW1をトランクリンクで接続: `connect R1 SW1`',
        hint: '`connect <A> <B>` で接続します。',
        checkCondition: 'connect',
      },
      {
        id: 'l06-s03',
        description: 'R1のVLAN10用IPを設定: `ip addr add 192.168.10.1/24 dev R1`',
        hint: 'VLAN10のゲートウェイIPを設定します（192.168.10.1）。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l06-s04',
        description: 'PC1にIPを設定: `ip addr add 192.168.10.100/24 dev PC1`',
        hint: 'PC1にVLAN10のIPを設定します。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l06-s05',
        description: 'PC2にIPを設定: `ip addr add 192.168.20.100/24 dev PC2`',
        hint: 'PC2にVLAN20のIPを設定します。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l06-s06',
        description: 'PC1のデフォルトルートを設定: `ip route add default via 192.168.10.1 dev PC1`',
        hint: 'PC1のゲートウェイをR1のVLAN10 IPに向けます。',
        checkCondition: 'ip route add',
      },
      {
        id: 'l06-s07',
        description: 'VLAN間pingを確認: `ping 192.168.20.100`',
        hint: 'PC1からPC2へのpingをシミュレートします。ルーターがVLAN間をルーティングします。',
        checkCondition: 'ping',
      },
    ],
    phase: 2,
  },
  {
    id: 7,
    chapter: 1,
    title: '障害切り分け・デバッグ',
    description: '意図的に壊されたネットワークを診断コマンドで調べ、段階的に修復してpingを通します。',
    objectives: [
      '障害原因をコマンドで特定できる',
      'PC1からServer1へのpingが成功する',
    ],
    initialScenario: {
      description: '⚠️ 障害シナリオを読み込みました。PC1 が Server1 に ping できない状態です。原因を調査して修復してください。',
      devices: [
        { type: 'router', name: 'R1',      x: 400, y: 160, ip: '192.168.1.1/24' },
        { type: 'switch', name: 'SW1',     x: 400, y: 290 },
        { type: 'pc',     name: 'PC1',     x: 220, y: 420, ifDown: true },
        { type: 'server', name: 'Server1', x: 580, y: 420, ip: '192.168.1.100/24' },
      ],
      links: [['R1', 'SW1'], ['SW1', 'PC1'], ['SW1', 'Server1']],
      routes: [],
    },
    steps: [
      {
        id: 'l07-s01',
        description: 'インターフェース状態を確認: `ip link show`',
        hint: '`ip link show` で各デバイスのインターフェース状態を確認します。PC1 が DOWN になっているはずです。',
        checkCondition: 'ip link show',
      },
      {
        id: 'l07-s02',
        description: 'PC1のインターフェースを有効化: `ip link set PC1 up`',
        hint: '`ip link set <デバイス名> up` でインターフェースを有効化します。',
        checkCondition: 'ip link set',
      },
      {
        id: 'l07-s03',
        description: 'PC1にIPを設定: `ip addr add 192.168.1.50/24 dev PC1`',
        hint: 'インターフェースが UP になっても IP がないと通信できません。R1（192.168.1.1）と同じサブネットの IP を設定します。',
        checkCondition: 'ip addr add',
      },
      {
        id: 'l07-s04',
        description: 'ルーティングテーブルを確認: `ip route show`',
        hint: '`ip route show` で PC1 にデフォルトルートがないことを確認します。',
        checkCondition: 'ip route show',
      },
      {
        id: 'l07-s05',
        description: 'デフォルトルートを設定: `ip route add default via 192.168.1.1 dev PC1`',
        hint: 'PC1のデフォルトゲートウェイをR1に向けます。',
        checkCondition: 'ip route add',
      },
      {
        id: 'l07-s06',
        description: '疎通確認: `ping 192.168.1.100`',
        hint: 'Server1（192.168.1.100）に ping して修復完了を確認します。',
        checkCondition: 'ping',
      },
    ],
    phase: 3,
  },
  {
    id: 8,
    chapter: 1,
    title: 'ACL・ファイアウォール基礎',
    description: 'iptables を使って特定の通信を許可・拒否するアクセス制御を設定します。',
    objectives: [
      'HTTP（ポート80）の通信を許可できる',
      'SSH（ポート22）の通信を拒否できる',
      'ACLによって通信が制御されることを確認できる',
    ],
    initialScenario: {
      description: '🔧 ACL演習シナリオを読み込みました。FW1（ファイアウォール）を介してPC1（営業部）とServer1が接続されています。',
      devices: [
        { type: 'router', name: 'FW1',     x: 400, y: 160, ip: '192.168.1.1/24' },
        { type: 'switch', name: 'SW1',     x: 240, y: 290 },
        { type: 'switch', name: 'SW2',     x: 560, y: 290 },
        { type: 'pc',     name: 'PC1',     x: 240, y: 420, ip: '192.168.1.100/24' },
        { type: 'server', name: 'Server1', x: 560, y: 420, ip: '192.168.2.100/24' },
      ],
      links: [['FW1', 'SW1'], ['FW1', 'SW2'], ['SW1', 'PC1'], ['SW2', 'Server1']],
      routes: [
        { deviceName: 'PC1', prefix: '0.0.0.0/0', via: '192.168.1.1' },
      ],
    },
    steps: [
      {
        id: 'l08-s01',
        description: '現在のACLルールを確認: `iptables -L`',
        hint: '`iptables -L` で現在の ACL ルールを確認します。初期状態はルールなし（全通信が通る）です。',
        checkCondition: 'iptables -L',
      },
      {
        id: 'l08-s02',
        description: 'HTTP（80番）を許可: `iptables -A FORWARD -s 192.168.1.0/24 -d 192.168.2.0/24 -p tcp --dport 80 -j ACCEPT dev FW1`',
        hint: '`-j ACCEPT` で通信を許可します。営業部（192.168.1.0/24）からサーバーへのHTTPを許可します。',
        checkCondition: 'iptables -A FORWARD',
      },
      {
        id: 'l08-s03',
        description: 'SSH（22番）を拒否: `iptables -A FORWARD -s 192.168.1.0/24 -d 192.168.2.0/24 -p tcp --dport 22 -j DROP dev FW1`',
        hint: '`-j DROP` で通信を破棄します。SSHは拒否してセキュリティを強化します。',
        checkCondition: 'iptables -A FORWARD',
      },
      {
        id: 'l08-s04',
        description: 'ICMPも DROP: `iptables -A FORWARD -s 192.168.1.0/24 -d 192.168.2.0/24 -p icmp -j DROP dev FW1`',
        hint: 'pingの疎通確認にはICMPを使います。DROPルールを追加してpingが通らなくなることを確認します。',
        checkCondition: 'iptables -A FORWARD',
      },
      {
        id: 'l08-s05',
        description: 'ACLルール一覧を確認: `iptables -L FW1`',
        hint: '`iptables -L <デバイス名>` で設定したルールを確認します。',
        checkCondition: 'iptables -L',
      },
      {
        id: 'l08-s06',
        description: 'pingがブロックされることを確認: `ping 192.168.2.100`',
        hint: 'ICMPのDROPルールにより、pingがファイアウォールでブロックされるはずです。',
        checkCondition: 'ping',
      },
    ],
    phase: 3,
  },
]
