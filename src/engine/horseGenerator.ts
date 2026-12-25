import type {
  CoatColor,
  ChaosInfo,
  DirectionType,
  HorseCapabilities,
  HorseEntry,
  PaceType,
  PastRaceRecord,
  RaceGrade,
  RaceProgram,
  RunningStyle,
  SurfaceType,
  TrackCondition,
  WakuColor,
} from '../types/racing';

// JRA 正式枠番カラー (1枠:白 〜 8枠:桃)
export const WAKU_COLORS: Record<number, WakuColor> = {
  1: { waku: 1, bg: '#FFFFFF', fg: '#111827', hex: 0xffffff, name: '白' },
  2: { waku: 2, bg: '#1F2937', fg: '#FFFFFF', hex: 0x1f2937, name: '黒' },
  3: { waku: 3, bg: '#DC2626', fg: '#FFFFFF', hex: 0xdc2626, name: '赤' },
  4: { waku: 4, bg: '#2563EB', fg: '#FFFFFF', hex: 0x2563eb, name: '青' },
  5: { waku: 5, bg: '#FACC15', fg: '#111827', hex: 0xfacc15, name: '黄' },
  6: { waku: 6, bg: '#16A34A', fg: '#FFFFFF', hex: 0x16a34a, name: '緑' },
  7: { waku: 7, bg: '#EA580C', fg: '#FFFFFF', hex: 0xea580c, name: '橙' },
  8: { waku: 8, bg: '#EC4899', fg: '#FFFFFF', hex: 0xec4899, name: '桃' },
};

// 競走馬の毛色パレット (6種)
export const COAT_PALETTE: CoatColor[] = [
  { name: '鹿毛', bodyHex: 0x7b4223, maneHex: 0x231710 },
  { name: '黒鹿毛', bodyHex: 0x3b2316, maneHex: 0x140e0b },
  { name: '栗毛', bodyHex: 0xa85828, maneHex: 0x8b421b },
  { name: '芦毛', bodyHex: 0xd0d3d4, maneHex: 0x909497 },
  { name: '青鹿毛', bodyHex: 0x251a16, maneHex: 0x0e0a08 },
  { name: '栃栗毛', bodyHex: 0x7a3718, maneHex: 0x3a190a },
];

// 架空騎手データベース (ランク・特性つき)
const JOCKEY_POOL = [
  { name: 'C.ルノワール', rating: 92 },
  { name: '川村 翔太', rating: 90 },
  { name: '武藤 豊', rating: 88 },
  { name: '戸崎 圭介', rating: 86 },
  { name: 'J.モレイア', rating: 93 },
  { name: '横山 武史郎', rating: 84 },
  { name: '坂井 瑠星', rating: 83 },
  { name: '松山 弘平', rating: 82 },
  { name: '岩田 望来', rating: 80 },
  { name: '藤岡 佑介', rating: 77 },
  { name: '丹内 祐次', rating: 76 },
  { name: '津村 明秀', rating: 75 },
  { name: '菅原 明良', rating: 78 },
  { name: '佐々木 大輔', rating: 76 },
  { name: '西村 淳也', rating: 79 },
  { name: '田辺 裕信', rating: 74 },
  { name: '池添 謙一', rating: 78 },
  { name: 'M.デムーロ', rating: 81 },
  { name: '菱田 裕二', rating: 72 },
  { name: '高杉 吏麒', rating: 71 },
];

