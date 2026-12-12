import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Coins,
  Dices,
  Newspaper,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BetTicket,
  PlayerStats,
  RaceGrade,
  RaceProgram,
  RaceResult,
  TicketType,
} from './types/racing';
import { generateRaceProgram } from './engine/horseGenerator';
import { settleRaceResult } from './engine/raceEvaluator';
import { soundEngine } from './engine/soundEngine';
import { HorseNewspaper } from './components/HorseNewspaper';
import { RadarComparison } from './components/RadarComparison';
import { BettingSlipPanel } from './components/BettingSlipPanel';
import { StatsDashboard } from './components/StatsDashboard';
import { RaceTrackView } from './components/RaceTrackView';

const STORAGE_KEY = 'arcade_keiba_stats_v1';

function createInitialStats(): PlayerStats {
  const emptyStat = () => ({ invest: 0, payout: 0, bets: 0, hits: 0 });
  return {
    medals: 1000,
    totalInvest: 0,
    totalPayout: 0,
    totalRaces: 0,
    hitRaces: 0,
    jpGauge: 0,
    freeRefillCount: 0,
    byTicketType: {
      単勝: emptyStat(),
      複勝: emptyStat(),
      馬連: emptyStat(),
      ワイド: emptyStat(),
      馬単: emptyStat(),
      三連複: emptyStat(),
      三連単: emptyStat(),
    },
    hallOfFame: [],
    recentResults: [],
  };
}

function loadPlayerStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStats();
    const parsed = JSON.parse(raw) as PlayerStats;
    if (typeof parsed.medals !== 'number') return createInitialStats();
    return parsed;
  } catch {
    return createInitialStats();
  }
}

