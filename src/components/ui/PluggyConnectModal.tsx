"use client";

import React, { useState } from "react";
import { getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import { Badge, Button, Card, CardHeader, CardSection, Input } from "../primitives";

export interface PluggyConnectModalProps {
  open: boolean;
  onClose: () => void;
  onSynced: () => Promise<void>;
}

export function PluggyConnectModal({ open, onClose, onSynced }: PluggyConnectModalProps) {
  const [memberRole, setMemberRole] = useState<MemberRole>("tony");
  const allowedInsts = getInstitutionsForMember(memberRole);
  const [institutionCode, setInstitutionCode] = useState<string>(allowedInsts[0]?.code ?? "NU");
  const [connectUrl, setConnectUrl] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  function handleRoleChange(next: MemberRole) {
    setMemberRole(next);
    const list = getInstitutionsForMember(next);
    if (!list.some((i) => i.code === institutionCode)) {
      setInstitutionCode(list[0]?.code ?? "NU");
    }
  }

  async function handleGenerateToken() {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/pluggy-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberRole }),
      });
      const data = (await res.json()) as { connectUrl?: string; error?: string };
      if (!res.ok || !data.connectUrl) {
        setErrorMsg(data.error ?? "No se pudo iniciar la sesión con Pluggy.");
        return;
      }
      setConnectUrl(data.connectUrl);
      setStatusMsg("Enlace seguro de Open Finance listo. Ábrelo para autorizar tu banco.");
    } catch {
      setErrorMsg("Error de red al solicitar el token de Pluggy.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/pluggy-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: itemId.trim(),
          memberRole,
          institutionCode,
        }),
      });
      const data = (await res.json()) as {
        accountsSynced?: number;
        transactionsSynced?: number;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "No se pudo sincronizar el ítem.");
        return;
      }
      setStatusMsg(
        `Sincronizadas ${data.accountsSynced ?? 0} cuentas y ${data.transactionsSynced ?? 0} movimientos.`
      );
      setItemId("");
      await onSynced();
    } catch {
      setErrorMsg("Error de conexión durante la sincronización.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card className="w-full max-w-[520px]" style={{ boxShadow: "var(--ds-overlay-shadow)" }}>
        <CardHeader
          title="Conectar banco con Open Finance"
          subtitle="Autorización oficial Pluggy Brasil · lectura pasiva sin consumo de cuota"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="ds-field">
              <label htmlFor="plg-role" className="ds-field-label">
                Titular
              </label>
              <div className="ds-input-wrap">
                <select
                  id="plg-role"
                  value={memberRole}
                  onChange={(e) => handleRoleChange(e.target.value as MemberRole)}
                  className="ds-input"
                >
                  <option value="tony">Tony</option>
                  <option value="loli">Loli</option>
                </select>
              </div>
            </div>

            <div className="ds-field">
              <label htmlFor="plg-bank" className="ds-field-label">
                Banco
              </label>
              <div className="ds-input-wrap">
                <select
                  id="plg-bank"
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value)}
                  className="ds-input"
                >
                  {allowedInsts.map((inst) => (
                    <option key={inst.code} value={inst.code}>
                      {inst.shortName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleGenerateToken()}>
              1. Generar acceso Pluggy Connect
            </Button>
            {connectUrl && (
              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-button"
                data-variant="secondary"
                data-size="sm"
              >
                Abrir Pluggy Connect
              </a>
            )}
          </div>

          <CardSection>
            <form onSubmit={handleSyncItem} className="space-y-3">
              <Input
                label="2. Sincronizar Item ID de Pluggy"
                placeholder="Pega el itemId generado tras autorizar tu banco"
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                hint="Trae saldos, límites de tarjeta e historial desde febrero 2026"
              />
              <Button type="submit" variant="secondary" fullWidth loading={busy} disabled={!itemId.trim()}>
                Sincronizar banco ahora
              </Button>
            </form>
          </CardSection>

          {statusMsg && (
            <Badge tone="positive" dot>
              {statusMsg}
            </Badge>
          )}
          {errorMsg && (
            <Badge tone="negative" dot>
              {errorMsg}
            </Badge>
          )}
        </div>
      </Card>
    </div>
  );
}
