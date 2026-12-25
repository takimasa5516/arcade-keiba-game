import type { DirectionType, SurfaceType } from '../types/racing';

export interface JraCourseLayout {
  venue: string;
  direction: DirectionType;
  straightM: number;
  circumferenceM: number;
  heightDiffM: number;
  turfType: string;
  shapeType: string;
  feature: string;
  straightLen: number;
  trackRz: number;
  onigiriSkew: number;
  slopeProfile: [number, number][]; // [progress 0..1, heightM]
}

export const JRA_COURSE_LAYOUTS: Record<string, JraCourseLayout> = {
  東京: {
    venue: '東京',
    direction: '左',
    straightM: 525.9,
    circumferenceM: 2083.1,
    heightDiffM: 2.7,
    turfType: '野芝+洋芝',
    shapeType: 'long_straight',
    feature: '長い直線525.9m・ゴール前高低差2mの坂・大箱コース',
    straightLen: 56.0,
    trackRz: 22.0,
    onigiriSkew: 0.0,
    slopeProfile: [[0.0, 0.4], [0.35, 0.0], [0.65, 1.4], [0.82, 0.2], [0.91, 2.0], [1.0, 2.0]],
  },
  中山: {
    venue: '中山',
    direction: '右',
    straightM: 310.0,
    circumferenceM: 1667.1,
    heightDiffM: 5.3,
    turfType: '野芝+洋芝',
    shapeType: 'onigiri',
    feature: '直線310m・おにぎり型小回り・高低差5.3mの急坂',
    straightLen: 34.0,
    trackRz: 20.0,
    onigiriSkew: 5.5,
    slopeProfile: [[0.0, 2.2], [0.18, 4.5], [0.45, 1.2], [0.78, 0.0], [0.93, 2.4], [1.0, 2.2]],
  },
  京都: {
    venue: '京都',
    direction: '右',
    straightM: 403.7,
    circumferenceM: 1894.3,
    heightDiffM: 4.3,
    turfType: '野芝+洋芝',
    shapeType: 'yodo_hill',
    feature: '3角名物『淀の坂』(高低差4.3m)・直線403.7mは平坦',
    straightLen: 44.0,
    trackRz: 21.0,
    onigiriSkew: 1.2,
    slopeProfile: [[0.0, 0.0], [0.45, 0.4], [0.60, 4.3], [0.72, 0.3], [0.85, 0.0], [1.0, 0.0]],
  },
  阪神: {
    venue: '阪神',
    direction: '右',
    straightM: 473.6,
    circumferenceM: 2089.0,
    heightDiffM: 2.4,
    turfType: '野芝+洋芝',
    shapeType: 'long_straight',
    feature: '外回り直線473.6m・残り200mから急坂1.8m',
    straightLen: 50.0,
    trackRz: 22.0,
    onigiriSkew: 0.5,
    slopeProfile: [[0.0, 1.6], [0.40, 2.2], [0.75, 0.2], [0.88, 0.0], [0.96, 1.8], [1.0, 1.6]],
  },
  中京: {
    venue: '中京',
    direction: '左',
    straightM: 412.5,
    circumferenceM: 1705.9,
    heightDiffM: 3.5,
    turfType: '野芝+洋芝',
    shapeType: 'long_straight',
    feature: '直線412.5m・スパイラルカーブ・ゴール前急坂3.5m',
    straightLen: 45.0,
    trackRz: 20.5,
    onigiriSkew: 0.8,
    slopeProfile: [[0.0, 1.8], [0.38, 3.2], [0.75, 0.0], [0.92, 2.0], [1.0, 1.8]],
  },
  新潟: {
    venue: '新潟',
    direction: '左',
    straightM: 658.7,
    circumferenceM: 2223.0,
    heightDiffM: 2.2,
    turfType: '野芝',
    shapeType: 'long_straight',
    feature: 'JRA最長直線658.7m(外回り)・ほぼ平坦な大舞台',
    straightLen: 64.0,
    trackRz: 21.0,
    onigiriSkew: 0.0,
    slopeProfile: [[0.0, 0.4], [0.50, 1.2], [0.82, 0.0], [1.0, 0.4]],
  },
  福島: {
    venue: '福島',
    direction: '右',
    straightM: 292.0,
    circumferenceM: 1600.0,
    heightDiffM: 1.9,
    turfType: '野芝+洋芝',
    shapeType: 'compact_oval',
    feature: '小回り・直線292m・スパイラルカーブで先行/捲り激戦',
    straightLen: 32.0,
    trackRz: 19.0,
    onigiriSkew: 1.0,
    slopeProfile: [[0.0, 0.5], [0.45, 1.5], [0.78, 0.0], [0.92, 0.9], [1.0, 0.5]],
  },
  小倉: {
    venue: '小倉',
    direction: '右',
    straightM: 293.0,
    circumferenceM: 1615.1,
    heightDiffM: 3.0,
    turfType: '野芝',
    shapeType: 'compact_oval',
    feature: '平坦直線293m・2角から下り続ける高速小回り',
    straightLen: 32.0,
    trackRz: 19.5,
    onigiriSkew: 0.8,
    slopeProfile: [[0.0, 1.2], [0.25, 2.8], [0.75, 0.0], [1.0, 0.6]],
  },
  札幌: {
    venue: '札幌',
    direction: '右',
    straightM: 266.1,
    circumferenceM: 1640.9,
    heightDiffM: 0.7,
    turfType: '洋芝100%',
    shapeType: 'round_oval',
    feature: '全洋芝・丸みを帯びた大コーナー・平坦直線266.1m',
    straightLen: 29.0,
    trackRz: 22.0,
    onigiriSkew: 0.0,
    slopeProfile: [[0.0, 0.2], [0.50, 0.6], [1.0, 0.2]],
  },
  函館: {
    venue: '函館',
    direction: '右',
    straightM: 262.1,
    circumferenceM: 1626.6,
    heightDiffM: 3.5,
    turfType: '洋芝100%',
    shapeType: 'compact_oval',
    feature: '全洋芝・JRA最短直線262.1m・高低差3.5mのタフなコース',
    straightLen: 28.0,
    trackRz: 19.5,
    onigiriSkew: 0.5,
    slopeProfile: [[0.0, 0.8], [0.45, 3.2], [0.80, 0.0], [1.0, 0.8]],
  },
};

