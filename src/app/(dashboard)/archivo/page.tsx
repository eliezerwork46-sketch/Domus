"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardSection,
  Input,
  MetricValue,
  Table,
  TableCell,
  TableRow,
} from "../../../components/primitives";
import { useDomus } from "../../../components/ui/DomusContext";
import type { MemberRole } from "../../../core/institutions";
import { centsToParts } from "../../../core/money";
import { loadPluggyConnectConstructor } from "../../../lib/pluggy-connect-loader";
import type { ArchivedBankRecord } from "../../../server/state/archive-store";

type ArchiveBankCode = "CAIXA" | "INTER" | "BEMOL" | "STONE";

const ARCHIVE_BANKS: { code: ArchiveBankCode; label: string; tonyOnly?: boolean }[] = [
  { code: "CAIXA", label: "Caixa Econômica" },
  { code: "INTER", label: "Banco Inter" },
  { code: "BEMOL", label: "Conta Bemol", tonyOnly: true },
  { code: "STONE", label: "Stone / TON" },
];

function ArchiveSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando archivo histórico">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 180, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 240, height: 44 }} />
        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((k) => (
            <span key={k} className="ds-skeleton" style={{ width: 136, height: 24 }} />
          ))}
        </CardSection>
      </Card>
      <Card>
        <span className="ds-skeleton mb-4" style={{ width: 220, height: 20 }} />
        <span className="ds-skeleton" style={{ width: "100%", height: 160 }} />
      </Card>
    </div>
  );
}

