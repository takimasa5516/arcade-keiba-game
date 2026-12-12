// 競馬メダルゲーム コア型定義

export type SurfaceType = '芝' | 'ダート';
export type DirectionType = '右' | '左' | '直線';
export type TrackCondition = '良' | '稍重' | '重' | '不良';
export type RaceGrade = '一般' | 'OP' | 'GIII' | 'GII' | 'GI';
export type RunningStyle = '逃げ' | '先行' | '差し' | '追込';
export type PaceType = 'HIGH' | 'MIDDLE' | 'SLOW';

// 枠連を除いた7券種
export type TicketType =
  | '単勝'
  | '複勝'
  | '馬連'
  | 'ワイド'
  | '馬単'
  | '三連複'
  | '三連単';

export type BuyMode = '通常' | 'BOX' | '軸1頭ながし' | 'フォーメーション';

// KeibaAnalyzer 継承の6大能力パラメータ (0〜100点)
export interface HorseCapabilities {
  speed: number;       // スピード (基礎走破力)
  agility: number;     // 瞬発力 (上がり3F)
  track: number;       // コース適性 (芝/ダート・距離・回り)
  form: number;        // 近走実績・状態
  pace: number;        // 展開適性
  jockeyBlood: number; // 騎手・血統
}

export interface PastRaceRecord {
  date: string;
  venue: string;
  surface: SurfaceType;
  distance: number;
  trackCond: TrackCondition;
  raceName: string;
  rank: number;
  last3f: number;
  popularity: number;
  margin: number; // 1着との着差(秒)
}

export interface WakuColor {
  waku: number;
  bg: string;
  fg: string;
  hex: number;
  name: string;
}

export interface CoatColor {
  name: string;
  bodyHex: number;
  maneHex: number;
}

export interface HorseEntry {
  waku: number;
  uma: number;
  name: string;
  sexAge: string;
  weight: number;      // 斤量 (kg)
  horseWeight: number; // 馬体重 (kg)
  weightDiff: number;  // 前走比増減
  jockey: string;
  jockeyRating: number;
  sire: string;
  bms: string;
  style: RunningStyle;
  coat: CoatColor;
  wakuColor: WakuColor;
  capabilities: HorseCapabilities;
  aiScore: number;
  mark: string;        // ◎ ◯ ▲ △ ☆
  commentary: string;
  valueBadge: string;  // [妙味]高期待値 / [危険]人気馬 / 標準
  paddockNote: string; // パドック気配
  tanOdds: number;
  fukuOddsMin: number;
  fukuOddsMax: number;
  popularity: number;
  pastRaces: PastRaceRecord[];
  // 内部シミュレーション用（予想UIには直接出さない）
  trueStrength: number;
  finishOffset: number; // ゴール到達相対時間差(秒)
  simRank: number;      // シミュレーション確定着順(1..N)
}

export interface ChaosInfo {
  score: number;
  level: '堅実 (本命決着)' | '標準 (中波乱)' | '大波乱 (高配当警戒)';
  badge: string;
  factors: string[];
}

export interface RaceProgram {
  id: string;
  raceNumber: number; // 1..12
  venue: string;
  raceName: string;
  grade: RaceGrade;
  surface: SurfaceType;
  distance: number;
  direction: DirectionType;
  trackCond: TrackCondition;
  predictedPace: PaceType;
  paceLabel: string;
  chaos: ChaosInfo;
  jpMultiplier: number; // 1, 2, 3 (ジャックポット倍率)
  horses: HorseEntry[];
  // 単勝支持率マップ（組合せオッズ計算用）
  winProbMap: Record<number, number>;
}

export interface BetTicket {
  id: string;
  ticketType: TicketType;
  numbers: number[]; // 単勝/複勝:[1], 馬連/ワイド/馬単:[1,2], 三連複/三連単:[1,2,3]
  label: string;
  stake: number;     // 賭けメダル枚数
  odds: number;      // 確定オッズ(複勝・ワイドは代表値/確定時レンジ解決)
  oddsRange?: [number, number];
}

export interface SettledTicket {
  ticket: BetTicket;
  isHit: boolean;
  appliedOdds: number;
  basePayout: number;
  jpBonusPayout: number;
  totalPayout: number;
}

export interface RaceResult {
  raceId: string;
  raceName: string;
  grade: RaceGrade;
  jpMultiplier: number;
  rankings: {
    rank: number;
    uma: number;
    waku: number;
    name: string;
    jockey: string;
    style: RunningStyle;
    mark: string;
    tanOdds: number;
    popularity: number;
    marginText: string;
    wakuColor: WakuColor;
  }[];
  settledTickets: SettledTicket[];
  totalInvest: number;
  totalPayout: number;
  netProfit: number;
  bestHitOdds: number;
  bestHitLabel: string;
}

export interface HallOfFameRecord {
  id: string;
  timestamp: string;
  raceName: string;
  grade: RaceGrade;
  ticketType: TicketType;
  combination: string;
  odds: number;
  invest: number;
  payout: number;
}

export interface TicketTypeStat {
  invest: number;
  payout: number;
  bets: number;
  hits: number;
}

export interface PlayerStats {
  medals: number;
  totalInvest: number;
  totalPayout: number;
  totalRaces: number;
  hitRaces: number;
  jpGauge: number; // 0..100
  freeRefillCount: number;
  byTicketType: Record<TicketType, TicketTypeStat>;
  hallOfFame: HallOfFameRecord[];
  recentResults: {
    raceId: string;
    raceName: string;
    grade: RaceGrade;
    invest: number;
    payout: number;
    top3Text: string;
  }[];
}