export function resolveJraCourseLayout(
  venue: string,
  surface: SurfaceType,
  distance: number,
  direction: DirectionType
): JraCourseLayout {
  const base = JRA_COURSE_LAYOUTS[venue] ?? JRA_COURSE_LAYOUTS[direction === '左' ? '東京' : '中山'];
  const layout: JraCourseLayout = {
    ...base,
    slopeProfile: base.slopeProfile.map(([p, h]) => [p, h] as [number, number]),
  };

  if (surface === 'ダート') {
    if (layout.venue === '新潟') {
      layout.straightM = 353.9;
      layout.straightLen = 38.0;
    } else if (layout.venue === '東京') {
      layout.straightM = 501.6;
      layout.straightLen = 52.0;
    } else if (layout.venue === '京都') {
      layout.straightM = 329.1;
      layout.straightLen = 36.0;
    } else if (layout.venue === '阪神') {
      layout.straightM = 352.7;
      layout.straightLen = 38.0;
    }
  }

  if (layout.venue === '新潟' && distance === 1000 && surface === '芝') {
    layout.direction = '直線';
    layout.shapeType = 'straight_1000';
    layout.straightM = 1000.0;
    layout.feature = '名物・新潟芝1000m直線コース';
  } else {
    layout.direction = direction;
  }

  return layout;
}

/**
 * 進行度(0..1)におけるコース標高(3D Y座標)を線形補間で返す
 */