// 架空血統データ
const SIRE_POOL: { name: string; turfBias: number; dirtBias: number; sprintBias: number; stayBias: number }[] = [
  { name: 'サンダーバード', turfBias: 12, dirtBias: -4, sprintBias: 2, stayBias: 8 },
  { name: 'クロノスインパクト', turfBias: 14, dirtBias: -6, sprintBias: -2, stayBias: 12 },
  { name: 'ゴールドアポロ', turfBias: -5, dirtBias: 15, sprintBias: 8, stayBias: 2 },
  { name: 'ロードヴァルキリー', turfBias: 10, dirtBias: 2, sprintBias: 12, stayBias: -4 },
  { name: 'ブレイブキングダム', turfBias: 8, dirtBias: 6, sprintBias: 0, stayBias: 10 },
  { name: 'シンボリフェニックス', turfBias: 11, dirtBias: 0, sprintBias: -4, stayBias: 14 },
  { name: 'ヘニーストライク', turfBias: -8, dirtBias: 16, sprintBias: 14, stayBias: -6 },
  { name: 'エピファネイザー', turfBias: 12, dirtBias: -3, sprintBias: -2, stayBias: 11 },
  { name: 'ドゥラメンテス', turfBias: 13, dirtBias: 2, sprintBias: 2, stayBias: 9 },
  { name: 'パイロブレイズ', turfBias: -6, dirtBias: 14, sprintBias: 6, stayBias: 4 },
];

const BMS_POOL = [
  'キングカメハメハ',
  'ディープスカイ',
  'クロフネ',
  'フレンチデピュティ',
  'ダイワメジャー',
  'ハーツクライ',
  'マンハッタンカフェ',
  'アグネスタキオン',
  'ゴールドアリュール',
  'シンボリクリスエス',
];

// 架空馬名パーツ（自然な競馬ゲーム風ネーム）
const NAME_PREFIXES = [
  'アストラル', 'ヴェロシティ', 'エターナル', 'オメガ', 'カグヤ', 'ギャラクシー',
  'クリムゾン', 'グラン', 'グロリアス', 'コスモ', 'サクラ', 'サンライズ',
  'シャイニング', 'シュヴァル', 'シルヴァー', 'スターライト', 'ステラ', 'セイウン',
  'セレスティアル', 'タイセイ', 'ダイヤ', 'ダノン', 'テンペスト', 'トウカイ',
  'ドラゴン', 'ノーブル', 'ハヤブサ', 'パッション', 'ビクトリー', 'フェニックス',
  'ブレイブ', 'プラチナ', 'ホウオウ', 'マイネル', 'ミラクル', 'メイショウ',
  'メテオ', 'モズ', 'ユメノ', 'ライトニング', 'ラッキー', 'リバティ',
  'ルミナス', 'レッド', 'ロイヤル', 'ワールド', 'ワンダー', '黄金の',
];

const NAME_SUFFIXES = [
  'エース', 'オーラ', 'キング', 'クイーン', 'クラウン', 'クロス', 'コマンド',
  'シップ', 'シャドウ', 'スター', 'ストーム', 'スピリット', 'スプリント', 'セイバー',
  'ソウル', 'タイタン', 'ダンス', 'チャンプ', 'テイオー', 'ドリーム', 'ナイト',
  'ノヴァ', 'ハーツ', 'バロン', 'ヒーロー', 'ビート', 'ファング', 'フラッシュ',
  'ブレイズ', 'プリンス', 'ホーク', 'ボルト', 'マスター', 'マリン', 'ミライ',
  'ムーン', 'ライオン', 'ライン', 'ランナー', 'レジェンド', 'ロード', 'ロマン',
  'ワルツ', 'ウイング', 'インパクト', 'エクリプス', 'エンペラー', 'オデッセイ',
];

const PADDOCK_NOTES = [
  '馬体張り抜群・気配絶好',
  '落ち着き十分で好仕上がり',
  'キビキビとした好歩様',
  '毛ヅヤ冴えて覇気あり',
  'やや気負い気味も力は出せる',
  '標準的な仕上がり',
  '少し太め残り・叩き良化型',
  'テンション高め・折り合い鍵',
];

interface CoursePreset {
  venue: string;
  surface: SurfaceType;
  distance: number;
  direction: DirectionType;
}

