"use client";

import React, { useState } from "react";
import type { BurnCurvePoint } from "../../core/snapshot-builder";

function fmtBrlShort(val: number): string {
  return "R$ " + Math.round(val).toLocaleString("pt-BR");
}

export function LiquidityBurnChart({
  points,
  activeDay,
}: {
  points: BurnCurvePoint[];
  activeDay: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return <p className="ds-body ds-text-secondary py-6">Sin datos de liquidez en el ciclo.</p>;
  }

  const width = 820;
  const height = 285;
  const padL = 54;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxY = Math.max(
    1000,
    ...points.map((p) =>
      Math.max(p.idealPaceReais, p.actualRemainingReais ?? 0, p.projectedRemainingReais ?? 0)
    )
  ) * 1.08;

  const xAt = (idx: number) =>
    padL + (points.length <= 1 ? 0 : (idx / (points.length - 1)) * innerW);
  const yAt = (val: number) => padT + innerH - (Math.max(0, val) / maxY) * innerH;

  const actualPts = points
    .map((p, i) => (p.actualRemainingReais !== null ? { x: xAt(i), y: yAt(p.actualRemainingReais), p } : null))
    .filter((x): x is { x: number; y: number; p: BurnCurvePoint } => x !== null);

  const projPts = points
    .map((p, i) =>
      p.projectedRemainingReais !== null ? { x: xAt(i), y: yAt(p.projectedRemainingReais), p } : null
    )
    .filter((x): x is { x: number; y: number; p: BurnCurvePoint } => x !== null);

  const idealPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.idealPaceReais).toFixed(1)}`)
    .join(" ");

  const actualLine = actualPts
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const actualArea =
    actualPts.length > 1
      ? `${actualLine} L${actualPts[actualPts.length - 1]!.x.toFixed(1)},${(padT + innerH).toFixed(1)} L${actualPts[0]!.x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
      : "";

  const projLine = projPts
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const activeIdx = Math.max(0, Math.min(points.length - 1, activeDay - 1));
  const inspectedIdx = hoverIdx ?? activeIdx;
  const inspected = points[inspectedIdx]!;
  const inspectedVal = inspected.actualRemainingReais ?? inspected.projectedRemainingReais ?? 0;

  return (
    <div className="relative select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-4 text-[11px] text-[#8F96A6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Liquidez Real
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 border-t border-dashed border-[#F3D77D]" /> Proyección Cierre
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-white/25" /> Ritmo Lineal
          </span>
        </div>

        <div className="fey-tooltip flex items-center gap-3 text-xs py-1 px-2.5">
          <span className="text-[#8F96A6]">
            Día {inspected.day} ({inspected.dateLabel})
          </span>
          <span className="sensitive-num font-semibold text-[#34D399]">{fmtBrlShort(inspectedVal)}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
          setHoverIdx(Math.round(ratio * (points.length - 1)));
        }}
      >
        <defs>
          <linearGradient id="jadeBurnFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.28" />
            <stop offset="85%" stopColor="#34D399" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
          <filter id="jadeGlow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Guías horizontales sutiles */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          const val = maxY * t;
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.055)"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#596070"
                className="sensitive-num"
              >
                {(val / 1000).toFixed(0)}k
              </text>
            </g>
          );
        })}

        {/* Guía de ritmo lineal ideal */}
        <path d={idealPath} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />

        {/* Área y curva real */}
        {actualArea && <path d={actualArea} fill="url(#jadeBurnFill)" />}
        {actualLine && (
          <path
            d={actualLine}
            fill="none"
            stroke="#34D399"
            strokeWidth="2.4"
            strokeLinecap="round"
            filter="url(#jadeGlow)"
          />
        )}

        {/* Proyección punteada hasta el próximo 5º día útil */}
        {projLine && (
          <path
            d={projLine}
            fill="none"
            stroke="#F3D77D"
            strokeWidth="1.9"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        )}

        {/* Cursor vertical interactivo */}
        <line
          x1={xAt(inspectedIdx)}
          x2={xAt(inspectedIdx)}
          y1={padT}
          y2={padT + innerH}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <circle
          cx={xAt(inspectedIdx)}
          cy={yAt(inspectedVal)}
          r="4.8"
          fill="#050608"
          stroke={inspected.actualRemainingReais !== null ? "#34D399" : "#F3D77D"}
          strokeWidth="2.4"
        />

        {/* Etiquetas del eje X espaciadas */}
        {points
          .filter((_, idx) => idx === 0 || idx === activeIdx || idx === points.length - 1 || idx % 7 === 0)
          .map((p) => {
            const idx = p.day - 1;
            return (
              <text
                key={p.day}
                x={xAt(idx)}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fill={idx === activeIdx ? "#34D399" : "#687082"}
              >
                {p.dateLabel}
              </text>
            );
          })}
      </svg>
    </div>
  );
}
