import React, { useEffect, useMemo, useState } from 'react';
import { Coins, PlusCircle, Repeat, Sparkles, Trash2 } from 'lucide-react';
import type { BetTicket, BuyMode, RaceProgram, TicketType } from '../types/racing';
import {
  calculateSyntheticOdds,
  expandMarksheetSelections,
  generateAiRecommendedBets,
} from '../engine/raceEvaluator';
import { soundEngine } from '../engine/soundEngine';

interface BettingSlipPanelProps {
  program: RaceProgram;
  medals: number;
  cart: BetTicket[];
  lastRaceCart: BetTicket[];
  externalQuickUma: number | null;
  onConsumeQuickUma: () => void;
  onAddTickets: (newTickets: BetTicket[]) => void;
  onRemoveTicket: (id: string) => void;
  onClearCart: () => void;
  onStartRace: () => void;
}

const TICKET_TYPES: TicketType[] = [
  '単勝',
  '複勝',
  '馬連',
  'ワイド',
  '馬単',
  '三連複',
  '三連単',
];

const CHIP_VALUES = [10, 50, 100, 500, 1000];

export const BettingSlipPanel: React.FC<BettingSlipPanelProps> = ({
  program,
  medals,
  cart,
  lastRaceCart,
  externalQuickUma,
  onConsumeQuickUma,
  onAddTickets,
  onRemoveTicket,
  onClearCart,
  onStartRace,
}) => {
  const [ticketType, setTicketType] = useState<TicketType>('単勝');
  const [buyMode, setBuyMode] = useState<BuyMode>('通常');
  const [chipStake, setChipStake] = useState<number>(100);
  const [col1, setCol1] = useState<number[]>([]);
  const [col2, setCol2] = useState<number[]>([]);
  const [col3, setCol3] = useState<number[]>([]);

  // 券種変更時に買い方と選択を適切にリセット
  const handleChangeTicketType = (tt: TicketType) => {
    soundEngine.playClick();
    setTicketType(tt);
    setCol1([]);
    setCol2([]);
    setCol3([]);
    if (tt === '単勝' || tt === '複勝') {
      setBuyMode('通常');
    }
  };

  // 新聞の「BET」ボタンから来た馬番を1列目に追加
  useEffect(() => {
    if (externalQuickUma !== null) {
      setCol1((prev) => (prev.includes(externalQuickUma) ? prev : [...prev, externalQuickUma]));
      onConsumeQuickUma();
    }
  }, [externalQuickUma, onConsumeQuickUma]);

  const availableModes: BuyMode[] = useMemo(() => {
    if (ticketType === '単勝' || ticketType === '複勝') return ['通常'];
    return ['通常', 'BOX', '軸1頭ながし', 'フォーメーション'];
  }, [ticketType]);

  const needCols = useMemo(() => {
    if (ticketType === '単勝' || ticketType === '複勝') return 1;
    if (buyMode === 'BOX') return 1;
    if (buyMode === '軸1頭ながし') return 2;
    if (ticketType === '馬連' || ticketType === 'ワイド' || ticketType === '馬単') return 2;
    return 3;
  }, [ticketType, buyMode]);

  const previewTickets = useMemo(() => {
    return expandMarksheetSelections({
      program,
      ticketType,
      buyMode,
      col1,
      col2,
      col3,
      stakePerPoint: chipStake,
    });
  }, [program, ticketType, buyMode, col1, col2, col3, chipStake]);

  const previewCost = previewTickets.reduce((s, t) => s + t.stake, 0);
  const previewSyntheticOdds = calculateSyntheticOdds(previewTickets);
  const totalCartStake = cart.reduce((s, t) => s + t.stake, 0);
  const remainingAfterCart = medals - totalCartStake;

  const toggleCol = (colIdx: 1 | 2 | 3, uma: number) => {
    soundEngine.playClick();
    const setter = colIdx === 1 ? setCol1 : colIdx === 2 ? setCol2 : setCol3;
    setter((prev) => {
      if (colIdx === 1 && buyMode === '軸1頭ながし') {
        return prev.includes(uma) ? [] : [uma];
      }
      return prev.includes(uma) ? prev.filter((x) => x !== uma) : [...prev, uma];
    });
  };

  const handleAdd = () => {
    if (previewTickets.length === 0) return;
    if (previewCost > remainingAfterCart) return;
    soundEngine.playCoinAdd();
    onAddTickets(previewTickets);
    setCol1([]);
    setCol2([]);
    setCol3([]);
  };

  const handleAiSuggest = () => {
    const unit = Math.min(chipStake, Math.max(10, Math.floor(remainingAfterCart / 15 / 10) * 10 || 10));
    const suggested = generateAiRecommendedBets(program, unit);
    const cost = suggested.reduce((s, t) => s + t.stake, 0);
    if (suggested.length === 0 || cost > remainingAfterCart) return;
    soundEngine.playCoinAdd();
    onAddTickets(suggested);
  };

  const handleRepeatLast = () => {
    if (lastRaceCart.length === 0) return;
    const validUmas = new Set(program.horses.map((h) => h.uma));
    const validTickets = lastRaceCart
      .filter((t) => t.numbers.every((n) => validUmas.has(n)))
      .flatMap((t) =>
        expandMarksheetSelections({
          program,
          ticketType: t.ticketType,
          buyMode: '通常',
          col1: [t.numbers[0]],
          col2: t.numbers[1] ? [t.numbers[1]] : [],
          col3: t.numbers[2] ? [t.numbers[2]] : [],
          stakePerPoint: t.stake,
        })
      );
    const cost = validTickets.reduce((s, t) => s + t.stake, 0);
    if (validTickets.length === 0 || cost > remainingAfterCart) return;
    soundEngine.playCoinAdd();
    onAddTickets(validTickets);
  };

  const renderMarkRow = (colIdx: 1 | 2 | 3, label: string, selected: number[]) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
        <span>{label}</span>
        {selected.length > 0 && (
          <span className="text-amber-300">選択中: {selected.join(', ')}</span>
        )}
      </div>
      <div className="grid grid-cols-8 gap-1">
        {program.horses.map((h) => {
          const active = selected.includes(h.uma);
          return (
            <button
              key={h.uma}
              onClick={() => toggleCol(colIdx, h.uma)}
              className={`h-8 rounded-md text-xs font-black border transition cursor-pointer flex items-center justify-center ${
                active
                  ? 'ring-2 ring-amber-400 scale-[1.04] shadow-md'
                  : 'opacity-80 hover:opacity-100 border-white/15'
              }`}
              style={{
                backgroundColor: active ? h.wakuColor.bg : '#0f172a',
                color: active ? h.wakuColor.fg : '#e2e8f0',
                borderColor: active ? '#fbbf24' : undefined,
              }}
              title={`${h.uma}番 ${h.name} (${h.tanOdds.toFixed(1)}倍)`}
            >
              {h.uma}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="bg-slate-900/95 border border-amber-500/30 rounded-xl p-3 sm:p-4 flex flex-col gap-3 shadow-xl">
      {/* ヘッダー & クイックボタン */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
          <Coins className="w-4 h-4" />
          馬券マークシート (7券種)
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleAiSuggest}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer transition"
            title="AI予想印に基づくおすすめ買い目を一括追加"
          >
            <Sparkles className="w-3 h-3" />
            AIおすすめ
          </button>
          <button
            onClick={handleRepeatLast}
            disabled={lastRaceCart.length === 0}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] font-bold cursor-pointer transition"
            title="前レースと同じ馬番・券種をリピートBET"
          >
            <Repeat className="w-3 h-3" />
            リピート
          </button>
        </div>
      </div>

      {/* 券種タブ */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 bg-slate-950 p-1 rounded-lg border border-white/10">
        {TICKET_TYPES.map((tt) => (
          <button
            key={tt}
            onClick={() => handleChangeTicketType(tt)}
            className={`py-1.5 rounded text-xs font-black transition cursor-pointer ${
              ticketType === tt
                ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            {tt}
          </button>
        ))}
      </div>

      {/* 買い方切替 + チップ単位 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          {availableModes.map((m) => (
            <button
              key={m}
              onClick={() => {
                soundEngine.playClick();
                setBuyMode(m);
                setCol1([]);
                setCol2([]);
                setCol3([]);
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer transition ${
                buyMode === m
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-slate-400 mr-0.5">1点:</span>
          {CHIP_VALUES.map((v) => (
            <button
              key={v}
              onClick={() => {
                soundEngine.playClick();
                setChipStake(v);
              }}
              className={`px-2 py-1 rounded-full text-[11px] font-black border cursor-pointer transition ${
                chipStake === v
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-950 text-slate-300 border-white/15 hover:border-amber-400/50'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* マークシート数字ボタン */}
      <div className="space-y-2.5 bg-slate-950/60 p-2.5 rounded-lg border border-white/10">
        {renderMarkRow(
          1,
          needCols === 1
            ? buyMode === 'BOX'
              ? 'BOX選択（複数選択）'
              : '馬番選択'
            : buyMode === '軸1頭ながし'
            ? '軸馬（1頭）'
            : '1着 / 1列目',
          col1
        )}
        {needCols >= 2 &&
          renderMarkRow(
            2,
            buyMode === '軸1頭ながし' ? '相手馬（複数選択）' : '2着 / 2列目',
            col2
          )}
        {needCols >= 3 && renderMarkRow(3, '3着 / 3列目', col3)}
      </div>

      {/* プレビュー & BET追加ボタン */}
      <div className="flex items-center justify-between gap-2 bg-slate-950/90 px-3 py-2 rounded-lg border border-white/10">
        <div className="text-xs space-y-0.5">
          <div>
            展開点数:{' '}
            <span className="font-black text-amber-300">{previewTickets.length} 点</span>
            <span className="mx-1.5 text-slate-600">|</span>
            必要メダル:{' '}
            <span
              className={`font-black ${
                previewCost > remainingAfterCart ? 'text-rose-400' : 'text-white'
              }`}
            >
              {previewCost.toLocaleString()} 枚
            </span>
          </div>
          {previewTickets.length > 0 && (
            <div className="text-[11px] text-cyan-300">
              合成オッズ目安: <span className="font-bold">{previewSyntheticOdds} 倍</span>
            </div>
          )}
        </div>

        <button
          onClick={handleAdd}
          disabled={previewTickets.length === 0 || previewCost > remainingAfterCart}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-black cursor-pointer transition"
        >
          <PlusCircle className="w-4 h-4" />
          馬券を追加
        </button>
      </div>

      {/* 購入済み馬券カート */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-300">
            🎫 購入予定馬券 ({cart.length}点 / 合計 {totalCartStake.toLocaleString()} 枚)
          </span>
          {cart.length > 0 && (
            <button
              onClick={() => {
                soundEngine.playClick();
                onClearCart();
              }}
              className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              全取消
            </button>
          )}
        </div>

        <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
          {cart.length === 0 ? (
            <div className="text-center py-4 text-xs text-slate-500 bg-slate-950/40 rounded-lg border border-dashed border-white/10">
              馬券が未選択です（BETなしでのレース観戦も可能）
            </div>
          ) : (
            cart.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between bg-slate-950/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px] shrink-0">
                    {t.ticketType}
                  </span>
                  <span className="font-mono font-bold text-white truncate">{t.label}</span>
                  <span className="text-slate-400 text-[11px] shrink-0">
                    {t.oddsRange
                      ? `${t.oddsRange[0]}~${t.oddsRange[1]}倍`
                      : `${t.odds.toFixed(1)}倍`}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-amber-200">{t.stake}枚</span>
                  <button
                    onClick={() => onRemoveTicket(t.id)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 発走ボタン */}
      <button
        onClick={onStartRace}
        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-base tracking-wide shadow-lg animate-pulse-gold cursor-pointer transition"
      >
        🏇 {cart.length > 0 ? `BET確定・発走！ (${totalCartStake.toLocaleString()}枚)` : '観戦モードで発走！'}
      </button>
    </div>
  );
};
