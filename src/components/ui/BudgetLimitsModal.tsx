"use client";

import React, { useState } from "react";
import type { BudgetRowDto } from "../../core/snapshot-builder";
import { Badge, Button, Card, CardHeader, CardSection, Input } from "../primitives";

export interface BudgetLimitsModalProps {
  open: boolean;
  onClose: () => void;
  rows: BudgetRowDto[];
  onSaved: () => Promise<void>;
}

export function BudgetLimitsModal({ open, onClose, rows, onSaved }: BudgetLimitsModalProps) {
  const [editSlug, setEditSlug] = useState("");
  const [name, setName] = useState("");
  const [limitReais, setLimitReais] = useState("");
  const [isFixed, setIsFixed] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  function loadBudget(r: BudgetRowDto) {
    setEditSlug(r.slug);
    setName(r.name);
    setLimitReais(r.baseLimitReais.toFixed(2));
    setIsFixed(r.isFixed);
  }

  function resetNew() {
    setEditSlug("");
    setName("");
    setLimitReais("");
    setIsFixed(false);
  }

  async function handleSaveOne(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: {
            slug: editSlug || undefined,
            name,
            limitReais,
            isFixed,
            colorHex: "#24493A",
          },
        }),
      });
      resetNew();
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slug: string) {
    setSaving(true);
    try {
      await fetch(`/api/budgets?slug=${encodeURIComponent(slug)}`, { method: "DELETE" });
      if (editSlug === slug) resetNew();
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card
        className="w-full max-w-[560px] max-h-[90dvh] overflow-y-auto"
        style={{ boxShadow: "var(--ds-overlay-shadow)" }}
      >
        <CardHeader
          title="Gestionar presupuestos"
          subtitle="Crear, modificar o eliminar categorías del ciclo"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <div>
          {rows.map((r) => (
            <CardSection key={r.slug} className="!mt-2 !pt-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="ds-label ds-truncate">{r.name}</span>
                  <Badge>{r.isFixed ? "Fijo" : "Variable"}</Badge>
                </div>
                <p className="ds-caption ds-text-tertiary ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
                  Tope mensual R$ {r.baseLimitReais.toFixed(2)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => loadBudget(r)}>
                  Editar
                </Button>
                {rows.length > 1 && (
                  <Button variant="danger" size="sm" onClick={() => void handleDelete(r.slug)}>
                    Quitar
                  </Button>
                )}
              </div>
            </CardSection>
          ))}
        </div>

        <CardSection>
          <form onSubmit={handleSaveOne} className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="ds-caption ds-text-tertiary">
                {editSlug ? "Modificando categoría" : "Nueva categoría"}
              </span>
              {editSlug && (
                <Button variant="ghost" size="sm" onClick={resetNew}>
                  Crear nueva
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Nombre"
                required
                placeholder="Ej. Alquiler Moto"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label="Tope mensual"
                prefix="R$"
                numeric
                required
                placeholder="950,00"
                value={limitReais}
                onChange={(e) => setLimitReais(e.target.value)}
              />
              <div className="ds-field">
                <label htmlFor="bud-type" className="ds-field-label">
                  Tipo
                </label>
                <div className="ds-input-wrap">
                  <select
                    id="bud-type"
                    value={isFixed ? "1" : "0"}
                    onChange={(e) => setIsFixed(e.target.value === "1")}
                    className="ds-input"
                  >
                    <option value="0">Variable</option>
                    <option value="1">Fijo mensual</option>
                  </select>
                </div>
              </div>
            </div>

            <Button type="submit" variant="primary" fullWidth loading={saving}>
              {saving ? "Guardando..." : editSlug ? "Guardar modificación" : "Crear presupuesto"}
            </Button>
          </form>
        </CardSection>
      </Card>
    </div>
  );
}
