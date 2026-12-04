"use client";

import React, { useState } from "react";
import { getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import { loadPluggyConnectConstructor } from "../../lib/pluggy-connect-loader";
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
  const [itemId, setItemId] = useState<string>("");
  const [showManual, setShowManual] = useState(false);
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

  async function syncItemById(targetItemId: string) {
    const res = await fetch("/api/connections/pluggy-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: targetItemId,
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
      throw new Error(data.error ?? "No se pudo sincronizar el banco.");
    }
    setStatusMsg(
      `Sincronizadas ${data.accountsSynced ?? 0} cuentas y ${data.transactionsSynced ?? 0} movimientos en Supabase.`
    );
    setItemId("");
    await onSynced();
  }

  async function handleOneClickConnect() {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const isHttpsPublic =
        origin.startsWith("https://") && !origin.includes("localhost") && !origin.includes("127.0.0.1");
      const oauthRedirectUri = isHttpsPublic
        ? `${origin}/ajustes?pluggy_oauth=1&memberRole=${encodeURIComponent(memberRole)}&institutionCode=${encodeURIComponent(institutionCode)}`
        : undefined;

      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "domus_pending_pluggy_connect",
          JSON.stringify({ memberRole, institutionCode })
        );
      }

      const res = await fetch("/api/connections/pluggy-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberRole, oauthRedirectUri }),
      });
      const data = (await res.json()) as {
        accessToken?: string;
        connectUrl?: string;
        oauthRedirectUri?: string | null;
        error?: string;
      };
      if (!res.ok || !data.accessToken) {
        setErrorMsg(data.error ?? "No se pudo iniciar la sesión con Pluggy.");
        setBusy(false);
        return;
      }

      if (data.oauthRedirectUri && data.connectUrl && typeof window !== "undefined") {
        setStatusMsg("Redirigiendo a Pluggy Open Finance...");
        window.location.assign(data.connectUrl);
        return;
      }

      const PluggyConnect = await loadPluggyConnectConstructor();
      const widget = new PluggyConnect({
        connectToken: data.accessToken,
        onSuccess: async (payload) => {
          const resolvedId = payload.item?.id ?? payload.id;
          if (!resolvedId) {
            setErrorMsg("Pluggy completó la conexión pero no devolvió el Item ID.");
            setBusy(false);
            return;
          }
          if (typeof window !== "undefined") {
            window.localStorage.setItem("domus_last_pluggy_item_id", resolvedId);
          }
          setStatusMsg(`Banco autorizado (Item ID: ${resolvedId}). Descargando saldos y movimientos...`);
          try {
            try {
              await syncItemById(resolvedId);
            } catch {
              setStatusMsg(`Reintentando descarga para ${resolvedId}...`);
              await new Promise((r) => setTimeout(r, 2500));
              await syncItemById(resolvedId);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Error al sincronizar.";
            setErrorMsg(`${msg} (Item ID: ${resolvedId})`);
          } finally {
            setBusy(false);
          }
        },
        onError: (err) => {
          setErrorMsg(err.message ?? "Error en la ventana de Pluggy Connect.");
          setBusy(false);
        },
        onClose: () => {
          setBusy(false);
        },
      });
      await widget.init();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al abrir Pluggy Connect.");
      setBusy(false);
    }
  }

  async function handleManualSync(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await syncItemById(itemId.trim());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error de conexión.");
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
          subtitle="Autorización oficial Pluggy Brasil · captura automática sin copiar códigos"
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

          <Button
            variant="primary"
            fullWidth
            loading={busy}
            onClick={() => void handleOneClickConnect()}
          >
            {busy ? "Esperando autorización en Pluggy..." : "Conectar y sincronizar banco ahora"}
          </Button>

          <div>
            <Button variant="ghost" size="sm" onClick={() => setShowManual((v) => !v)}>
              {showManual ? "Ocultar ingreso manual" : "¿Ya conectaste un banco en Pluggy? Ingresar Item ID"}
            </Button>
          </div>

          {showManual && (
            <CardSection>
              <form onSubmit={handleManualSync} className="space-y-3">
                <Input
                  label="Item ID de Pluggy"
                  placeholder="Pega el UUID que aparece en dashboard.pluggy.ai -> Items"
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                />
                <Button type="submit" variant="secondary" fullWidth loading={busy} disabled={!itemId.trim()}>
                  Sincronizar por Item ID
                </Button>
              </form>
            </CardSection>
          )}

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
