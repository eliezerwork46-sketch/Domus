"use client";

import React, { useState } from "react";
import type { BudgetRowDto } from "../../core/snapshot-builder";
import { Button, Card, CardHeader, Input } from "../primitives";

export interface DescriptionEditorModalProps {
  open: boolean;
  onClose: () => void;
  txId: string;
  rawText: string;
  initialDescription: string;
  initialCategorySlug: string;
  suggestions: string[];
  categories: BudgetRowDto[];
  onSaved: () => Promise<void>;
}

export function DescriptionEditorModal({
  open,
  onClose,
  txId,
  rawText,
  initialDescription,
  initialCategorySlug,
  suggestions,
  categories,
  onSaved,
}: DescriptionEditorModalProps) {
  const [desc, setDesc] = useState(initialDescription);
  const [catSlug, setCatSlug] = useState(initialCategorySlug);
  const [rememberRule, setRememberRule] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/descriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txId,
          newDescription: desc,
          categorySlug: catSlug,
          rememberRule,
        }),
      });
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card className="w-full max-w-[440px]" style={{ boxShadow: "var(--ds-overlay-shadow)" }}>
        <CardHeader
          title="Renombrar movimiento"
          subtitle="El cambio se guarda en la memoria de descripciones"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="ds-caption ds-text-tertiary ds-truncate" title={rawText} style={{ textTransform: "none", letterSpacing: 0 }}>
            Texto original: {rawText}
          </p>

          <div>
            <Input
              label="Descripción"
              list="domus-desc-list"
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
            <datalist id="domus-desc-list">
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="ds-field">
            <label htmlFor="desc-cat" className="ds-field-label">
              Categoría
            </label>
            <div className="ds-input-wrap">
              <select
                id="desc-cat"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                className="ds-input"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 ds-label ds-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={rememberRule}
              onChange={(e) => setRememberRule(e.target.checked)}
              style={{ accentColor: "var(--ds-accent)" }}
            />
            <span>Recordar para futuros movimientos iguales</span>
          </label>

          <Button type="submit" variant="primary" fullWidth loading={saving}>
            {saving ? "Guardando..." : "Aplicar y recordar"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
