import React, { useMemo, useState } from 'react';
import type { HorseEntry } from '../types/racing';

interface RadarComparisonProps {
  horses: HorseEntry[];
}

const AXES = [
  { key: 'speed', label: 'スピード' },
  { key: 'agility', label: '瞬発力' },
  { key: 'track', label: 'コース適性' },
  { key: 'form', label: '近走状態' },
  { key: 'pace', label: '展開適性' },
  { key: 'jockeyBlood', label: '騎手・血統' },
] as const;

const LINE_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f97316', '#c084fc'];

export const RadarComparison: React.FC<RadarComparisonProps> = ({ horses }) => {
  const sortedByAi = useMemo(
    () => [...horses].sort((a, b) => b.aiScore - a.aiScore),
    [horses]
  );

  const [selectedUmas, setSelectedUmas] = useState<number[]>(() =>
    sortedByAi.slice(0, 3).map((h) => h.uma)
  );
  const [showAvg, setShowAvg] = useState<boolean>(true);

  const toggleUma = (uma: number) => {
    setSelectedUmas((prev) => {
      if (prev.includes(uma)) return prev.filter((u) => u !== uma);
      if (prev.length >= 5) return [...prev.slice(1), uma];
      return [...prev, uma];
    });
  };

  const raceAvg = useMemo(() => {
    const n = Math.max(1, horses.length);
    return {
      speed: horses.reduce((s, h) => s + h.capabilities.speed, 0) / n,
      agility: horses.reduce((s, h) => s + h.capabilities.agility, 0) / n,
      track: horses.reduce((s, h) => s + h.capabilities.track, 0) / n,
      form: horses.reduce((s, h) => s + h.capabilities.form, 0) / n,
      pace: horses.reduce((s, h) => s + h.capabilities.pace, 0) / n,
      jockeyBlood: horses.reduce((s, h) => s + h.capabilities.jockeyBlood, 0) / n,
    };
  }, [horses]);

  const selectedHorses = useMemo(
    () => selectedUmas.map((u) => horses.find((h) => h.uma === u)).filter(Boolean) as HorseEntry[],
    [horses, selectedUmas]
  );

  const cx = 160;
  const cy = 150;
  const radius = 104;

  const getPoint = (axisIdx: number, val: number) => {
    const angle = -Math.PI / 2 + (axisIdx * 2 * Math.PI) / AXES.length;
    const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const buildPolygonPoints = (vals: number[]) =>
    vals
      .map((v, i) => {
        const pt = getPoint(i, v);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3 sm:p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-amber-300">
            📊 6大能力レーダーチャート (0〜100点比較)
          </h3>
          <p className="text-[11px] text-slate-400">
            最大5頭まで重ね合わせ比較できます（初期選択：AI上位3頭）
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedUmas(sortedByAi.slice(0, 5).map((h) => h.uma))}
            className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-200 border border-white/10 cursor-pointer"
          >
            上位5頭
          </button>
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showAvg}
              onChange={(e) => setShowAvg(e.target.checked)}
              className="accent-amber-400"
            />
            レース平均
          </label>
        </div>
      </div>

      {/* 馬選択チップ */}
      <div className="flex flex-wrap gap-1.5">
        {sortedByAi.map((h) => {
          const activeIdx = selectedUmas.indexOf(h.uma);
          const isSelected = activeIdx !== -1;
          return (
            <button
              key={h.uma}
              onClick={() => toggleUma(h.uma)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs border transition cursor-pointer ${
                isSelected
                  ? 'bg-slate-800 border-amber-400 text-white font-bold'
                  : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <span
                className="w-4 h-4 rounded text-[10px] font-black flex items-center justify-center"
                style={{ backgroundColor: h.wakuColor.bg, color: h.wakuColor.fg }}
              >
                {h.uma}
              </span>
              <span>{h.mark}{h.name}</span>
              {isSelected && (
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: LINE_COLORS[activeIdx % LINE_COLORS.length] }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* チャート + 数値テーブル */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-5 flex justify-center">
          <svg viewBox="0 0 320 300" className="w-full max-w-[320px] h-auto">
            {/* 同心六角形グリッド */}
            {[20, 40, 60, 80, 100].map((lv) => (
              <polygon
                key={lv}
                points={buildPolygonPoints(AXES.map(() => lv))}
                fill="none"
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="1"
              />
            ))}
            {/* 軸線 & ラベル */}
            {AXES.map((ax, i) => {
              const pt = getPoint(i, 100);
              const lblPt = getPoint(i, 120);
              return (
                <g key={ax.key}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={pt.x}
                    y2={pt.y}
                    stroke="rgba(148,163,184,0.25)"
                    strokeWidth="1"
                  />
                  <text
                    x={lblPt.x}
                    y={lblPt.y}
                    fill="#cbd5e1"
                    fontSize="10.5"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}

            {/* レース平均 */}
            {showAvg && (
              <polygon
                points={buildPolygonPoints(AXES.map((ax) => raceAvg[ax.key]))}
                fill="rgba(148,163,184,0.12)"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* 選択馬ポリゴン */}
            {selectedHorses.map((h, idx) => {
              const color = LINE_COLORS[idx % LINE_COLORS.length];
              const pts = buildPolygonPoints(AXES.map((ax) => h.capabilities[ax.key]));
              return (
                <polygon
                  key={h.uma}
                  points={pts}
                  fill={color}
                  fillOpacity={0.14}
                  stroke={color}
                  strokeWidth="2.2"
                />
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-sky-300 border-b border-white/15">
                <th className="py-1.5 px-1.5 text-left">馬名</th>
                <th className="py-1.5 px-1 text-center">速</th>
                <th className="py-1.5 px-1 text-center">瞬</th>
                <th className="py-1.5 px-1 text-center">適</th>
                <th className="py-1.5 px-1 text-center">近</th>
                <th className="py-1.5 px-1 text-center">展</th>
                <th className="py-1.5 px-1 text-center">血</th>
                <th className="py-1.5 px-1.5 text-right">総合</th>
              </tr>
            </thead>
            <tbody>
              {showAvg && (
                <tr className="border-b border-white/10 bg-slate-800/40 text-slate-300">
                  <td className="py-1.5 px-1.5 font-bold">★ レース平均</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.speed.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.agility.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.track.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.form.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.pace.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center">{raceAvg.jockeyBlood.toFixed(0)}</td>
                  <td className="py-1.5 px-1.5 text-right">-</td>
                </tr>
              )}
              {selectedHorses.map((h, idx) => (
                <tr key={h.uma} className="border-b border-white/10 hover:bg-white/5">
                  <td className="py-1.5 px-1.5 font-bold flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                    />
                    <span className="text-amber-300">{h.uma}</span>
                    <span className="text-white">{h.name}</span>
                  </td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.speed.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.agility.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.track.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.form.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.pace.toFixed(0)}</td>
                  <td className="py-1.5 px-1 text-center font-mono">{h.capabilities.jockeyBlood.toFixed(0)}</td>
                  <td className="py-1.5 px-1.5 text-right font-black text-amber-300">
                    {h.aiScore.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
