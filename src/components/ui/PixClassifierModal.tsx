"use client";

import React, { useState } from "react";

export interface PixClassifierModalProps {
  open: boolean;
  onClose: () => void;
  counterpartyHmac: string;
  maskedDoc: string;
  initialAlias: string;
  onSaved: () => Promise<void>;
}

const CATEGORIES = [
  { slug: "vivienda", label: "Vivienda y Condominio" },
  { slug: "supermercado", label: "Supermercado y Hogar" },
  { slug: "salud", label: "Salud y Farmacia (IRPF)" },
  { slug: "transporte", label: "Movilidad y Combustible" },
  { slug: "educacion", label: "Educación y Formación (IRPF)" },
  { slug: "ocio", label: "Restaurantes y Ocio" },
  { slug: "servicios", label: "Servicios, Fibra y Energía" },
];

export function PixClassifierModal({
  open,
  onClose,
  counterpartyHmac,
  maskedDoc,
  initialAlias,
  onSaved,
}: PixClassifierModalProps) {
  const [alias, setAlias] = useState(initialAlias);
  const [categorySlug, setCategorySlug] = useState("servicios");
  const [flowKind, setFlowKind] = useState<"FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER">(
    "VARIABLE_EXPENSE"
  );
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/pix-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          counterpartyHmac,
          displayAlias: alias,
          maskedDoc,
          categorySlug,
          flowKind,
        }),
      });
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="g-card w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="micro-label">MEMORIA PIX HMAC-SHA256</div>
            <h3 className="text-base font-semibold text-white mt-0.5">Clasificar Contraparte Recurrente</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8F96A6] hover:text-white text-sm px-2 py-1"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs text-[#8F96A6] flex justify-between">
            <span>Documento enmascarado</span>
            <span className="font-mono text-white">{maskedDoc || "***.***.***-**"}</span>
          </div>

          <div>
            <label className="micro-label block mb-1.5">Alias Permanente</label>
            <input
              type="text"
              required
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#080A0F] px-3.5 py-2 text-sm text-white focus:border-[#34D399] focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block mb-1.5">Categoría Presupuestaria</label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#080A0F] px-3.5 py-2 text-sm text-white focus:border-[#34D399] focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="micro-label block mb-1.5">Naturaleza Contable</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "VARIABLE_EXPENSE", label: "Variable" },
                { id: "FIXED_EXPENSE", label: "Fijo Mensual" },
                { id: "INTERNAL_TRANSFER", label: "Interno Neutro" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFlowKind(opt.id as typeof flowKind)}
                  className={`rounded-xl py-2 text-xs font-medium border transition-all ${
                    flowKind === opt.id
                      ? "border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]"
                      : "border-white/[0.08] bg-white/[0.02] text-[#8F96A6]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#34D399] py-2.5 text-xs font-semibold text-[#050608] hover:bg-[#10B981] transition-colors"
          >
            {saving ? "Guardando regla..." : "Guardar Regla Permanente"}
          </button>
        </form>
      </div>
    </div>
  );
}
