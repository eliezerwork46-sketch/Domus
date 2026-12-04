"use client";

import React, { useState } from "react";

export interface EconomicPoint {
  label: string;
  incomeReais: number;
  fixedReais: number;
  variableReais: number;
  savedReais: number;
}

export function EconomicMasterChart({ series }: { series: EconomicPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number>(Math.max(0, series.length - 1));

  if (series.length === 0) {
    return <p className="ds-body ds-text-secondary py-6">Sin datos económicos suficientes.</p>;
  }

  const width = 820;
  const height = 280;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    1000,
    ...series.map((s) => Math.max(s.incomeReais, s.fixedReais + s.variableReais + s.savedReais))
  ) * 1.12;

  const stepW = innerW / Math.max(1, series.length);
  const yAt = (v: number) => padT + innerH - (v / maxVal) * innerH;
  const inspected = series[Math.min(series.length - 1, hoverIdx)]!;

  return (
    <div className="select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-4 text-[11px] text-[#8F96A6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" /> Ingresos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#64748B]" /> Gastos Fijos + Var.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F3D77D]" /> Aporte Ahorro
          </span>
        </div>

        {inspected && (
          <div className="fey-tooltip flex items-center gap-3 text-xs py-1 px-2.5">
            <span className="text-white font-medium">{inspected.label}</span>
            <span className="sensitive-num text-[#34D399]">
              +R$ {Math.round(inspected.incomeReais).toLocaleString("pt-BR")}
            </span>
            <span className="sensitive-num text-[#F3D77D]">
              Ahorro R$ {Math.round(inspected.savedReais).toLocaleString("pt-BR")}
            </span>
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {[0, 0.33, 0.66, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#596070" className="sensitive-num">
                {((maxVal * t) / 1000).toFixed(0)}k
              </text>
            </g>
          );
        })}

        {series.map((pt, idx) => {
          const cx = padL + stepW * idx + stepW / 2;
          const barW = Math.min(20, stepW * 0.24);
          const totalOut = pt.fixedReais + pt.variableReais;
          const isHovered = idx === hoverIdx;

          return (
            <g
              key={pt.label}
              onMouseEnter={() => setHoverIdx(idx)}
              className="cursor-pointer"
              opacity={isHovered ? 1 : 0.82}
            >
              {/* Barra Ingresos */}
              <rect
                x={cx - barW * 1.6}
                y={yAt(pt.incomeReais)}
                width={barW}
                height={padT + innerH - yAt(pt.incomeReais)}
                rx="4"
                fill="#34D399"
              />
              {/* Barra Salidas */}
              <rect
                x={cx - barW * 0.4}
                y={yAt(totalOut)}
                width={barW}
                height={padT + innerH - yAt(totalOut)}
                rx="4"
                fill="#475569"
              />
              {/* Barra Aporte Patrimonio */}
              <rect
                x={cx + barW * 0.8}
                y={yAt(pt.savedReais)}
                width={barW}
                height={padT + innerH - yAt(pt.savedReais)}
                rx="4"
                fill="#F3D77D"
              />

              <text
                x={cx}
                y={height - 9}
                textAnchor="middle"
                fontSize="10.5"
                fill={isHovered ? "#FFFFFF" : "#8F96A6"}
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
