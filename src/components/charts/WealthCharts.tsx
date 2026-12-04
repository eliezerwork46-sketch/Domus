"use client";

import React, { useState } from "react";

export interface WealthSeriesItem {
  label: string;
  nominalReais: number;
  realIpcaAdjustedReais: number;
  cdiBenchmarkReais: number;
}

export function WealthCurveChart({ series }: { series: WealthSeriesItem[] }) {
  const [hoverIdx, setHoverIdx] = useState<number>(Math.max(0, series.length - 1));

  if (series.length === 0) {
    return <p className="ds-body ds-text-secondary py-6">Sin datos históricos suficientes.</p>;
  }

  const width = 820;
  const height = 280;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = series.flatMap((s) => [s.nominalReais, s.realIpcaAdjustedReais, s.cdiBenchmarkReais]);
  const minY = Math.min(...vals) * 0.92;
  const maxY = Math.max(...vals) * 1.06;
  const spanY = Math.max(1000, maxY - minY);

  const xAt = (i: number) => padL + (series.length <= 1 ? 0 : (i / (series.length - 1)) * innerW);
  const yAt = (v: number) => padT + innerH - ((v - minY) / spanY) * innerH;

  const nomPath = series.map((s, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(s.nominalReais).toFixed(1)}`).join(" ");
  const realPath = series
    .map((s, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(s.realIpcaAdjustedReais).toFixed(1)}`)
    .join(" ");
  const cdiPath = series
    .map((s, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(s.cdiBenchmarkReais).toFixed(1)}`)
    .join(" ");

  const nomArea = `${nomPath} L${xAt(series.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;
  const inspected = series[hoverIdx] ?? series[series.length - 1]!;

  return (
    <div className="select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-4 text-[11px] text-[#8F96A6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Patrimonio Nominal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F3D77D]" /> Poder Real Ex-IPCA
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 border-t border-dashed border-white/40" /> Benchmark 100% CDI
          </span>
        </div>

        <div className="fey-tooltip flex items-center gap-3 text-xs py-1 px-2.5">
          <span className="text-white font-medium">{inspected.label} 2026</span>
          <span className="sensitive-num text-[#34D399]">
            R$ {Math.round(inspected.nominalReais).toLocaleString("pt-BR")}
          </span>
          <span className="sensitive-num text-[#F3D77D]">
            Real R$ {Math.round(inspected.realIpcaAdjustedReais).toLocaleString("pt-BR")}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
          setHoverIdx(Math.round(ratio * (series.length - 1)));
        }}
      >
        <defs>
          <linearGradient id="wealthJadeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          const v = minY + spanY * t;
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#596070" className="sensitive-num">
                {(v / 1000).toFixed(0)}k
              </text>
            </g>
          );
        })}

        <path d={nomArea} fill="url(#wealthJadeGrad)" />
        <path d={cdiPath} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" strokeDasharray="4 4" />
        <path d={realPath} fill="none" stroke="#F3D77D" strokeWidth="2.1" strokeLinecap="round" />
        <path d={nomPath} fill="none" stroke="#34D399" strokeWidth="2.6" strokeLinecap="round" />

        <line
          x1={xAt(hoverIdx)}
          x2={xAt(hoverIdx)}
          y1={padT}
          y2={padT + innerH}
          stroke="rgba(255,255,255,0.22)"
          strokeDasharray="2 3"
        />
        <circle cx={xAt(hoverIdx)} cy={yAt(inspected.nominalReais)} r="4.5" fill="#050608" stroke="#34D399" strokeWidth="2.4" />

        {series.map((s, idx) => (
          <text
            key={s.label}
            x={xAt(idx)}
            y={height - 9}
            textAnchor="middle"
            fontSize="10"
            fill={idx === hoverIdx ? "#FFFFFF" : "#687082"}
          >
            {s.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function AssetDonutRing({
  slices,
}: {
  slices: { assetClass: string; label: string; colorHex: string; shareBps: number; sharePctLabel: string }[];
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width="132" height="132" viewBox="0 0 132 132" className="shrink-0">
        <circle cx="66" cy="66" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="13" />
        {slices.map((s) => {
          const dash = (s.shareBps / 10000) * circumference;
          const strokeDasharray = `${Math.max(0, dash - 2.5)} ${circumference}`;
          const strokeDashoffset = -offsetAcc;
          offsetAcc += dash;
          return (
            <circle
              key={s.assetClass}
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke={s.colorHex}
              strokeWidth="13"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 66 66)"
            />
          );
        })}
        <text x="66" y="63" textAnchor="middle" fontSize="10" fill="#8F96A6">
          CARTERA
        </text>
        <text x="66" y="78" textAnchor="middle" fontSize="12" fontWeight="600" fill="#FFFFFF">
          100%
        </text>
      </svg>

      <div className="flex-1 space-y-2">
        {slices.map((s) => (
          <div key={s.assetClass} className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 text-[#C8CDD8] truncate">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="font-semibold text-white tabular-nums ml-2">{s.sharePctLabel}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
