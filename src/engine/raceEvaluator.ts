import type {
  BetTicket,
  BuyMode,
  RaceProgram,
  RaceResult,
  SettledTicket,
  TicketType,
} from '../types/racing';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * 単勝支持率マップから組合せオッズを算出する（Harville近似 + JRA控除率準拠）
 */
export function calculateComboOdds(
  program: RaceProgram,
  ticketType: TicketType,
  numbers: number[]
): { odds: number; oddsRange?: [number, number] } {
  const probs = program.winProbMap;
  const horseMap = new Map(program.horses.map((h) => [h.uma, h]));

  if (ticketType === '単勝') {
    const h = horseMap.get(numbers[0]);
    return { odds: h ? h.tanOdds : 10.0 };
  }

  if (ticketType === '複勝') {
    const h = horseMap.get(numbers[0]);
    if (!h) return { odds: 2.0, oddsRange: [1.5, 2.5] };
    const mid = Number(((h.fukuOddsMin + h.fukuOddsMax) / 2).toFixed(1));
    return { odds: mid, oddsRange: [h.fukuOddsMin, h.fukuOddsMax] };
  }

  const p1 = Math.max(probs[numbers[0]] ?? 0.03, 0.005);
  const p2 = Math.max(probs[numbers[1]] ?? 0.03, 0.005);

  if (ticketType === '馬単') {
    // 1着 a, 2着 b
    const exactProb = p1 * (p2 / Math.max(0.05, 1 - p1));
    const odds = Number(clamp(0.75 / exactProb, 2.2, 999.9).toFixed(1));
    return { odds };
  }

  if (ticketType === '馬連') {
    const pAB = p1 * (p2 / Math.max(0.05, 1 - p1)) + p2 * (p1 / Math.max(0.05, 1 - p2));
    const odds = Number(clamp(0.775 / pAB, 1.8, 650.0).toFixed(1));
    return { odds };
  }

  if (ticketType === 'ワイド') {
    const pAB = p1 * (p2 / Math.max(0.05, 1 - p1)) + p2 * (p1 / Math.max(0.05, 1 - p2));
    // ワイドは3着内2頭の組合せなので馬連の約3.1倍当たりやすい
    const wideProb = clamp(pAB * 3.1, 0.008, 0.72);
    const base = 0.775 / wideProb;
    const minO = Number(clamp(base * 0.78, 1.2, 120.0).toFixed(1));
    const maxO = Number(clamp(base * 1.22, minO + 0.2, 180.0).toFixed(1));
    return { odds: Number(((minO + maxO) / 2).toFixed(1)), oddsRange: [minO, maxO] };
  }

  const p3 = Math.max(probs[numbers[2]] ?? 0.03, 0.005);

  if (ticketType === '三連単') {
    const exactProb =
      p1 *
      (p2 / Math.max(0.05, 1 - p1)) *
      (p3 / Math.max(0.05, 1 - p1 - p2));
    const odds = Number(clamp(0.725 / exactProb, 6.5, 4999.9).toFixed(1));
    return { odds };
  }

  // 三連複 (順不同6通り合算)
  const perms = [
    [p1, p2, p3],
    [p1, p3, p2],
    [p2, p1, p3],
    [p2, p3, p1],
    [p3, p1, p2],
    [p3, p2, p1],
  ];
  const trioProb = perms.reduce((acc, [a, b, c]) => {
    return acc + a * (b / Math.max(0.05, 1 - a)) * (c / Math.max(0.05, 1 - a - b));
  }, 0);
  const odds = Number(clamp(0.75 / trioProb, 3.2, 1999.9).toFixed(1));
  return { odds };
}

/**
 * 買い目の表示ラベル生成
 */
export function formatTicketNumbers(ticketType: TicketType, numbers: number[]): string {
  if (ticketType === '単勝' || ticketType === '複勝') {
    return `${numbers[0]}`;
  }
  if (ticketType === '馬単' || ticketType === '三連単') {
    return numbers.join(' → ');
  }
  return numbers.join(' - ');
}

/**
 * マークシート選択状態から買い目リストを展開生成する
 */
