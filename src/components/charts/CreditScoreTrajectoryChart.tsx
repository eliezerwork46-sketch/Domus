"use client";

import React, { useState } from "react";

export interface ScoreTrajectoryItem {
  cycleId: string;
  label: string;
  serasa: number;
  spc: number;
  positivo: number;
}

export function CreditScoreTrajectoryChart({ points }: { points: ScoreTrajectoryItem[] }) {
  const [hoverIdx, setHoverIdx] = useState<number>(Math.max(0, points.length - 1));

  if (points.length === 0) {
    return <p className="ds-body ds-text-secondary py-6">Sin historial de scores registrado.</p>;
  }

  const width = 820;
  const height = 260;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const minScore = 650;
  const maxScore = 1000;
  const span = maxScore - minScore;

  const xAt = (i: number) => padL + (points.length <= 1 ? 0 : (i / (points.length - 1)) * innerW);
  const yAt = (v: number) => padT + innerH - ((Math.max(minScore, Math.min(maxScore, v)) - minScore) / span) * innerH;

  const pathFor = (fn: (p: ScoreTrajectoryItem) => number) =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(fn(p)).toFixed(1)}`).join(" ");

  const inspected = points[hoverIdx] ?? points[points.length - 1]!;

  return (
    <div className="select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-4 text-[11px] text-[#8F96A6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Serasa Score
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F3D77D]" /> Consumidor Positivo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#60A5FA]" /> SPC Consumidor
          </span>
        </div>

        <div className="fey-tooltip flex items-center gap-3 text-xs py-1 px-2.5">
          <span className="text-white font-medium">{inspected.label}</span>
          <span className="text-[#34D399] font-semibold">Serasa {inspected.serasa}</span>
          <span className="text-[#F3D77D] font-semibold">Positivo {inspected.positivo}</span>
          <span className="text-[#60A5FA] font-semibold">SPC {inspected.spc}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
          setHoverIdx(Math.round(ratio * (points.length - 1)));
        }}
      >
        {[700, 800, 900, 1000].map((sc) => {
          const y = yAt(sc);
          return (
            <g key={sc}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#596070">
                {sc}
              </text>
            </g>
          );
        })}

        <path d={pathFor((p) => p.spc)} fill="none" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
        <path d={pathFor((p) => p.positivo)} fill="none" stroke="#F3D77D" strokeWidth="2.2" strokeLinecap="round" />
        <path d={pathFor((p) => p.serasa)} fill="none" stroke="#34D399" strokeWidth="2.6" strokeLinecap="round" />

        <line
          x1={xAt(hoverIdx)}
          x2={xAt(hoverIdx)}
          y1={padT}
          y2={padT + innerH}
          stroke="rgba(255,255,255,0.22)"
          strokeDasharray="2 3"
        />

        {points.map((p, idx) => (
          <text
            key={p.cycleId}
            x={xAt(idx)}
            y={height - 9}
            textAnchor="middle"
            fontSize="10"
            fill={idx === hoverIdx ? "#FFFFFF" : "#687082"}
          >
            {p.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
