import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { HorseEntry, RaceProgram } from '../types/racing';

interface HorseNewspaperProps {
  program: RaceProgram;
  betUmaSet: Set<number>;
  onQuickSelectHorse: (uma: number) => void;
}

export const HorseNewspaper: React.FC<HorseNewspaperProps> = ({
  program,
  betUmaSet,
  onQuickSelectHorse,
}) => {
  const [expandedUma, setExpandedUma] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'uma' | 'ai' | 'odds'>('uma');

  const sortedHorses: HorseEntry[] = [...program.horses].sort((a, b) => {
    if (sortBy === 'ai') return b.aiScore - a.aiScore;
    if (sortBy === 'odds') return a.tanOdds - b.tanOdds;
    return a.uma - b.uma;
  });

  return (
    <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3 sm:p-4 space-y-3">
      {/* 新聞ヘッダー */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-black text-amber-300">📰 出馬表・AI専門新聞</span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-cyan-500/30 font-bold">
              {program.paceLabel}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-200 border border-amber-500/30 font-bold">
              {program.chaos.badge}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            行クリックで過去5走＆パドック気配を展開／「BET選択」でマークシートへ即入力
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-white/10 text-xs">
          <button
            onClick={() => setSortBy('uma')}
            className={`px-2.5 py-1 rounded cursor-pointer ${
              sortBy === 'uma' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            馬番順
          </button>
          <button
            onClick={() => setSortBy('ai')}
            className={`px-2.5 py-1 rounded cursor-pointer ${
              sortBy === 'ai' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            AI評価順
          </button>
          <button
            onClick={() => setSortBy('odds')}
            className={`px-2.5 py-1 rounded cursor-pointer ${
              sortBy === 'odds' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            人気順
          </button>
        </div>
      </div>

      {/* 出走馬テーブル */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-sky-300 border-b border-white/15 text-left">
              <th className="py-2 px-1.5">枠/番</th>
              <th className="py-2 px-1 text-center">印</th>
              <th className="py-2 px-1.5">馬名 / 脚質・騎手</th>
              <th className="py-2 px-1.5 hidden md:table-cell">AI指数</th>
              <th className="py-2 px-1.5 text-right">単勝</th>
              <th className="py-2 px-1.5 text-right hidden sm:table-cell">複勝</th>
              <th className="py-2 px-1.5 text-center">操作</th>
            </tr>
          </thead>
          <tbody>
            {sortedHorses.map((h) => {
              const isExpanded = expandedUma === h.uma;
              const isBet = betUmaSet.has(h.uma);
              return (
                <React.Fragment key={h.uma}>
                  <tr
                    onClick={() => setExpandedUma(isExpanded ? null : h.uma)}
                    className={`border-b border-white/10 cursor-pointer transition ${
                      isBet ? 'bg-amber-500/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <td className="py-2 px-1.5 whitespace-nowrap">
                      <span
                        className="inline-flex items-center justify-center w-6 h-6 rounded font-black border border-white/30 text-xs"
                        style={{ backgroundColor: h.wakuColor.bg, color: h.wakuColor.fg }}
                      >
                        {h.uma}
                      </span>
                    </td>
                    <td className="py-2 px-1 text-center font-black text-base text-amber-400">
                      {h.mark || '-'}
                    </td>
                    <td className="py-2 px-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white text-xs sm:text-sm">
                          {isBet && <span className="text-amber-300 mr-1">★</span>}
                          {h.name}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {h.style}
                        </span>
                        {h.valueBadge !== '標準' && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              h.valueBadge.includes('妙味')
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            {h.valueBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {h.sexAge} / {h.weight}kg / {h.jockey} ({h.horseWeight}kg{' '}
                        {h.weightDiff >= 0 ? `+${h.weightDiff}` : h.weightDiff})
                      </div>
                    </td>
                    <td className="py-2 px-1.5 hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-300 w-9">
                          {h.aiScore.toFixed(1)}
                        </span>
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                            style={{ width: `${Math.min(100, h.aiScore)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-1.5 text-right whitespace-nowrap">
                      <div
                        className={`font-mono font-black ${
                          h.tanOdds < 5 ? 'text-rose-400' : h.tanOdds >= 20 ? 'text-emerald-300' : 'text-white'
                        }`}
                      >
                        {h.tanOdds.toFixed(1)}
                      </div>
                      <div className="text-[10px] text-slate-400">{h.popularity}人気</div>
                    </td>
                    <td className="py-2 px-1.5 text-right hidden sm:table-cell font-mono text-slate-300">
                      {h.fukuOddsMin.toFixed(1)}-{h.fukuOddsMax.toFixed(1)}
                    </td>
                    <td className="py-2 px-1.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickSelectHorse(h.uma);
                          }}
                          className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-400/40 font-bold text-[11px] transition cursor-pointer"
                        >
                          BET
                        </button>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="bg-slate-950/70 border-b border-white/10">
                      <td colSpan={7} className="p-3 space-y-2">
                        <div className="flex flex-wrap gap-3 text-xs">
                          <span className="text-amber-300 font-bold">
                            💡 AI寸評: <span className="text-slate-200 font-normal">{h.commentary}</span>
                          </span>
                          <span className="text-cyan-300 font-bold">
                            🐎 パドック: <span className="text-slate-200 font-normal">{h.paddockNote}</span>
                          </span>
                          <span className="text-slate-400">
                            血統: 父 {h.sire} / 母父 {h.bms} ({h.coat.name})
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                          {h.pastRaces.map((pr, idx) => (
                            <div
                              key={idx}
                              className="bg-slate-900 border border-white/10 rounded p-1.5 text-[11px]"
                            >
                              <div className="flex justify-between text-slate-400">
                                <span>{pr.venue} {pr.surface}{pr.distance}</span>
                                <span
                                  className={`font-black ${
                                    pr.rank === 1
                                      ? 'text-amber-300'
                                      : pr.rank <= 3
                                      ? 'text-sky-300'
                                      : 'text-slate-300'
                                  }`}
                                >
                                  {pr.rank}着
                                </span>
                              </div>
                              <div className="text-slate-300 mt-0.5">
                                {pr.raceName} / 上3F {pr.last3f}
                              </div>
                              <div className="text-slate-500 text-[10px]">
                                {pr.popularity}人気 ({pr.margin >= 0 ? `+${pr.margin}` : pr.margin}s)
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