const COURSE_PRESETS: CoursePreset[] = [
  { venue: '東京', surface: '芝', distance: 1600, direction: '左' },
  { venue: '東京', surface: '芝', distance: 2000, direction: '左' },
  { venue: '東京', surface: '芝', distance: 2400, direction: '左' },
  { venue: '東京', surface: 'ダート', distance: 1600, direction: '左' },
  { venue: '中山', surface: '芝', distance: 1200, direction: '右' },
  { venue: '中山', surface: '芝', distance: 2000, direction: '右' },
  { venue: '中山', surface: '芝', distance: 2500, direction: '右' },
  { venue: '中山', surface: 'ダート', distance: 1800, direction: '右' },
  { venue: '京都', surface: '芝', distance: 1600, direction: '右' },
  { venue: '京都', surface: '芝', distance: 2200, direction: '右' },
  { venue: '阪神', surface: '芝', distance: 1400, direction: '右' },
  { venue: '阪神', surface: 'ダート', distance: 1400, direction: '右' },
  { venue: '新潟', surface: '芝', distance: 1000, direction: '直線' },
  { venue: '新潟', surface: '芝', distance: 2000, direction: '左' },
  { venue: '中京', surface: 'ダート', distance: 1800, direction: '左' },
  { venue: '福島', surface: '芝', distance: 2000, direction: '右' },
  { venue: '小倉', surface: '芝', distance: 1200, direction: '右' },
  { venue: '札幌', surface: '芝', distance: 2000, direction: '右' },
  { venue: '函館', surface: '芝', distance: 1800, direction: '右' },
];

const RACE_TITLES_BY_GRADE: Record<RaceGrade, string[]> = {
  一般: ['3歳以上1勝クラス', '新緑特別', '皐月賞トライアル特別', '晩秋ステークス', '湾岸ダッシュ賞', '疾風特別'],
  OP: ['オパールステークス', 'すばるステークス', 'アンドロメダS', 'ニューイヤーS', 'バレンタインS', '珊瑚礁S'],
  GIII: ['ダイヤモンドカップ', 'シルクロード杯', 'アーリントン記念', 'エプソムトロフィー', '京成杯グランド', '小倉大賞典'],
  GII: ['スプリング大賞', 'オールスター記念', 'ローズクラシック', 'セントライト杯', '毎日王冠賞', '京都大賞典'],
  GI: ['グランドターフ記念', '皇居クラシック', 'ジャパンマスターズ', '有馬グランプリ', '宝塚ロイヤル杯', '天覧スプリント'],
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max + 1));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 頭数と馬番からJRA準拠の枠番(1〜8)を割り当てる
 */
export function resolveWakuNumber(uma: number, fieldSize: number): number {
  if (fieldSize <= 8) return clamp(uma, 1, 8);
  const diff = fieldSize - 8;
  // 外枠から2頭ずつ（簡易JRAルール準拠）
  const singleWakuCount = Math.max(0, 8 - diff);
  if (uma <= singleWakuCount) return uma;
  const rem = uma - singleWakuCount;
  return clamp(singleWakuCount + Math.ceil(rem / 2), 1, 8);
}

/**
 * 1〜12Rのグレード決定
 */
export function determineGradeForRaceNumber(raceNumber: number): RaceGrade {
  if (raceNumber === 11) return Math.random() < 0.55 ? 'GI' : 'GII';
  if (raceNumber === 10) return Math.random() < 0.5 ? 'GIII' : 'OP';
  if (raceNumber === 12) return 'OP';
  if (raceNumber >= 8) return Math.random() < 0.35 ? 'GIII' : '一般';
  return '一般';
}

/**
 * 架空馬名を重複なくN頭分生成する
 */
function generateUniqueHorseNames(count: number): string[] {
  const used = new Set<string>();
  const names: string[] = [];
  let guard = 0;
  while (names.length < count && guard < 1000) {
    guard++;
    const p = pick(NAME_PREFIXES);
    const s = pick(NAME_SUFFIXES);
    const candidate = `${p}${s}`;
    if (!used.has(candidate) && candidate.length <= 9) {
      used.add(candidate);
      names.push(candidate);
    }
  }
  while (names.length < count) {
    names.push(`ミラクルスター${names.length + 1}`);
  }
  return names;
}

/**
 * レース番組と全出走馬・6大能力・AI評価・リアルオッズ・展開結果を生成する
 */
