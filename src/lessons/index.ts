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
]