export default function HistoricalArchivePluginPage() {
  const { scope, refreshSnapshot } = useDomus();

  const [records, setRecords] = useState<ArchivedBankRecord[]>([]);
  const [hasEnvCredentials, setHasEnvCredentials] = useState(false);
  const [loading, setLoading] = useState(true);

  const [archiveClientId, setArchiveClientId] = useState("");
  const [archiveClientSecret, setArchiveClientSecret] = useState("");
  const [memberRole, setMemberRole] = useState<MemberRole>("tony");
  const [institutionCode, setInstitutionCode] = useState<ArchiveBankCode>("CAIXA");
  const [freeSlot, setFreeSlot] = useState(true);
  const [itemId, setItemId] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterBank, setFilterBank] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    try {
      const savedId = window.localStorage.getItem("domus_archive_pluggy_id");
      const savedSec = window.localStorage.getItem("domus_archive_pluggy_secret");
      if (savedId) setArchiveClientId(savedId);
      if (savedSec) setArchiveClientSecret(savedSec);
    } catch {
      // Sin almacenamiento local
    }
  }, []);

  const loadArchive = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/archive-pluggy/sync", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          records: ArchivedBankRecord[];
          hasEnvCredentials: boolean;
        };
        setRecords(data.records ?? []);
        setHasEnvCredentials(Boolean(data.hasEnvCredentials));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  useEffect(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      const returnedItemId = qs.get("item_id") ?? qs.get("itemId");
      const oauthError = qs.get("error_description") ?? qs.get("error");
      if (oauthError && !returnedItemId) {
        setErrorMsg(`Pluggy devolvió un error de autorización: ${oauthError}`);
        window.history.replaceState({}, "", "/archivo");
        return;
      }
      if (!returnedItemId) return;

      let role = qs.get("memberRole") ?? "tony";
      let inst = qs.get("institutionCode") ?? "CAIXA";
      let freeSlotAfter = true;
      let storedId = "";
      let storedSecret = "";
      try {
        const pending = window.localStorage.getItem("domus_pending_pluggy_archive");
        if (pending) {
          const p = JSON.parse(pending) as {
            memberRole?: string;
            institutionCode?: string;
            releaseAfterArchive?: boolean;
          };
          if (!qs.get("memberRole") && p.memberRole) role = p.memberRole;
          if (!qs.get("institutionCode") && p.institutionCode) inst = p.institutionCode;
          if (typeof p.releaseAfterArchive === "boolean") freeSlotAfter = p.releaseAfterArchive;
        }
        storedId = window.localStorage.getItem("domus_archive_pluggy_id") ?? "";
        storedSecret = window.localStorage.getItem("domus_archive_pluggy_secret") ?? "";
        window.localStorage.setItem("domus_last_pluggy_archive_item_id", returnedItemId);
      } catch {
        // Ignora errores de localStorage
      }

      window.history.replaceState({}, "", "/archivo");
      setBusy(true);
      setStatusMsg(`Banco autorizado (Item ID: ${returnedItemId}). Descargando y archivando historial...`);

      void (async () => {
        const runArchive = async () => {
          const res = await fetch("/api/archive-pluggy/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itemId: returnedItemId,
              memberRole: role,
              institutionCode: inst,
              archiveClientId: storedId,
              archiveClientSecret: storedSecret,
              freeSlotAfterDownload: freeSlotAfter,
            }),
          });
          const data = (await res.json()) as {
            accountsSynced?: number;
            transactionsSynced?: number;
            freedPluggySlot?: boolean;
            error?: string;
          };
          if (!res.ok) {
            throw new Error(data.error ?? "No se pudo descargar el historial del banco.");
          }
          return data;
        };

        try {
          let data;
          try {
            data = await runArchive();
          } catch {
            await new Promise((r) => setTimeout(r, 2500));
            data = await runArchive();
          }
          setStatusMsg(
            `Archivados ${data.accountsSynced ?? 0} cuentas y ${data.transactionsSynced ?? 0} movimientos en Supabase (Item ID: ${returnedItemId}).${
              data.freedPluggySlot ? " Cupo liberado en Pluggy." : ""
            }`
          );
          await loadArchive();
          await refreshSnapshot();
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Error descargando historial.";
          setErrorMsg(`${msg} (Item ID: ${returnedItemId})`);
        } finally {
          setBusy(false);
        }
      })();
    } catch {
      // Ignora entornos sin location.search
    }
  }, [loadArchive, refreshSnapshot]);

  const allowedBanks = useMemo(
    () => ARCHIVE_BANKS.filter((b) => (memberRole === "loli" ? !b.tonyOnly : true)),
    [memberRole]
  );

  function handleRoleChange(next: MemberRole) {
    setMemberRole(next);
    if (next === "loli" && institutionCode === "BEMOL") {
      setInstitutionCode("CAIXA");
    }
  }

  function saveCredsLocally(idVal: string, secVal: string) {
    try {
      window.localStorage.setItem("domus_archive_pluggy_id", idVal);
      window.localStorage.setItem("domus_archive_pluggy_secret", secVal);
    } catch {
      // Sin almacenamiento local
    }
  }

  async function syncAndArchiveById(targetItemId: string) {
    const res = await fetch("/api/archive-pluggy/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: targetItemId,
        memberRole,
        institutionCode,
        archiveClientId,
        archiveClientSecret,
        freeSlotAfterDownload: freeSlot,
      }),
    });
    const data = (await res.json()) as {
      accountsSynced?: number;
      transactionsSynced?: number;
      freedPluggySlot?: boolean;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error ?? "No se pudo descargar el historial del banco.");
    }
    setStatusMsg(
      `Archivados ${data.accountsSynced ?? 0} cuentas y ${data.transactionsSynced ?? 0} movimientos en Supabase.${
        data.freedPluggySlot ? " Cupo liberado en Pluggy." : ""
      }`
    );
    setItemId("");
    await loadArchive();
    await refreshSnapshot();
  }

  async function handleOneClickArchive() {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    saveCredsLocally(archiveClientId, archiveClientSecret);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const isHttpsPublic =
        origin.startsWith("https://") && !origin.includes("localhost") && !origin.includes("127.0.0.1");
      const oauthRedirectUri = isHttpsPublic
        ? `${origin}/archivo?pluggy_oauth=1&memberRole=${encodeURIComponent(memberRole)}&institutionCode=${encodeURIComponent(institutionCode)}`
        : undefined;

      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "domus_pending_pluggy_archive",
          JSON.stringify({ memberRole, institutionCode, releaseAfterArchive: freeSlot })
        );
      }

      const res = await fetch("/api/archive-pluggy/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberRole,
          archiveClientId,
          archiveClientSecret,
          oauthRedirectUri,
        }),
      });
      const data = (await res.json()) as {
        accessToken?: string;
        connectUrl?: string;
        oauthRedirectUri?: string | null;
        error?: string;
      };
      if (!res.ok || !data.accessToken) {
        setErrorMsg(data.error ?? "No se pudo generar el acceso en Pluggy Archivo.");
        setBusy(false);
        return;
      }

      if (data.oauthRedirectUri && data.connectUrl && typeof window !== "undefined") {
        setStatusMsg("Redirigiendo a Pluggy Archivo Open Finance...");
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
            window.localStorage.setItem("domus_last_pluggy_archive_item_id", resolvedId);
          }
          setStatusMsg(`Banco autorizado (Item ID: ${resolvedId}). Descargando y archivando historial completo...`);
          try {
            try {
              await syncAndArchiveById(resolvedId);
            } catch {
              setStatusMsg(`Reintentando archivo para ${resolvedId}...`);
              await new Promise((r) => setTimeout(r, 2500));
              await syncAndArchiveById(resolvedId);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Error descargando historial.";
            setErrorMsg(`${msg} (Item ID: ${resolvedId})`);
          } finally {
            setBusy(false);
          }
        },
        onError: (err) => {
          setErrorMsg(err.message ?? "Error en Pluggy Connect.");
          setBusy(false);
        },
        onClose: () => {
          setBusy(false);
        },
      });
      await widget.init();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error de red al conectar con Pluggy Archivo.");
      setBusy(false);
    }
  }

  async function handleDownloadAndArchive(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    saveCredsLocally(archiveClientId, archiveClientSecret);
    try {
      await syncAndArchiveById(itemId.trim());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error de red descargando historial.");
    } finally {
      setBusy(false);
    }
  }

  const scopedRecords = useMemo(
    () => records.filter((r) => (scope === "hogar" ? true : r.memberRole === scope)),
    [records, scope]
  );

  const summaryStats = useMemo(() => {
    let closingCents = 0n;
    let totalTxs = 0;
    let totalAccounts = 0;
    for (const r of scopedRecords) {
      closingCents += BigInt(r.closingBalanceCents || "0");
      totalTxs += r.transactionsCount;
      totalAccounts += r.accountsCount;
    }
    return {
      closingParts: centsToParts(closingCents),
      totalTxs,
      totalAccounts,
    };
  }, [scopedRecords]);

  const historicalTxs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: {
      id: string;
      txDate: string;
      institutionName: string;
      institutionCode: string;
      memberRole: MemberRole;
      descriptionRaw: string;
      amountCents: bigint;
    }[] = [];

    for (const rec of scopedRecords) {
      if (filterBank !== "ALL" && rec.institutionCode !== filterBank) continue;
      for (const tx of rec.transactions) {
        if (q && !tx.descriptionRaw.toLowerCase().includes(q) && !rec.institutionName.toLowerCase().includes(q)) {
          continue;
        }
        list.push({
          id: `${rec.id}-${tx.pluggyTxId}`,
          txDate: tx.txDate,
          institutionName: rec.institutionName,
          institutionCode: rec.institutionCode,
          memberRole: rec.memberRole,
          descriptionRaw: tx.descriptionRaw,
          amountCents: BigInt(tx.amountCents),
        });
      }
    }

    list.sort((a, b) => b.txDate.localeCompare(a.txDate));
    return list;
  }, [filterBank, scopedRecords, searchQuery]);

  if (loading) {
    return <ArchiveSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* 1. PROTAGONISTA: SALDO HISTÓRICO AL CIERRE + MÉTRICAS SECUNDARIAS */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge tone="accent" dot>
            Pluggy Archivo · Solo descarga y almacenamiento
          </Badge>
          <span className="ds-label ds-text-tertiary">
            Caixa · Inter · Conta Bemol · Stone / TON
          </span>
        </div>

        <MetricValue
          label="Saldo histórico al cierre"
          parts={summaryStats.closingParts}
          size="display"
          delta={{
            label: `${summaryStats.totalTxs} movs archivados`,
            direction: "flat",
            tone: "neutral",
          }}
        />

        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricValue label="Bancos archivados" value={String(scopedRecords.length)} size="title" />
          <MetricValue label="Cuentas descargadas" value={String(summaryStats.totalAccounts)} size="title" />
          <MetricValue label="Movimientos guardados" value={String(summaryStats.totalTxs)} size="title" />
        </CardSection>
      </Card>

      {/* 2. CONECTOR DEDICADO (2ª CUENTA PLUGGY PARA BANCOS ANTIGUOS) */}
      <Card>
        <CardHeader
          title="Descargar banco antiguo (2ª cuenta Pluggy)"
          subtitle="Conecta un banco antiguo, guarda su historial en Supabase y libera el cupo automáticamente"
          action={
            hasEnvCredentials ? <Badge tone="positive">Credenciales en servidor</Badge> : undefined
          }
        />

        <form onSubmit={handleDownloadAndArchive} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client ID (2ª cuenta Pluggy)"
              placeholder={hasEnvCredentials ? "Configurado en servidor (opcional)" : "Pega el Client ID de Pluggy Archivo"}
              value={archiveClientId}
              onChange={(e) => setArchiveClientId(e.target.value)}
            />
            <Input
              label="Client Secret (2ª cuenta Pluggy)"
              type="password"
              placeholder={hasEnvCredentials ? "Configurado en servidor (opcional)" : "Pega el Client Secret de Pluggy Archivo"}
              value={archiveClientSecret}
              onChange={(e) => setArchiveClientSecret(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="ds-field">
              <label htmlFor="arch-role" className="ds-field-label">
                Titular
              </label>
              <div className="ds-input-wrap">
                <select
                  id="arch-role"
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
              <label htmlFor="arch-bank" className="ds-field-label">
                Banco antiguo
              </label>
              <div className="ds-input-wrap">
                <select
                  id="arch-bank"
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value as ArchiveBankCode)}
                  className="ds-input"
                >
                  {allowedBanks.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ds-field justify-end">
              <label className="flex items-center gap-2 ds-label ds-text-secondary cursor-pointer h-10">
                <input
                  type="checkbox"
                  checked={freeSlot}
                  onChange={(e) => setFreeSlot(e.target.checked)}
                  style={{ accentColor: "var(--ds-accent)" }}
                />
                <span>Liberar cupo en Pluggy al terminar</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleOneClickArchive()}>
              {busy ? "Esperando autorización..." : "Conectar y archivar banco en 1 clic"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowManual((v) => !v)}>
              {showManual ? "Ocultar Item ID manual" : "Ingresar Item ID manual"}
            </Button>
          </div>

          {showManual && (
            <CardSection className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-8">
                <Input
                  label="Item ID de Pluggy (manual)"
                  placeholder="Pega aquí el itemId del banco autorizado"
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <Button type="submit" variant="secondary" fullWidth loading={busy} disabled={!itemId.trim()}>
                  Descargar por ID
                </Button>
              </div>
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
        </form>
      </Card>

      {/* 3. BANCOS ARCHIVADOS */}
      <Card padding="none">
        <CardHeader
          title="Bancos archivados en bóveda"
          subtitle="Historial completo descargado y guardado permanentemente en Supabase"
        />

        {scopedRecords.length === 0 ? (
          <div className="px-6 pb-6 pt-2">
            <p className="ds-body ds-text-secondary">
              Aún no hay bancos antiguos descargados. Conecta el primero arriba.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Banco</TableCell>
                  <TableCell as="th">Titular</TableCell>
                  <TableCell as="th" numeric>
                    Movimientos
                  </TableCell>
                  <TableCell as="th" className="hidden sm:table-cell">
                    Estado Pluggy
                  </TableCell>
                  <TableCell as="th" numeric>
                    Saldo cierre
                  </TableCell>
                </TableRow>
                {scopedRecords.map((rec) => (
                  <TableRow key={rec.id}>
                    <TableCell subtitle={`Descargado ${rec.downloadedAt.slice(0, 10)}`}>
                      {rec.institutionName}
                    </TableCell>
                    <TableCell>
                      <Badge>{rec.memberRole === "tony" ? "Tony" : "Loli"}</Badge>
                    </TableCell>
                    <TableCell numeric>
                      <span className="ds-num">{rec.transactionsCount}</span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge tone={rec.freedPluggySlot ? "positive" : "neutral"}>
                        {rec.freedPluggySlot ? "Cupo liberado" : "Conectado"}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>
                      <span className="sensitive-num">
                        {centsToParts(BigInt(rec.closingBalanceCents || "0")).full}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* 4. VISOR DE MOVIMIENTOS HISTÓRICOS */}
      <Card padding="none">
        <CardHeader
          title="Movimientos históricos archivados"
          subtitle="Consulta directa del archivo descargado sin consumir tokens"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="ds-input-wrap" style={{ width: 160 }}>
                <select
                  value={filterBank}
                  onChange={(e) => setFilterBank(e.target.value)}
                  className="ds-input"
                  aria-label="Filtrar por banco antiguo"
                >
                  <option value="ALL">Todos los bancos</option>
                  {ARCHIVE_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar movimiento..."
                aria-label="Buscar movimiento histórico"
                containerClassName="w-48"
              />
            </div>
          }
        />

        {historicalTxs.length === 0 ? (
          <div className="px-6 pb-6 pt-2">
            <p className="ds-body ds-text-secondary">
              No hay movimientos históricos para mostrar con el filtro actual.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Fecha</TableCell>
                  <TableCell as="th">Descripción</TableCell>
                  <TableCell as="th">Banco</TableCell>
                  <TableCell as="th" numeric>
                    Importe
                  </TableCell>
                </TableRow>
                {historicalTxs.slice(0, 150).map((tx) => {
                  const isIn = tx.amountCents > 0n;
                  const parts = centsToParts(tx.amountCents, true);
                  return (
                    <TableRow key={tx.id}>
                      <TableCell muted>
                        <time className="ds-num whitespace-nowrap" dateTime={tx.txDate}>
                          {tx.txDate}
                        </time>
                      </TableCell>
                      <TableCell className="max-w-[320px]" subtitle={tx.memberRole === "tony" ? "Tony" : "Loli"}>
                        <span className="ds-truncate block" title={tx.descriptionRaw}>
                          {tx.descriptionRaw}
                        </span>
                      </TableCell>
                      <TableCell muted>{tx.institutionName}</TableCell>
                      <TableCell numeric>
                        <span
                          className="sensitive-num"
                          style={{ color: isIn ? "var(--ds-positive)" : "var(--ds-text-primary)" }}
                        >
                          {parts.full}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