export function generateRaceProgram(
  raceNumber: number,
  options?: {
    grade?: RaceGrade;
    surface?: SurfaceType;
    distance?: number;
    direction?: DirectionType;
    trackCond?: TrackCondition;
    fieldSize?: number;
  }
): RaceProgram {
  const grade = options?.grade ?? determineGradeForRaceNumber(raceNumber);
  const preset = pick(COURSE_PRESETS);
  const venue = preset.venue;
  const surface = options?.surface ?? preset.surface;
  const distance = options?.distance ?? preset.distance;
  const direction = options?.direction ?? preset.direction;

  const condPool: TrackCondition[] = ['良', '良', '良', '稍重', '重', '不良'];
  const trackCond = options?.trackCond ?? pick(condPool);

  const fieldSize = clamp(
    options?.fieldSize ?? (grade === 'GI' ? randInt(12, 16) : randInt(8, 14)),
    8,
    16
  );

  // ジャックポット倍率（GIやメインレース・ランダムチャンスで 2x / 3x）
  let jpMultiplier = 1;
  const jpRoll = Math.random();
  if (grade === 'GI') {
    jpMultiplier = jpRoll < 0.45 ? 3 : 2;
  } else if (grade === 'GII' || grade === 'GIII') {
    jpMultiplier = jpRoll < 0.35 ? 2 : 1;
  } else if (jpRoll < 0.14) {
    jpMultiplier = 2;
  }

  const raceName = pick(RACE_TITLES_BY_GRADE[grade]);
  const horseNames = generateUniqueHorseNames(fieldSize);
  const stylesPool: RunningStyle[] = ['逃げ', '先行', '先行', '差し', '差し', '追込'];

  // まず各馬の基礎プロファイルを作成
  const rawHorses: {
    uma: number;
    waku: number;
    name: string;
    sexAge: string;
    weight: number;
    horseWeight: number;
    weightDiff: number;
    jockey: string;
    jockeyRating: number;
    sire: string;
    bms: string;
    style: RunningStyle;
    coat: CoatColor;
    wakuColor: WakuColor;
    capabilities: HorseCapabilities;
    pastRaces: PastRaceRecord[];
    paddockNote: string;
    marketBias: number;
  }[] = [];

  for (let i = 0; i < fieldSize; i++) {
    const uma = i + 1;
    const waku = resolveWakuNumber(uma, fieldSize);
    const wakuColor = WAKU_COLORS[waku] || WAKU_COLORS[4];
    const coat = COAT_PALETTE[(horseNames[i].charCodeAt(0) + uma * 3) % COAT_PALETTE.length];
    const jockeyObj = pick(JOCKEY_POOL);
    const sireObj = pick(SIRE_POOL);
    const bms = pick(BMS_POOL);
    const style = pick(stylesPool);

    const sex = pick(['牡', '牡', '牝', 'セ']);
    const age = randInt(3, 6);
    const sexAge = `${sex}${age}`;
    const weight = sex === '牝' ? pick([54, 55, 55, 56]) : pick([56, 57, 57, 58]);
    const horseWeight = randInt(438, 528);
    const weightDiff = pick([-8, -4, -2, 0, 0, 2, 4, 6, 12, -14]);

    // グレードに応じた能力ベース
    const gradeBase = grade === 'GI' ? 68 : grade === 'GII' || grade === 'GIII' ? 60 : 52;
    const talent = randRange(-18, 22);

    const speed = clamp(gradeBase + talent + randRange(-8, 8), 28, 98);
    const agility = clamp(
      gradeBase + talent + (style === '差し' || style === '追込' ? 8 : -4) + randRange(-10, 10),
      25,
      98
    );

    const surfaceMatch = surface === '芝' ? sireObj.turfBias : sireObj.dirtBias;
    const distMatch = distance <= 1400 ? sireObj.sprintBias : distance >= 2000 ? sireObj.stayBias : 4;
    const track = clamp(gradeBase + surfaceMatch + distMatch + randRange(-12, 12), 25, 98);

    const formPenalty = Math.abs(weightDiff) >= 12 ? -12 : 0;
    const form = clamp(gradeBase + talent * 0.8 + formPenalty + randRange(-14, 14), 22, 98);

    const jockeyBlood = clamp(jockeyObj.rating * 0.78 + (surfaceMatch + distMatch) * 0.6 + randRange(-6, 6), 30, 98);

    // 過去5走の成績柱を生成（form と speed に整合）
    const pastRaces: PastRaceRecord[] = [];
    for (let r = 0; r < 5; r++) {
      const perf = form + randRange(-18, 18);
      const rk = clamp(Math.round(14 - (perf / 100) * 13), 1, 16);
      const margin = rk === 1 ? -randRange(0.1, 0.4) : Number(((rk - 1) * 0.18 + randRange(0, 0.3)).toFixed(1));
      pastRaces.push({
        date: `2026/${String(Math.max(1, 11 - r)).padStart(2, '0')}/${String(randInt(1, 28)).padStart(2, '0')}`,
        venue: pick(['東京', '中山', '京都', '阪神', '中京']),
        surface,
        distance: pick([distance, distance, distance - 200, distance + 200].map((d) => Math.max(1000, d))),
        trackCond: pick(['良', '良', '稍重', '重']),
        raceName: pick(['条件戦', '特別戦', 'OP', 'GIII', 'GII']),
        rank: rk,
        last3f: Number((37.5 - (agility / 100) * 4.2 + randRange(-0.5, 0.5)).toFixed(1)),
        popularity: clamp(Math.round(14 - (perf / 100) * 12), 1, 15),
        margin: Number(margin.toFixed(1)),
      });
    }

    const paddockNote =
      Math.abs(weightDiff) >= 12
        ? PADDOCK_NOTES[6]
        : form >= 76
        ? PADDOCK_NOTES[randInt(0, 3)]
        : PADDOCK_NOTES[randInt(2, 7)];

    rawHorses.push({
      uma,
      waku,
      name: horseNames[i],
      sexAge,
      weight,
      horseWeight,
      weightDiff,
      jockey: jockeyObj.name,
      jockeyRating: jockeyObj.rating,
      sire: sireObj.name,
      bms,
      style,
      coat,
      wakuColor,
      capabilities: {
        speed: Number(speed.toFixed(1)),
        agility: Number(agility.toFixed(1)),
        track: Number(track.toFixed(1)),
        form: Number(form.toFixed(1)),
        pace: 55, // 展開判定後に再計算
        jockeyBlood: Number(jockeyBlood.toFixed(1)),
      },
      pastRaces,
      paddockNote,
      // 市場の過剰人気・過小評価（妙味馬を生む）
      marketBias: randRange(-0.22, 0.25),
    });
  }

  // 出走メンバー全体の脚質分布から展開（ペース）予測
  const nEscape = rawHorses.filter((h) => h.style === '逃げ').length;
  const nLeader = rawHorses.filter((h) => h.style === '先行').length;

  let predictedPace: PaceType = 'MIDDLE';
  let paceLabel = 'ミドルペース (標準的な流れ)';
  if (nEscape >= 3 || (nEscape >= 2 && nLeader >= 5)) {
    predictedPace = 'HIGH';
    paceLabel = 'ハイペース (先行激化・差し追込有利)';
  } else if (nEscape <= 1 && nLeader <= 3) {
    predictedPace = 'SLOW';
    paceLabel = 'スローペース (瞬発力勝負・前残り警戒)';
  }

  // 展開適性スコア & AI総合スコア算出
  const evaluated = rawHorses.map((h) => {
    let paceScore = 58;
    if (predictedPace === 'HIGH') {
      if (h.style === '差し') paceScore = 88;
      else if (h.style === '追込') paceScore = 84;
      else if (h.style === '先行') paceScore = 52;
      else paceScore = 36;
    } else if (predictedPace === 'SLOW') {
      if (h.style === '逃げ') paceScore = 90;
      else if (h.style === '先行') paceScore = 84;
      else if (h.style === '差し') paceScore = 50;
      else paceScore = 38;
    } else {
      if (h.style === '先行') paceScore = 76;
      else if (h.style === '差し') paceScore = 74;
      else if (h.style === '逃げ') paceScore = 66;
      else paceScore = 58;
    }

    // 重馬場・道悪でのパワー補正
    const condFactor = trackCond === '良' ? 0 : trackCond === '稍重' ? -2 : -5;
    const cap: HorseCapabilities = {
      ...h.capabilities,
      pace: Number(clamp(paceScore + randRange(-5, 5), 25, 98).toFixed(1)),
    };

    const aiScore = Number(
      (
        cap.speed * 0.24 +
        cap.agility * 0.20 +
        cap.track * 0.16 +
        cap.form * 0.18 +
        cap.pace * 0.12 +
        cap.jockeyBlood * 0.10 +
        condFactor * 0.2
      ).toFixed(1)
    );

    // 実際のレース結果決定に使う真の実力値（AIスコアをベースにパドック気配や枠順・乱数ゆらぎを加味）
    const wakuBonus = direction !== '直線' && h.waku <= 3 ? 1.5 : 0;
    const trueStrength = aiScore + wakuBonus + randRange(-9.5, 9.5);

    // 市場支持率計算用スコア（表面上の人気＝騎手名・近走実績に引っ張られやすい）
    const publicAppeal =
      cap.form * 0.30 +
      cap.jockeyBlood * 0.26 +
      cap.speed * 0.24 +
      cap.track * 0.20 +
      h.marketBias * 35;

    return {
      ...h,
      capabilities: cap,
      aiScore,
      trueStrength,
      publicAppeal,
    };
  });

  // パリミュチュエル方式オッズ算出（Softmaxで支持率を割り当て）
  const temp = 8.5;
  const expValues = evaluated.map((h) => Math.exp((h.publicAppeal - 60) / temp));
  const sumExp = expValues.reduce((a, b) => a + b, 0);

  const winProbMap: Record<number, number> = {};
  const withOdds = evaluated.map((h, i) => {
    const prob = expValues[i] / sumExp;
    winProbMap[h.uma] = prob;
    // JRA控除率20%想定 -> 0.80 / prob
    const rawTan = clamp(0.80 / Math.max(prob, 0.008), 1.2, 180.0);
    const tanOdds = rawTan >= 10 ? Number(rawTan.toFixed(1)) : Number(rawTan.toFixed(1));
    const fukuMin = Number(clamp(1.0 + (tanOdds - 1.0) * 0.22, 1.1, 25.0).toFixed(1));
    const fukuMax = Number(clamp(fukuMin * 1.45 + 0.2, fukuMin + 0.1, 45.0).toFixed(1));
    return {
      ...h,
      prob,
      tanOdds,
      fukuOddsMin: fukuMin,
      fukuOddsMax: fukuMax,
    };
  });

  // 人気順を付与
  const popSorted = [...withOdds].sort((a, b) => a.tanOdds - b.tanOdds);
  const popRankMap = new Map<number, number>();
  popSorted.forEach((h, idx) => popRankMap.set(h.uma, idx + 1));

  // AIスコア順で予想印を付与
  const aiSorted = [...withOdds].sort((a, b) => b.aiScore - a.aiScore);
  const marks = ['◎', '◯', '▲', '△', '☆'];
  const markMap = new Map<number, string>();
  aiSorted.forEach((h, idx) => {
    if (idx < marks.length) markMap.set(h.uma, marks[idx]);
  });

  // シミュレーション着順確定（trueStrength 降順）
  const simSorted = [...withOdds].sort((a, b) => b.trueStrength - a.trueStrength);
  const simRankMap = new Map<number, { rank: number; offset: number }>();
  const topStrength = simSorted[0].trueStrength;
  simSorted.forEach((h, idx) => {
    // 1着との能力差を着差秒数にマッピング
    const diff = Math.max(0, topStrength - h.trueStrength);
    const offset = idx === 0 ? 0 : Number((0.08 + diff * 0.14 + idx * 0.04).toFixed(3));
    simRankMap.set(h.uma, { rank: idx + 1, offset });
  });

  // 波乱度計算
  const gap12 = aiSorted.length >= 2 ? aiSorted[0].aiScore - aiSorted[1].aiScore : 0;
  const gap15 = aiSorted.length >= 5 ? aiSorted[0].aiScore - aiSorted[4].aiScore : 0;
  let chaosScore = clamp(65 - gap12 * 3.5 - gap15 * 1.2 + (fieldSize >= 14 ? 12 : 0), 15, 95);
  chaosScore = Math.round(chaosScore);

  const chaosFactors: string[] = [];
  if (gap12 < 2.5) chaosFactors.push('上位拮抗');
  if (predictedPace === 'HIGH') chaosFactors.push('ハイペース波乱含み');
  if (trackCond === '重' || trackCond === '不良') chaosFactors.push('道悪適性が鍵');
  if (fieldSize >= 14) chaosFactors.push('多頭数紛れ警戒');
  if (chaosFactors.length === 0) chaosFactors.push('上位の能力差が明確');

  const chaos: ChaosInfo =
    chaosScore < 42
      ? { score: chaosScore, level: '堅実 (本命決着)', badge: '🛡️【堅実レース】', factors: chaosFactors }
      : chaosScore < 68
      ? { score: chaosScore, level: '標準 (中波乱)', badge: '⚡【標準レース】', factors: chaosFactors }
      : { score: chaosScore, level: '大波乱 (高配当警戒)', badge: '💥【大波乱警戒】', factors: chaosFactors };

  // 最終的な HorseEntry 配列を構築（馬番昇順）
  const avgAi = withOdds.reduce((s, h) => s + h.aiScore, 0) / withOdds.length;
  const horses: HorseEntry[] = withOdds.map((h) => {
    const mark = markMap.get(h.uma) || '';
    const pop = popRankMap.get(h.uma) || 1;
    const sim = simRankMap.get(h.uma)!;

    // 期待値バッジ
    const modelProb = clamp(0.12 + (h.aiScore - avgAi) * 0.012, 0.02, 0.65);
    const impliedProb = 1.0 / h.tanOdds;
    const valueScore = modelProb / impliedProb;
    let valueBadge = '標準';
    if (valueScore >= 1.32 && h.tanOdds >= 5.5) valueBadge = '💎[妙味]高期待値';
    else if (valueScore <= 0.68 && h.tanOdds <= 4.5) valueBadge = '⚠️[危険]過剰人気';

    // AI寸評生成
    const comments: string[] = [];
    if (h.capabilities.speed >= 78) comments.push('スピード指数がメンバー上位');
    if (h.capabilities.agility >= 80) comments.push('末脚のキレ味は屈指');
    if (h.capabilities.track >= 80) comments.push('今回の舞台・距離適性が絶好');
    if (h.capabilities.pace >= 80) comments.push('展開予想がピタリと噛み合う');
    if (Math.abs(h.weightDiff) >= 12) comments.push('馬体重の大幅増減に注意');
    if (comments.length === 0) comments.push('展開ひとつで上位食い込み可能');

    return {
      waku: h.waku,
      uma: h.uma,
      name: h.name,
      sexAge: h.sexAge,
      weight: h.weight,
      horseWeight: h.horseWeight,
      weightDiff: h.weightDiff,
      jockey: h.jockey,
      jockeyRating: h.jockeyRating,
      sire: h.sire,
      bms: h.bms,
      style: h.style,
      coat: h.coat,
      wakuColor: h.wakuColor,
      capabilities: h.capabilities,
      aiScore: h.aiScore,
      mark,
      commentary: comments.slice(0, 2).join('。') + '。',
      valueBadge,
      paddockNote: h.paddockNote,
      tanOdds: h.tanOdds,
      fukuOddsMin: h.fukuOddsMin,
      fukuOddsMax: h.fukuOddsMax,
      popularity: pop,
      pastRaces: h.pastRaces,
      trueStrength: h.trueStrength,
      finishOffset: sim.offset,
      simRank: sim.rank,
    };
  });

  return {
    id: `R${Date.now()}_${raceNumber}`,
    raceNumber,
    venue,
    raceName,
    grade,
    surface,
    distance,
    direction,
    trackCond,
    predictedPace,
    paceLabel,
    chaos,
    jpMultiplier,
    horses,
    winProbMap,
  };
}