export function App() {
  const [stats, setStats] = useState<PlayerStats>(() => loadPlayerStats());
  const [raceNumber, setRaceNumber] = useState<number>(1);
  const [program, setProgram] = useState<RaceProgram>(() => generateRaceProgram(1));
  const [phase, setPhase] = useState<'BETTING' | 'RACING'>('BETTING');
  const [activeTab, setActiveTab] = useState<'newspaper' | 'radar' | 'stats'>('newspaper');
  const [cart, setCart] = useState<BetTicket[]>([]);
  const [lastRaceCart, setLastRaceCart] = useState<BetTicket[]>([]);
  const [quickUma, setQuickUma] = useState<number | null>(null);
  const [currentResult, setCurrentResult] = useState<RaceResult | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const settledRaceIdRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage quota errors
    }
  }, [stats]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.enabled = next;
      return next;
    });
  };

  const betUmaSet = useMemo(() => {
    const set = new Set<number>();
    cart.forEach((t) => t.numbers.forEach((n) => set.add(n)));
    return set;
  }, [cart]);

  const betUmaList = useMemo(() => Array.from(betUmaSet), [betUmaSet]);

  const totalCartStake = useMemo(() => cart.reduce((s, t) => s + t.stake, 0), [cart]);

  const handleAddTickets = (newTickets: BetTicket[]) => {
    setCart((prev) => [...prev, ...newTickets]);
  };

  const handleRemoveTicket = (id: string) => {
    soundEngine.playClick();
    setCart((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleStartRace = () => {
    soundEngine.playClick();
    // 掛け金を先に差し引く
    if (totalCartStake > stats.medals) return;
    if (totalCartStake > 0) {
      setStats((prev) => ({
        ...prev,
        medals: prev.medals - totalCartStake,
      }));
      setLastRaceCart(cart);
    }
    const res = settleRaceResult(program, cart);
    settledRaceIdRef.current = null;
    setCurrentResult(res);
    setPhase('RACING');
  };

  const handleRaceFinished = useCallback(() => {
    if (!currentResult) return;
    if (settledRaceIdRef.current === currentResult.raceId) return;
    settledRaceIdRef.current = currentResult.raceId;

    setStats((prev) => {
      const nextByType = { ...prev.byTicketType };
      currentResult.settledTickets.forEach((st) => {
        const tt: TicketType = st.ticket.ticketType;
        const cur = nextByType[tt];
        nextByType[tt] = {
          invest: cur.invest + st.ticket.stake,
          payout: cur.payout + st.totalPayout,
          bets: cur.bets + 1,
          hits: cur.hits + (st.isHit ? 1 : 0),
        };
      });

      const hasBet = currentResult.totalInvest > 0;
      const isRaceHit = currentResult.totalPayout > 0;

      // 殿堂入り更新 (的中チケットごとに高倍率を保存)
      const newHallEntries = currentResult.settledTickets
        .filter((st) => st.isHit)
        .map((st) => ({
          id: st.ticket.id,
          timestamp: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
          raceName: currentResult.raceName,
          grade: currentResult.grade,
          ticketType: st.ticket.ticketType,
          combination: st.ticket.label,
          odds: Number((st.appliedOdds * currentResult.jpMultiplier).toFixed(1)),
          invest: st.ticket.stake,
          payout: st.totalPayout,
        }));

      const mergedHall = [...prev.hallOfFame, ...newHallEntries]
        .sort((a, b) => b.odds - a.odds || b.payout - a.payout)
        .slice(0, 10);

      const top3 = currentResult.rankings
        .slice(0, 3)
        .map((r) => `${r.rank}着:${r.uma}番${r.name}`)
        .join(' / ');

      const newRecent = [
        {
          raceId: currentResult.raceId,
          raceName: currentResult.raceName,
          grade: currentResult.grade,
          invest: currentResult.totalInvest,
          payout: currentResult.totalPayout,
          top3Text: top3,
        },
        ...prev.recentResults,
      ].slice(0, 12);

      // JPゲージ加算（BET参加で+20、的中でさらに+15）
      let nextJpGauge = prev.jpGauge + (hasBet ? 20 : 0) + (isRaceHit ? 15 : 0);
      if (nextJpGauge >= 100) nextJpGauge = 100;

      return {
        ...prev,
        medals: prev.medals + currentResult.totalPayout,
        totalInvest: prev.totalInvest + currentResult.totalInvest,
        totalPayout: prev.totalPayout + currentResult.totalPayout,
        totalRaces: prev.totalRaces + (hasBet ? 1 : 0),
        hitRaces: prev.hitRaces + (isRaceHit ? 1 : 0),
        jpGauge: nextJpGauge,
        byTicketType: nextByType,
        hallOfFame: mergedHall,
        recentResults: newRecent,
      };
    });
  }, [currentResult]);

  const handleProceedNextRace = () => {
    const nextR = raceNumber >= 12 ? 1 : raceNumber + 1;
    // JPゲージが100%溜まっていたら次レースをGI 3倍JP特別戦にしてゲージ消費
    let forcedGrade: RaceGrade | undefined = undefined;
    if (stats.jpGauge >= 100) {
      forcedGrade = 'GI';
      setStats((prev) => ({ ...prev, jpGauge: 0 }));
    }
    const nextProg = generateRaceProgram(nextR, forcedGrade ? { grade: forcedGrade } : undefined);
    if (forcedGrade === 'GI') {
      nextProg.jpMultiplier = 3;
    }
    setRaceNumber(nextR);
    setProgram(nextProg);
    setCart([]);
    setCurrentResult(null);
    setPhase('BETTING');
    setActiveTab('newspaper');
  };

  const handleRerollRace = (grade?: RaceGrade) => {
    soundEngine.playClick();
    setCart([]);
    setProgram(generateRaceProgram(raceNumber, grade ? { grade } : undefined));
  };

  const handleFreeRefill = () => {
    soundEngine.playWinJingle(false);
    setStats((prev) => ({
      ...prev,
      medals: prev.medals + 1000,
      freeRefillCount: prev.freeRefillCount + 1,
    }));
  };

  const handleResetStats = () => {
    if (!window.confirm('所持メダルと戦績データを初期状態（1,000枚）にリセットしますか？')) return;
    setStats(createInitialStats());
  };

  const availableMedals = stats.medals - (phase === 'BETTING' ? totalCartStake : 0);

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 flex flex-col">
      {/* アーケード筐体トップバー */}
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md border-b border-amber-500/30 px-3 sm:px-5 py-2.5 shadow-lg">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* ブランド & 開催レース */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xl">🏇</span>
              <div>
                <div className="text-xs sm:text-sm font-black tracking-wider bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                  GRAND TURF DERBY
                </div>
                <div className="text-[10px] text-slate-400">ARCADE MEDAL EDITION</div>
              </div>
            </div>

            <div className="h-6 w-px bg-white/15 hidden sm:block" />

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded text-xs font-black ${
                  program.grade === 'GI'
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950'
                    : program.grade === 'GII' || program.grade === 'GIII'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-700 text-slate-200'
                }`}
              >
                {program.grade}
              </span>
              <span className="text-xs sm:text-sm font-bold text-white">
                {program.venue} {program.raceNumber}R {program.raceName}
              </span>
              <span className="text-xs text-cyan-300 font-semibold">
                {program.surface} {program.distance}m ({program.direction} / {program.trackCond})
              </span>
              {program.jpMultiplier > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[11px] font-black flex items-center gap-1 animate-pulse">
                  <Sparkles className="w-3 h-3" />
                  配当 {program.jpMultiplier}倍 JP!
                </span>
              )}
            </div>
          </div>

          {/* 右側：JPゲージ・メダル残高・補給・音量 */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* JPゲージ */}
            <div className="hidden md:flex flex-col w-28" title="100%で次回GI 3倍レース確定！">
              <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                <span>JPボーナス</span>
                <span className="text-rose-300">{stats.jpGauge}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                  style={{ width: `${stats.jpGauge}%` }}
                />
              </div>
            </div>

            {/* メダルバンク */}
            <div className="flex items-center gap-2 bg-slate-900 border border-amber-400/50 rounded-xl px-3 py-1.5 shadow-inner">
              <Coins className="w-4 h-4 text-amber-400" />
              <div className="leading-tight">
                <div className="text-[10px] text-slate-400">CREDIT</div>
                <div className="text-sm sm:text-base font-black font-mono text-amber-300">
                  {availableMedals.toLocaleString()} <span className="text-[11px]">枚</span>
                </div>
              </div>
            </div>

            {stats.medals < 200 && phase === 'BETTING' && (
              <button
                onClick={handleFreeRefill}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer animate-bounce"
              >
                +1,000枚 補給
              </button>
            )}

            <button
              onClick={handleToggleSound}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-amber-300 cursor-pointer"
              title="効果音ON/OFF"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* メインエリア */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-4">
        {phase === 'RACING' && currentResult ? (
          <RaceTrackView
            program={program}
            betUmaList={betUmaList}
            result={currentResult}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onRaceFinished={handleRaceFinished}
            onProceedNextRace={handleProceedNextRace}
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* 左カラム (7/12): 新聞・レーダーチャート・戦績 */}
            <div className="xl:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-white/10">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('newspaper');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                      activeTab === 'newspaper'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Newspaper className="w-3.5 h-3.5" />
                    出馬表・新聞
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('radar');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                      activeTab === 'radar'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    能力チャート
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('stats');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                      activeTab === 'stats'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    戦績・殿堂
                  </button>
                </div>

                {/* レース入れ替えショートカット */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleRerollRace()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 text-xs font-bold cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 text-cyan-300" />
                    別レース生成
                  </button>
                  <button
                    onClick={() => handleRerollRace('GI')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 text-xs font-black cursor-pointer"
                  >
                    GI特別へ
                  </button>
                </div>
              </div>

              {activeTab === 'newspaper' && (
                <HorseNewspaper
                  program={program}
                  betUmaSet={betUmaSet}
                  onQuickSelectHorse={(uma) => {
                    soundEngine.playClick();
                    setQuickUma(uma);
                  }}
                />
              )}
              {activeTab === 'radar' && <RadarComparison horses={program.horses} />}
              {activeTab === 'stats' && (
                <StatsDashboard stats={stats} onResetStats={handleResetStats} />
              )}
            </div>

            {/* 右カラム (5/12): 7券種マークシートBETパネル */}
            <div className="xl:col-span-5 xl:sticky xl:top-20">
              <BettingSlipPanel
                program={program}
                medals={stats.medals}
                cart={cart}
                lastRaceCart={lastRaceCart}
                externalQuickUma={quickUma}
                onConsumeQuickUma={() => setQuickUma(null)}
                onAddTickets={handleAddTickets}
                onRemoveTicket={handleRemoveTicket}
                onClearCart={handleClearCart}
                onStartRace={handleStartRace}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
