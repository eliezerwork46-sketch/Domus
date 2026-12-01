"use client";

import React from "react";
import type { HeatmapCellDto, WaterfallBarDto } from "../../core/snapshot-builder";

export function WaterfallMiniChart({ bars }: { bars: WaterfallBarDto[] }) {
  const maxAbs = Math.max(1, ...bars.map((b) => Math.abs(b.amount.reais)));

  return (
    <div className="space-y-2.5">
      {bars.map((bar) => {
        const pct = Math.max(6, Math.round((Math.abs(bar.amount.reais) / maxAbs) * 100));
        const barColor =
          bar.kind === "inflow"
            ? "bg-[#34D399]"
            : bar.kind === "saving"
              ? "bg-[#F3D77D]"
              : bar.kind === "margin"
                ? "bg-[#60A5FA]"
                : "bg-[#64748B]";

        return (
          <div key={bar.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8F96A6]">{bar.label}</span>
              <span className="sensitive-num font-medium text-white tabular-nums">{bar.amount.parts.full}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DailyHeatmapGrid({ cells }: { cells: HeatmapCellDto[] }) {
  const palette: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: "bg-white/[0.035] border-white/[0.05]",
    1: "bg-[#34D399]/20 border-[#34D399]/30",
    2: "bg-[#34D399]/40 border-[#34D399]/50",
    3: "bg-[#F3D77D]/45 border-[#F3D77D]/60",
    4: "bg-[#F87171]/55 border-[#F87171]/70",
  };

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-[9.5px] text-[#596070] text-center uppercase">
        <span>L</span>
        <span>M</span>
        <span>X</span>
        <span>J</span>
        <span>V</span>
        <span>S</span>
        <span>D</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((c) => (
          <div
            key={c.dateIso}
            title={`${c.dateIso}: R$ ${c.spendReais.toFixed(2)}`}
            className={`h-6 rounded-md border flex items-center justify-center text-[10px] tabular-nums text-white/75 ${palette[c.intensity]}`}
          >
            {c.dayOfMonth}
          </div>
        ))}
      </div>
    </div>
  );
}