export function elevationAt(trackProg: number, layout: JraCourseLayout): number {
  const p = Math.max(0, Math.min(1, trackProg));
  const prof = layout.slopeProfile;
  if (!prof || prof.length === 0) return 0;
  // 視覚的に坂が分かりやすいよう 0.55 スケールで3D高さへ変換
  const scale = 0.55;
  if (p <= prof[0][0]) return prof[0][1] * scale;
  for (let i = 1; i < prof.length; i++) {
    const [p0, h0] = prof[i - 1];
    const [p1, h1] = prof[i];
    if (p <= p1) {
      const t = p1 > p0 ? (p - p0) / (p1 - p0) : 0;
      return (h0 + (h1 - h0) * t) * scale;
    }
  }
  return prof[prof.length - 1][1] * scale;
}

/**
 * トラック進行度(trackProg)とレーン位置(laneRatio 0..1)から3D空間座標(x, y, z, yaw, pitch)を返す
 */
export function trackToWorld(
  trackProg: number,
  laneRatio: number,
  layout: JraCourseLayout
): { x: number; y: number; z: number; yaw: number; pitch: number } {
  const dirSign = layout.direction === '左' ? -1 : 1;
  const laneOffset = laneRatio * 11.5;
  const y = elevationAt(trackProg, layout);
  const yNext = elevationAt(trackProg + 0.015, layout);

  const straightLen = layout.straightLen;
  const trackRz = layout.trackRz;
  const onigiriSkew = layout.onigiriSkew;
  const arcLen = Math.PI * trackRz;
  const totalLoopLen = 2 * straightLen + 2 * arcLen;

  // 勾配ピッチ角（進行方向に対する上り/下り傾き）
  const stepDist = layout.direction === '直線' ? 120 * 0.015 : totalLoopLen * 0.96 * 0.015;
  const pitch = Math.atan2(yNext - y, Math.max(0.1, stepDist));

  if (layout.direction === '直線') {
    const x = -60 + trackProg * 120;
    const z = -5.5 + laneRatio * 11.0;
    return { x, y, z, yaw: 0, pitch };
  }

  const s = trackProg * 0.96 * totalLoopLen;
  const halfS = straightLen / 2;
  const r = trackRz + laneOffset;
  const sWrap = s % totalLoopLen;

  if (sWrap < straightLen) {
    // バックストレッチ（おにぎり型では向正面が外へ膨らむ）
    const u = sWrap / straightLen;
    const x = (halfS - u * straightLen) * dirSign;
    const z = -r - onigiriSkew * Math.sin(u * Math.PI);
    const yaw = dirSign > 0 ? Math.PI : 0;
    return { x, y, z, yaw, pitch };
  } else if (sWrap < straightLen + arcLen) {
    // 3〜4コーナー
    const u = (sWrap - straightLen) / arcLen;
    const theta = -Math.PI / 2 - u * Math.PI;
    const cx = -halfS * dirSign;
    const x = cx + Math.cos(theta) * (r + onigiriSkew * 0.45 * Math.sin(u * Math.PI)) * dirSign;
    const z = Math.sin(theta) * r;
    const yaw = dirSign > 0 ? Math.PI + u * Math.PI : -u * Math.PI;
    return { x, y, z, yaw, pitch };
  } else if (sWrap < 2 * straightLen + arcLen) {
    // ホームストレッチ（最終直線）
    const u = (sWrap - straightLen - arcLen) / straightLen;
    const x = (-halfS + u * straightLen) * dirSign;
    const z = r;
    const yaw = dirSign > 0 ? 0 : Math.PI;
    return { x, y, z, yaw, pitch };
  } else {
    // 1〜2コーナー
    const u = (sWrap - 2 * straightLen - arcLen) / arcLen;
    const theta = Math.PI / 2 - u * Math.PI;
    const cx = halfS * dirSign;
    const x = cx + Math.cos(theta) * r * dirSign;
    const z = Math.sin(theta) * r;
    const yaw = dirSign > 0 ? u * Math.PI : Math.PI - u * Math.PI;
    return { x, y, z, yaw, pitch };
  }
}