export function expandMarksheetSelections(params: {
  program: RaceProgram;
  ticketType: TicketType;
  buyMode: BuyMode;
  col1: number[];
  col2: number[];
  col3: number[];
  stakePerPoint: number;
}): BetTicket[] {
  const { program, ticketType, buyMode, col1, col2, col3, stakePerPoint } = params;
  const combos: number[][] = [];
  const seen = new Set<string>();

  const pushCombo = (arr: number[], ordered: boolean) => {
    const normalized = ordered ? [...arr] : [...arr].sort((a, b) => a - b);
    const key = normalized.join('-');
    if (!seen.has(key)) {
      seen.add(key);
      combos.push(normalized);
    }
  };

  if (ticketType === '単勝' || ticketType === '複勝') {
    for (const a of col1) {
      pushCombo([a], true);
    }
  } else if (ticketType === '馬連' || ticketType === 'ワイド' || ticketType === '馬単') {
    const ordered = ticketType === '馬単';
    if (buyMode === 'BOX') {
      for (let i = 0; i < col1.length; i++) {
        for (let j = 0; j < col1.length; j++) {
          if (i === j) continue;
          if (!ordered && i > j) continue;
          pushCombo([col1[i], col1[j]], ordered);
        }
      }
    } else if (buyMode === '軸1頭ながし') {
      const axis = col1[0];
      if (axis !== undefined) {
        for (const b of col2) {
          if (b !== axis) pushCombo([axis, b], ordered);
        }
      }
    } else {
      // 通常 or フォーメーション
      const target2 = col2.length > 0 ? col2 : col1;
      if (col2.length === 0 && buyMode === '通常') {
        // 通常でcol1に2頭選んだケースも許容
        if (col1.length >= 2) {
          for (let i = 0; i < col1.length; i++) {
            for (let j = 0; j < col1.length; j++) {
              if (i === j) continue;
              if (!ordered && i > j) continue;
              pushCombo([col1[i], col1[j]], ordered);
            }
          }
        }
      } else {
        for (const a of col1) {
          for (const b of target2) {
            if (a !== b) pushCombo([a, b], ordered);
          }
        }
      }
    }
  } else {
    // 三連複 or 三連単
    const ordered = ticketType === '三連単';
    if (buyMode === 'BOX') {
      for (let i = 0; i < col1.length; i++) {
        for (let j = 0; j < col1.length; j++) {
          for (let k = 0; k < col1.length; k++) {
            if (i === j || j === k || i === k) continue;
            if (!ordered && !(i < j && j < k)) continue;
            pushCombo([col1[i], col1[j], col1[k]], ordered);
          }
        }
      }
    } else if (buyMode === '軸1頭ながし') {
      const axis = col1[0];
      if (axis !== undefined) {
        const partners = col2.filter((n) => n !== axis);
        for (let i = 0; i < partners.length; i++) {
          for (let j = 0; j < partners.length; j++) {
            if (i === j) continue;
            if (!ordered && i > j) continue;
            pushCombo([axis, partners[i], partners[j]], ordered);
          }
        }
      }
    } else {
      // 通常 or フォーメーション
      if (buyMode === '通常' && col2.length === 0 && col3.length === 0 && col1.length === 3) {
        pushCombo([col1[0], col1[1], col1[2]], ordered);
      } else {
        for (const a of col1) {
          for (const b of col2) {
            if (a === b) continue;
            for (const c of col3) {
              if (c === a || c === b) continue;
              pushCombo([a, b, c], ordered);
            }
          }
        }
      }
    }
  }

  return combos.map((nums, idx) => {
    const { odds, oddsRange } = calculateComboOdds(program, ticketType, nums);
    return {
      id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      ticketType,
      numbers: nums,
      label: formatTicketNumbers(ticketType, nums),
      stake: stakePerPoint,
      odds,
      oddsRange,
    };
  });
}

/**
 * 合成オッズの計算
 */
export function calculateSyntheticOdds(tickets: BetTicket[]): number {
  if (tickets.length === 0) return 0;
  const invSum = tickets.reduce((acc, t) => acc + (t.odds > 0 ? 1 / t.odds : 0), 0);
  if (invSum <= 0) return 0;
  return Number((1 / invSum).toFixed(2));
}

/**
 * AIおすすめ買い目を自動生成する (KeibaAnalyzerの買い目戦略をベースにアーケード最適化)
 */
export function generateAiRecommendedBets(program: RaceProgram, unitStake = 100): BetTicket[] {
  const sorted = [...program.horses].sort((a, b) => b.aiScore - a.aiScore);
  if (sorted.length < 5) return [];

  const h1 = sorted[0].uma;
  const h2 = sorted[1].uma;
  const h3 = sorted[2].uma;
  const h4 = sorted[3].uma;
  const h5 = sorted[4].uma;

  const bets: BetTicket[] = [];
  // 1. 本命単勝
  bets.push(
    ...expandMarksheetSelections({
      program,
      ticketType: '単勝',
      buyMode: '通常',
      col1: [h1],
      col2: [],
      col3: [],
      stakePerPoint: unitStake,
    })
  );

  // 2. 波乱度に応じて馬連ながし or ワイド
  if (program.chaos.score < 55) {
    bets.push(
      ...expandMarksheetSelections({
        program,
        ticketType: '馬連',
        buyMode: '軸1頭ながし',
        col1: [h1],
        col2: [h2, h3, h4],
        col3: [],
        stakePerPoint: unitStake,
      })
    );
  } else {
    bets.push(
      ...expandMarksheetSelections({
        program,
        ticketType: 'ワイド',
        buyMode: '軸1頭ながし',
        col1: [h1],
        col2: [h2, h3, h4, h5],
        col3: [],
        stakePerPoint: unitStake,
      })
    );
  }

  // 3. 三連複フォーメーション (1列目: ◎◯, 2列目: ◎◯▲△, 3列目: 上位5頭)
  bets.push(
    ...expandMarksheetSelections({
      program,
      ticketType: '三連複',
      buyMode: 'フォーメーション',
      col1: [h1, h2],
      col2: [h1, h2, h3, h4],
      col3: [h1, h2, h3, h4, h5],
      stakePerPoint: Math.max(10, Math.round(unitStake / 2)),
    })
  );

  return bets;
}

