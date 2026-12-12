import React from 'react';
import { Award, History, RotateCcw, TrendingUp } from 'lucide-react';
import type { PlayerStats, TicketType } from '../types/racing';

interface StatsDashboardProps {
  stats: PlayerStats;
  onResetStats: () => void;
}

const TICKET_ORDER: TicketType[] = ['単勝', '複勝', '馬連', 'ワイド', '馬単', '三連複', '三連単'];

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ stats, onResetStats }) => {
  const roi = stats.totalInvest > 0 ? (stats.totalPayout / stats.totalInvest) * 100 : 0;
  const hitRate = stats.totalRaces > 0 ? (stats.hitRaces / stats.totalRaces) * 100 : 0;
  const net = stats.totalPayout - stats.totalInvest;

  return (
    <div className="space-y-4">
      {/* KPIカード */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">通算回収率 (ROI)</div>
          <div
            className={`text-2xl font-black mt-1 ${
              roi >= 100 ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {roi.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            投資 {stats.totalInvest.toLocaleString()} / 回収 {stats.totalPayout.toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">通算収支</div>
          <div
            className={`text-2xl font-black mt-1 ${
              net >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {net >= 0 ? `+${net.toLocaleString()}` : net.toLocaleString()} 枚
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            フリー補給回数: {stats.freeRefillCount} 回
          </div>
        </div>

        <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">レース的中率</div>
          <div className="text-2xl font-black mt-1 text-sky-300">{hitRate.toFixed(1)}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            的中 {stats.hitRaces} / 参加 {stats.totalRaces} R
          </div>
        </div>

        <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">最高記録配当</div>
          <div className="text-2xl font-black mt-1 text-amber-300">
            {stats.hallOfFame.length > 0 ? `${stats.hallOfFame[0].odds.toFixed(1)}倍` : '-'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            {stats.hallOfFame[0]?.raceName ?? 'まだ的中記録がありません'}
          </div>
        </div>
      </div>

      {/* 券種別成績 */}
      <div className="bg-slate-900/90 border border-white/10 rounded-xl p-4">
        <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5 mb-3">
          <TrendingUp className="w-4 h-4" />
          券種別パフォーマンス
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-sky-300 border-b border-white/15 text-left">
                <th className="py-1.5 px-2">券種</th>
                <th className="py-1.5 px-2 text-right">購入点数</th>
                <th className="py-1.5 px-2 text-right">的中数</th>
                <th className="py-1.5 px-2 text-right">投資メダル</th>
                <th className="py-1.5 px-2 text-right">回収メダル</th>
                <th className="py-1.5 px-2 text-right">回収率</th>
              </tr>
            </thead>
            <tbody>
              {TICKET_ORDER.map((tt) => {
                const s = stats.byTicketType[tt];
                const tRoi = s.invest > 0 ? (s.payout / s.invest) * 100 : 0;
                return (
                  <tr key={tt} className="border-b border-white/10">
                    <td className="py-1.5 px-2 font-bold text-white">{tt}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.bets}</td>
                    <td className="py-1.5 px-2 text-right font-mono text-amber-300">{s.hits}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.invest.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.payout.toLocaleString()}</td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono font-bold ${
                        tRoi >= 100 ? 'text-emerald-400' : 'text-slate-300'
                      }`}
                    >
                      {s.invest > 0 ? `${tRoi.toFixed(1)}%` : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 殿堂入り最高配当ランキング & 直近履歴 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-4">
          <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5 mb-3">
            <Award className="w-4 h-4" />
            歴代高配当ベスト10（殿堂入り）
          </h3>
          {stats.hallOfFame.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              レースで的中すると、高配当記録がここに殿堂入りします。
            </p>
          ) : (
            <div className="space-y-1.5">
              {stats.hallOfFame.map((rec, i) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between bg-slate-950/70 px-3 py-2 rounded-lg text-xs border border-white/5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black text-amber-400 w-5">{i + 1}位</span>
                    <div className="truncate">
                      <div className="font-bold text-white truncate">
                        {rec.ticketType} [{rec.combination}]
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {rec.grade} {rec.raceName}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-amber-300">{rec.odds.toFixed(1)}倍</div>
                    <div className="text-[10px] text-emerald-300">
                      +{rec.payout.toLocaleString()}枚
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/90 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-sky-300 flex items-center gap-1.5">
              <History className="w-4 h-4" />
              直近レース履歴
            </h3>
            <button
              onClick={onResetStats}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              戦績リセット
            </button>
          </div>
          {stats.recentResults.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">まだレース履歴がありません。</p>
          ) : (
            <div className="space-y-1.5">
              {stats.recentResults.map((r, idx) => (
                <div
                  key={`${r.raceId}_${idx}`}
                  className="flex items-center justify-between bg-slate-950/70 px-3 py-2 rounded-lg text-xs border border-white/5"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {r.grade} {r.raceName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{r.top3Text}</div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <div
                      className={`font-black ${
                        r.payout > 0 ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {r.payout > 0 ? `+${r.payout.toLocaleString()}枚` : '不的中'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      投資 {r.invest.toLocaleString()}枚
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
