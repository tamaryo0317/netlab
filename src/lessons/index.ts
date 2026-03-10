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
  {
    id: 9,
    chapter: 2,
    title: 'スイッチ冗長化（STP/RSTP）',
    description: 'スイッチのリング接続でループが発生する仕組みと、STPによるループ防止を学びます。',
    objectives: [
      'STPでループを防止できる',
      'ブロッキングポートを確認できる',
    ],
    initialScenario: {
      description: '🔄 STP演習シナリオ: SW1・SW2・SW3がリング接続されています。ループが発生しないようSTPを設定してください。',
      devices: [
        { type: 'switch', name: 'SW1', x: 400, y: 150 },
        { type: 'switch', name: 'SW2', x: 220, y: 320 },
        { type: 'switch', name: 'SW3', x: 580, y: 320 },
        { type: 'pc',     name: 'PC1', x: 220, y: 470 },
        { type: 'pc',     name: 'PC2', x: 580, y: 470 },
      ],
      links: [['SW1','SW2'],['SW2','SW3'],['SW3','SW1'],['SW2','PC1'],['SW3','PC2']],
    },
    steps: [
      { id: 'l09-s01', description: '現在の接続を確認: `show topology`', hint: 'リング接続でループが発生していることを確認します。', checkCondition: 'show topology' },
      { id: 'l09-s02', description: 'SW1でSTPを有効化: `spanning-tree enable dev SW1`', hint: '`spanning-tree enable dev <スイッチ名>` でSTPを有効化します。', checkCondition: 'spanning-tree enable' },
      { id: 'l09-s03', description: 'SW2でSTPを有効化: `spanning-tree enable dev SW2`', hint: '全スイッチでSTPを有効化します。', checkCondition: 'spanning-tree enable' },
      { id: 'l09-s04', description: 'SW3でSTPを有効化: `spanning-tree enable dev SW3`', hint: '残りのスイッチもSTPを有効化します。', checkCondition: 'spanning-tree enable' },
      { id: 'l09-s05', description: 'STP状態を確認: `show spanning-tree`', hint: '1本のリンクが BLOCKING になっていることを確認します。オレンジ色の破線でキャンバスに表示されます。', checkCondition: 'show spanning-tree' },
    ],
    phase: 4,
  },
  {
    id: 10,
    chapter: 2,
    title: 'リンクアグリゲーション（LAG/LACP）',
    description: '複数の物理リンクを束ねて帯域拡張と冗長化を同時に実現するLACPを学びます。',
    objectives: [
      'LACPボンドを作成できる',
      '複数リンクをボンドに追加できる',
    ],
    initialScenario: {
      description: '🔗 LACP演習シナリオ: SW1とSW2が2本のリンクで接続されています。LACPでボンディングしてください。',
      devices: [
        { type: 'switch', name: 'SW1', x: 280, y: 250 },
        { type: 'switch', name: 'SW2', x: 520, y: 250 },
        { type: 'pc',     name: 'PC1', x: 160, y: 400 },
        { type: 'server', name: 'SRV1', x: 640, y: 400 },
      ],
      links: [['SW1','SW2'],['SW1','SW2'],['SW1','PC1'],['SW2','SRV1']],
    },
    steps: [
      { id: 'l10-s01', description: 'SW1にボンドを作成: `ip link add bond0 type bond mode 802.3ad dev SW1`', hint: '`ip link add <ボンド名> type bond mode 802.3ad dev <デバイス名>` でLACPボンドを作成します。', checkCondition: 'ip link add' },
      { id: 'l10-s02', description: 'SW2にボンドを作成: `ip link add bond0 type bond mode 802.3ad dev SW2`', hint: '相手側スイッチにも同じボンドを作成します。', checkCondition: 'ip link add' },
      { id: 'l10-s03', description: 'SW2をボンドメンバーに追加: `ip link set SW2 master bond0 dev SW1`', hint: '`ip link set <相手デバイス名> master <ボンド名> dev <自デバイス名>` でリンクをボンドに追加します。', checkCondition: 'ip link set' },
      { id: 'l10-s04', description: 'ボンド状態を確認: `show bonding`', hint: '`show bonding` でボンドグループの状態を確認します。', checkCondition: 'show bonding' },
    ],
    phase: 4,
  },
  {
    id: 11,
    chapter: 2,
    title: 'ゲートウェイ冗長化（VRRP）',
    description: '2台のルーターで仮想IPを共有し、マスター障害時にバックアップが引き継ぐVRRPを学びます。',
    objectives: [
      'VRRPグループを設定できる',
      'マスター/バックアップの確認ができる',
    ],
    initialScenario: {
      description: '🛡️ VRRP演習シナリオ: R1とR2の2台のルーターでVRRPを構成し、仮想IP（192.168.1.254）を設定します。',
      devices: [
        { type: 'router', name: 'R1', x: 300, y: 200, ip: '192.168.1.1/24' },
        { type: 'router', name: 'R2', x: 500, y: 200, ip: '192.168.1.2/24' },
        { type: 'switch', name: 'SW1', x: 400, y: 340 },
        { type: 'pc',     name: 'PC1', x: 280, y: 470, ip: '192.168.1.100/24' },
        { type: 'pc',     name: 'PC2', x: 520, y: 470, ip: '192.168.1.101/24' },
      ],
      links: [['R1','SW1'],['R2','SW1'],['SW1','PC1'],['SW1','PC2']],
      routes: [
        { deviceName: 'PC1', prefix: '0.0.0.0/0', via: '192.168.1.254' },
        { deviceName: 'PC2', prefix: '0.0.0.0/0', via: '192.168.1.254' },
      ],
    },
    steps: [
      { id: 'l11-s01', description: 'R1にVRRP VIPを設定: `ip vrrp 1 ip 192.168.1.254 dev R1`', hint: '`ip vrrp <グループID> ip <VIP> dev <デバイス名>` でVRRPを設定します。', checkCondition: 'ip vrrp' },
      { id: 'l11-s02', description: 'R1の優先度を高く設定: `ip vrrp 1 priority 110 dev R1`', hint: '優先度が高い方がマスターになります（デフォルト100）。', checkCondition: 'ip vrrp' },
      { id: 'l11-s03', description: 'R2にVRRP VIPを設定: `ip vrrp 1 ip 192.168.1.254 dev R2`', hint: 'バックアップルーターにも同じVRRPグループを設定します。', checkCondition: 'ip vrrp' },
      { id: 'l11-s04', description: 'VRRP状態を確認: `show vrrp`', hint: 'R1がMASTER、R2がBACKUPになっていることを確認します。キャンバスのR1上に👑VIPラベルが表示されます。', checkCondition: 'show vrrp' },
    ],
    phase: 4,
  },
  {
    id: 12,
    chapter: 2,
    title: '動的ルーティング（OSPF）',
    description: 'OSPFで複数ルーターが自動的に経路情報を交換し、障害時に自動で迂回する仕組みを学びます。',
    objectives: [
      '3台のルーターでOSPFを設定できる',
      'OSPF ネイバーを確認できる',
    ],
    initialScenario: {
      description: '🗺️ OSPF演習シナリオ: R1・R2・R3が三角形に接続されています。OSPFで動的ルーティングを設定します。',
      devices: [
        { type: 'router', name: 'R1', x: 400, y: 150, ip: '10.0.12.1/24' },
        { type: 'router', name: 'R2', x: 220, y: 350, ip: '10.0.12.2/24' },
        { type: 'router', name: 'R3', x: 580, y: 350, ip: '10.0.13.1/24' },
        { type: 'server', name: 'SRV1', x: 220, y: 490, ip: '192.168.1.100/24' },
        { type: 'server', name: 'SRV2', x: 580, y: 490, ip: '192.168.2.100/24' },
      ],
      links: [['R1','R2'],['R2','R3'],['R3','R1'],['R2','SRV1'],['R3','SRV2']],
    },
    steps: [
      { id: 'l12-s01', description: 'R1でOSPFを有効化: `ip ospf enable area 0.0.0.0 dev R1`', hint: '`ip ospf enable [area <エリアID>] dev <デバイス名>` でOSPFを起動します。', checkCondition: 'ip ospf enable' },
      { id: 'l12-s02', description: 'R2でOSPFを有効化: `ip ospf enable area 0.0.0.0 dev R2`', hint: '同じエリアで設定することで自動的にネイバーが確立します。', checkCondition: 'ip ospf enable' },
      { id: 'l12-s03', description: 'R3でOSPFを有効化: `ip ospf enable area 0.0.0.0 dev R3`', hint: '3台目のルーターにもOSPFを設定します。', checkCondition: 'ip ospf enable' },
      { id: 'l12-s04', description: 'ネイバーを確認: `show ip ospf neighbor`', hint: 'OSPFネイバーテーブルを表示します。各ルーターのFULL状態を確認します。', checkCondition: 'show ip ospf neighbor' },
      { id: 'l12-s05', description: 'OSPFルートを確認: `show ip ospf route`', hint: 'OSPFが学習した経路を表示します。', checkCondition: 'show ip ospf route' },
    ],
    phase: 4,
  },
  {
    id: 13,
    chapter: 2,
    title: 'BGPとAS間ルーティング',
    description: '異なるAS（自律システム）間でeBGPピアを確立し、経路を広告する方法を学びます。',
    objectives: [
      '2つのAS間でeBGPピアを確立できる',
      'BGP経路テーブルを確認できる',
    ],
    initialScenario: {
      description: '🌐 BGP演習シナリオ: AS65001のR1とAS65002のR2がeBGPピアを構成します。',
      devices: [
        { type: 'router', name: 'R1', x: 280, y: 240, ip: '10.0.0.1/30' },
        { type: 'router', name: 'R2', x: 520, y: 240, ip: '10.0.0.2/30' },
        { type: 'server', name: 'SRV1', x: 160, y: 390, ip: '192.168.1.100/24' },
        { type: 'server', name: 'SRV2', x: 640, y: 390, ip: '172.16.1.100/24' },
      ],
      links: [['R1','R2'],['R1','SRV1'],['R2','SRV2']],
    },
    steps: [
      { id: 'l13-s01', description: 'R1のAS番号を設定: `ip bgp as 65001 dev R1`', hint: '`ip bgp as <AS番号> dev <デバイス名>` でAS番号を設定します。', checkCondition: 'ip bgp as' },
      { id: 'l13-s02', description: 'R2のAS番号を設定: `ip bgp as 65002 dev R2`', hint: 'R2には別のAS番号を設定します。', checkCondition: 'ip bgp as' },
      { id: 'l13-s03', description: 'R1からR2へのネイバー設定: `ip bgp neighbor 10.0.0.2 remote-as 65002 dev R1`', hint: '`ip bgp neighbor <相手IP> remote-as <相手AS> dev <自デバイス>` でeBGPピアを設定します。', checkCondition: 'ip bgp neighbor' },
      { id: 'l13-s04', description: 'R2からR1へのネイバー設定: `ip bgp neighbor 10.0.0.1 remote-as 65001 dev R2`', hint: '両側でネイバー設定することでEstablishedになります。', checkCondition: 'ip bgp neighbor' },
      { id: 'l13-s05', description: 'BGPサマリーを確認: `show ip bgp summary`', hint: '`show ip bgp summary` でEstablished状態を確認します。', checkCondition: 'show ip bgp summary' },
      { id: 'l13-s06', description: 'BGP経路を確認: `show ip bgp`', hint: '`show ip bgp` でBGPが学習した経路を確認します。', checkCondition: 'show ip bgp' },
    ],
    phase: 4,
  },
  {
    id: 14,
    chapter: 2,
    title: 'ロードバランサー（L4/L7）',
    description: 'VIPに届いたトラフィックを複数のバックエンドに分散するロードバランサーの設定を学びます。',
    objectives: [
      'LBにVIPとバックエンドを設定できる',
      'バックエンドの状態を確認できる',
    ],
    initialScenario: {
      description: '⚖️ LB演習シナリオ: LB1（ロードバランサー）に2台のWebサーバー（Web1・Web2）を接続します。',
      devices: [
        { type: 'router', name: 'LB1',  x: 400, y: 180 },
        { type: 'switch', name: 'SW1',  x: 400, y: 320 },
        { type: 'server', name: 'Web1', x: 260, y: 450, ip: '192.168.1.101/24' },
        { type: 'server', name: 'Web2', x: 540, y: 450, ip: '192.168.1.102/24' },
        { type: 'pc',     name: 'Client', x: 400, y: 60, ip: '10.0.0.100/24' },
      ],
      links: [['Client','LB1'],['LB1','SW1'],['SW1','Web1'],['SW1','Web2']],
    },
    steps: [
      { id: 'l14-s01', description: 'LBを設定: `lb create LB1 vip 10.0.0.10`', hint: '`lb create <デバイス名> vip <VIP>` でロードバランサーを設定します。', checkCondition: 'lb create' },
      { id: 'l14-s02', description: 'Web1をバックエンドに追加: `lb backend add Web1 192.168.1.101 dev LB1`', hint: '`lb backend add <名前> <IP> dev <LBデバイス>` でバックエンドを追加します。', checkCondition: 'lb backend add' },
      { id: 'l14-s03', description: 'Web2をバックエンドに追加: `lb backend add Web2 192.168.1.102 dev LB1`', hint: '2台目のWebサーバーをバックエンドに追加します。', checkCondition: 'lb backend add' },
      { id: 'l14-s04', description: 'LB設定を確認: `show lb`', hint: '`show lb` でVIPとバックエンドの状態を確認します。キャンバスにファンアウト線が表示されます。', checkCondition: 'show lb' },
    ],
    phase: 4,
  },
  {
    id: 15,
    chapter: 2,
    title: 'HA構成の総合演習',
    description: 'LACP・VRRP・OSPFを組み合わせた多層冗長構成を確認し、各レイヤーの冗長化を体験します。',
    objectives: [
      '多層冗長構成のトポロジーを確認できる',
      'VRRP・OSPF・LBがすべて設定できる',
      'show コマンドで各プロトコルの状態を確認できる',
    ],
    initialScenario: {
      description: '🏆 HA総合演習: LACP + VRRP + OSPF + LBを組み合わせた多層冗長構成です。各プロトコルを設定して完全なHA構成を完成させましょう。',
      devices: [
        { type: 'router', name: 'GW1',  x: 300, y: 120, ip: '10.0.0.1/30' },
        { type: 'router', name: 'GW2',  x: 500, y: 120, ip: '10.0.0.2/30' },
        { type: 'switch', name: 'CSW1', x: 300, y: 260 },
        { type: 'switch', name: 'CSW2', x: 500, y: 260 },
        { type: 'router', name: 'LB1',  x: 400, y: 380 },
        { type: 'server', name: 'Web1', x: 280, y: 490, ip: '192.168.10.101/24' },
        { type: 'server', name: 'Web2', x: 520, y: 490, ip: '192.168.10.102/24' },
        { type: 'pc',     name: 'PC1',  x: 400, y: 30,  ip: '10.0.0.100/30' },
      ],
      links: [
        ['PC1','GW1'],['PC1','GW2'],
        ['GW1','CSW1'],['GW1','CSW2'],
        ['GW2','CSW1'],['GW2','CSW2'],
        ['CSW1','LB1'],['CSW2','LB1'],
        ['LB1','Web1'],['LB1','Web2'],
      ],
      routes: [
        { deviceName: 'PC1', prefix: '0.0.0.0/0', via: '10.0.0.254' },
      ],
    },
    steps: [
      { id: 'l15-s01', description: 'VRRP を GW1 に設定: `ip vrrp 1 ip 10.0.0.254 dev GW1`', hint: 'GW1とGW2でVRRPを設定してゲートウェイを冗長化します。', checkCondition: 'ip vrrp' },
      { id: 'l15-s02', description: 'VRRP を GW2 に設定: `ip vrrp 1 ip 10.0.0.254 dev GW2`', hint: 'GW2にも同じVRRPグループを設定します。', checkCondition: 'ip vrrp' },
      { id: 'l15-s03', description: 'GW1でOSPFを有効化: `ip ospf enable area 0.0.0.0 dev GW1`', hint: 'OSPFで動的ルーティングを設定します。', checkCondition: 'ip ospf enable' },
      { id: 'l15-s04', description: 'GW2でOSPFを有効化: `ip ospf enable area 0.0.0.0 dev GW2`', hint: 'GW2にもOSPFを設定します。', checkCondition: 'ip ospf enable' },
      { id: 'l15-s05', description: 'LB を設定: `lb create LB1 vip 192.168.10.1`', hint: 'LBにVIPを設定してWebサーバーへの負荷分散を構成します。', checkCondition: 'lb create' },
      { id: 'l15-s06', description: 'Web1 をバックエンド追加: `lb backend add Web1 192.168.10.101 dev LB1`', hint: 'LBのバックエンドにWeb1を追加します。', checkCondition: 'lb backend add' },
      { id: 'l15-s07', description: 'Web2 をバックエンド追加: `lb backend add Web2 192.168.10.102 dev LB1`', hint: 'LBのバックエンドにWeb2を追加します。', checkCondition: 'lb backend add' },
      { id: 'l15-s08', description: '全プロトコルの状態を確認: `show vrrp` → `show ip ospf neighbor` → `show lb`', hint: 'すべてのプロトコルが正常動作していることを確認します。', checkCondition: 'show vrrp' },
    ],
    phase: 4,
  },
]