/**
 * 秒数差を競馬の着差表記に変換する
 */
function formatMarginText(diffSec: number): string {
  if (diffSec <= 0.03) return 'ハナ';
  if (diffSec <= 0.07) return 'アタマ';
  if (diffSec <= 0.14) return 'クビ';
  if (diffSec <= 0.22) return '1/2馬身';
  if (diffSec <= 0.30) return '3/4馬身';
  const lengths = diffSec / 0.20;
  if (lengths < 1.2) return '1馬身';
  if (lengths < 10) return `${lengths.toFixed(1)}馬身`;
  return '大差';
}

/**
 * レース確定処理 & 7券種の払戻清算
 */
export function settleRaceResult(program: RaceProgram, tickets: BetTicket[]): RaceResult {
  const rankedHorses = [...program.horses].sort((a, b) => a.simRank - b.simRank);
  const first = rankedHorses[0].uma;
  const second = rankedHorses[1].uma;
  const third = rankedHorses[2].uma;
  const top2Set = new Set([first, second]);
  const top3Set = new Set([first, second, third]);

  const rankings = rankedHorses.map((h, idx) => {
    const prevOffset = idx > 0 ? rankedHorses[idx - 1].finishOffset : 0;
    const marginText = idx === 0 ? '1着' : formatMarginText(Math.max(0.02, h.finishOffset - prevOffset));
    return {
      rank: h.simRank,
      uma: h.uma,
      waku: h.waku,
      name: h.name,
      jockey: h.jockey,
      style: h.style,
      mark: h.mark,
      tanOdds: h.tanOdds,
      popularity: h.popularity,
      marginText,
      wakuColor: h.wakuColor,
    };
  });

  let totalInvest = 0;
  let totalPayout = 0;
  let bestHitOdds = 0;
  let bestHitLabel = '';

  const settledTickets: SettledTicket[] = tickets.map((t) => {
    totalInvest += t.stake;
    let isHit = false;
    let appliedOdds = t.odds;

    if (t.ticketType === '単勝') {
      isHit = t.numbers[0] === first;
    } else if (t.ticketType === '複勝') {
      isHit = top3Set.has(t.numbers[0]);
      if (isHit && t.oddsRange) {
        // 人気馬が複数飛んだ場合は上限寄りの複勝オッズを適用
        const ratio = rankedHorses.slice(0, 3).filter((x) => x.popularity >= 5).length / 3;
        appliedOdds = Number(
          (t.oddsRange[0] + (t.oddsRange[1] - t.oddsRange[0]) * clamp(0.3 + ratio * 0.7, 0, 1)).toFixed(1)
        );
      }
    } else if (t.ticketType === '馬連') {
      isHit = top2Set.has(t.numbers[0]) && top2Set.has(t.numbers[1]);
    } else if (t.ticketType === 'ワイド') {
      isHit = top3Set.has(t.numbers[0]) && top3Set.has(t.numbers[1]);
      if (isHit && t.oddsRange) {
        const hitRanks = [
          rankedHorses.findIndex((x) => x.uma === t.numbers[0]),
          rankedHorses.findIndex((x) => x.uma === t.numbers[1]),
        ];
        const ratio = hitRanks.includes(2) ? 0.65 : 0.25;
        appliedOdds = Number((t.oddsRange[0] + (t.oddsRange[1] - t.oddsRange[0]) * ratio).toFixed(1));
      }
    } else if (t.ticketType === '馬単') {
      isHit = t.numbers[0] === first && t.numbers[1] === second;
    } else if (t.ticketType === '三連複') {
      isHit =
        top3Set.has(t.numbers[0]) &&
        top3Set.has(t.numbers[1]) &&
        top3Set.has(t.numbers[2]);
    } else if (t.ticketType === '三連単') {
      isHit =
        t.numbers[0] === first &&
        t.numbers[1] === second &&
        t.numbers[2] === third;
    }

    const basePayout = isHit ? Math.round(t.stake * appliedOdds) : 0;
    const jpBonusPayout = isHit && program.jpMultiplier > 1 ? basePayout * (program.jpMultiplier - 1) : 0;
    const payout = basePayout + jpBonusPayout;

    if (isHit) {
      totalPayout += payout;
      const effectiveOdds = Number((appliedOdds * program.jpMultiplier).toFixed(1));
      if (effectiveOdds > bestHitOdds) {
        bestHitOdds = effectiveOdds;
        bestHitLabel = `${t.ticketType} ${t.label}`;
      }
    }

    return {
      ticket: t,
      isHit,
      appliedOdds,
      basePayout,
      jpBonusPayout,
      totalPayout: payout,
    };
  });

  return {
    raceId: program.id,
    raceName: program.raceName,
    grade: program.grade,
    jpMultiplier: program.jpMultiplier,
    rankings,
    settledTickets,
    totalInvest,
    totalPayout,
    netProfit: totalPayout - totalInvest,
    bestHitOdds,
    bestHitLabel,
  };
}
