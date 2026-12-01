"""
Constructor del SPA interactivo de Domus basado estrictamente en:
- /tokens.css
- /src/components/primitives/primitives.css
- /brand/*.svg
- /DESIGN_SYSTEM.md (Minimalismo Suizo de Alta Precisión, modo oscuro/claro, cero AI slop)
"""

from __future__ import annotations

import pathlib
import re


def build_domus_spa_html(root_dir: pathlib.Path, core_js: str) -> str:
    tokens_css = (root_dir / "tokens.css").read_text(encoding="utf-8")
    tokens_css = re.sub(r"@theme\s+inline\s*\{[\s\S]*?\n\}", "", tokens_css)
    primitives_css = (root_dir / "src" / "components" / "primitives" / "primitives.css").read_text(encoding="utf-8")

    return f"""<!doctype html>
<html lang="es" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#0F0E0D" />
  <title>Domus — Finanzas Personales</title>
  <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <style>
{tokens_css}
{primitives_css}

/* Layout y utilidades estrictas sobre múltiplos de 4px */
* {{ box-sizing: border-box; }}
html, body {{
  margin: 0; padding: 0;
  background: var(--ds-bg);
  color: var(--ds-text-primary);
  font-family: var(--ds-font-sans);
  font-size: var(--ds-body-size);
  line-height: var(--ds-body-leading);
  letter-spacing: var(--ds-body-tracking);
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}}

.ds-truncate {{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
.sensitive-num {{ font-variant-numeric: tabular-nums; transition: filter var(--ds-duration-fast) var(--ds-ease-out); }}
[data-discreet="true"] .sensitive-num {{ filter: blur(6px); user-select: none; }}

@keyframes ds-skeleton-pulse {{ 0%, 100% {{ opacity: 0.9; }} 50% {{ opacity: 0.45; }} }}
.ds-skeleton {{
  display: block;
  border-radius: var(--ds-radius-inline);
  background: var(--ds-surface-2);
  animation: ds-skeleton-pulse 1.6s var(--ds-ease-out) infinite;
}}
@media (prefers-reduced-motion: reduce) {{ .ds-skeleton {{ animation: none; }} }}

.app-shell {{ display: flex; min-height: 100dvh; background: var(--ds-bg); color: var(--ds-text-primary); }}
.rail {{
  position: fixed; inset: 0 auto 0 0; width: 64px; z-index: 40;
  background: var(--ds-surface-1);
  border-right: 1px solid var(--ds-border);
  display: flex; flex-direction: column; align-items: center; justify-content: space-between;
  padding: 16px 0;
}}
.rail-top {{ display: flex; flex-direction: column; align-items: center; gap: 24px; }}
.rail-nav {{ display: flex; flex-direction: column; align-items: center; gap: 4px; }}
.rail-btn {{
  width: 40px; height: 40px; border: 0; border-radius: var(--ds-radius-control);
  background: transparent; color: var(--ds-text-tertiary);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  transition: background-color var(--ds-duration-fast) var(--ds-ease-out), color var(--ds-duration-fast) var(--ds-ease-out);
}}
.rail-btn:hover {{ color: var(--ds-text-primary); background: var(--ds-surface-2); }}
.rail-btn.active {{ color: var(--ds-text-primary); background: var(--ds-surface-2); }}
.rail-bottom {{ display: flex; flex-direction: column; align-items: center; gap: 4px; }}

.stage {{ flex: 1; min-width: 0; padding-left: 64px; padding-bottom: 32px; }}
.topbar {{
  position: sticky; top: 0; z-index: 30;
  background: var(--ds-bg);
  border-bottom: 1px solid var(--ds-border);
}}
.topbar-in {{
  max-width: 1120px; margin: 0 auto; padding: 12px 24px;
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
}}

.seg {{
  display: inline-flex; align-items: center; padding: 4px;
  border-radius: var(--ds-radius-control);
  background: var(--ds-surface-1);
  border: 1px solid var(--ds-border);
}}
.seg-surface {{ background: var(--ds-surface-2); }}
.seg button {{
  height: 28px; padding: 0 12px; border: 0;
  border-radius: var(--ds-radius-inline);
  background: transparent; color: var(--ds-text-secondary);
  font: inherit; font-size: var(--ds-label-size); font-weight: 500;
  cursor: pointer;
  transition: background-color var(--ds-duration-fast) var(--ds-ease-out), color var(--ds-duration-fast) var(--ds-ease-out);
}}
.seg button.active {{ background: var(--ds-surface-3); color: var(--ds-text-primary); }}

.main {{ max-width: 1120px; margin: 0 auto; padding: 24px 24px 0; display: flex; flex-direction: column; gap: 24px; }}
.row-between {{ display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }}
.row-gap {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
.stack-4 {{ display: flex; flex-direction: column; gap: 16px; }}
.grid-2 {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }}
.grid-3 {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }}
.grid-4 {{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }}
.grid-5-7 {{ display: grid; grid-template-columns: 5fr 7fr; gap: 24px; align-items: start; }}
.grid-8-4 {{ display: grid; grid-template-columns: 8fr 4fr; gap: 24px; align-items: start; }}
.pie-grid {{ display: grid; grid-template-columns: 224px minmax(0, 1fr); gap: 24px; align-items: center; }}
.bar-track {{ display: flex; height: 8px; width: 100%; border-radius: var(--ds-radius-inline); overflow: hidden; background: var(--ds-surface-2); }}
.sub-meta {{ font-size: 11px; line-height: 16px; color: var(--ds-text-tertiary); font-variant-numeric: tabular-nums; margin: 4px 0 0; }}
.table-wrap {{ width: 100%; overflow-x: auto; }}

.modal-backdrop {{
  position: fixed; inset: 0; z-index: 60;
  background: rgba(15, 14, 13, 0.72);
  display: flex; align-items: center; justify-content: center; padding: 16px;
}}
.modal-card {{ width: 100%; max-width: 520px; max-height: 90dvh; overflow-y: auto; box-shadow: var(--ds-overlay-shadow); }}
.flash-bar {{
  padding: 12px 16px; border-radius: var(--ds-radius-control);
  background: var(--ds-positive-subtle); color: var(--ds-positive);
  font-size: var(--ds-label-size); font-weight: 500;
}}

.mobile-only {{ display: none; }}
.mobile-dock {{ display: none; }}

@media (max-width: 900px) {{
  .grid-5-7, .grid-8-4, .pie-grid {{ grid-template-columns: 1fr; }}
  .grid-4 {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }}
}}
@media (max-width: 720px) {{
  .rail {{ display: none; }}
  .stage {{ padding-left: 0; padding-bottom: 80px; }}
  .topbar-in {{ padding: 12px 16px; }}
  .main {{ padding: 16px 16px 0; }}
  .grid-2, .grid-3 {{ grid-template-columns: 1fr; }}
  .mobile-only {{ display: inline-flex; }}
  .mobile-dock {{
    display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px;
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 50;
    padding: 8px;
    background: var(--ds-surface-1);
    border-top: 1px solid var(--ds-border);
  }}
  .dock-btn {{
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    padding: 4px 0; border: 0; background: transparent; color: var(--ds-text-tertiary);
    font: inherit; font-size: 11px; cursor: pointer;
  }}
  .dock-btn.active {{ color: var(--ds-accent); }}
}}
  </style>
</head>
<body class="ds-root">
  <div id="app-root"></div>

  <script>
  {core_js}

  const STATE = {{
    tab: "resumen", // resumen | credito | economico | presupuesto | patrimonio | ajustes
    scope: "hogar", // hogar | tony | loli
    theme: "dark",  // dark | light
    discreet: false,
    viewState: null, // null | "loading" | "empty"
    pieMode: "exp_desc",
    pieHoverIdx: null,
    hoverIdx: null,
    homeSearch: "",
    extInst: "ALL",
    extProduct: "ALL",
    extMonth: "ALL",
    extSearch: "",
    modal: null,
    editingPayroll: null,
    editingBudget: null,
    flashMsg: null,
    sqliteOverrides: {{
      payrollRules: null,
      customCategories: [],
      descMemory: [],
      txRenames: [],
      manualTxs: [],
      pixRules: [],
      scores: [],
      importedTxs: [],
    }},
  }};

  const MONTH_ES = {{
    "01":"Enero","02":"Febrero","03":"Marzo","04":"Abril","05":"Mayo","06":"Junio",
    "07":"Julio","08":"Agosto","09":"Septiembre","10":"Octubre","11":"Noviembre","12":"Diciembre"
  }};

  const PIE_TOKENS = [
    "var(--ds-accent)",
    "var(--ds-positive)",
    "var(--ds-warning)",
    "var(--ds-negative)",
    "var(--ds-text-secondary)",
    "var(--ds-text-tertiary)",
    "var(--ds-surface-3)",
    "var(--ds-border-strong)",
  ];

  (function syncInit() {{
    const p = window.location.pathname.replace(/^\\/+/, "");
    if (["credito", "economico", "presupuesto", "patrimonio", "ajustes"].includes(p)) {{
      STATE.tab = p;
    }}
    const qs = new URLSearchParams(window.location.search);
    const sc = qs.get("scope");
    if (sc === "tony" || sc === "loli" || sc === "hogar") STATE.scope = sc;
    const th = qs.get("theme");
    if (th === "light" || th === "dark") STATE.theme = th;
    else {{
      try {{
        const saved = localStorage.getItem("domus_theme");
        if (saved === "light" || saved === "dark") STATE.theme = saved;
      }} catch (e) {{}}
    }}
    const st = qs.get("state");
    if (st === "loading" || st === "empty") STATE.viewState = st;
    document.documentElement.dataset.theme = STATE.theme;
  }})();

  function esc(str) {{
    return String(str ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }}

  function renderMetric(label, parts, size = "title", opts = {{}}) {{
    const toneAttr = opts.tone && opts.tone !== "default" ? ` data-tone="${{opts.tone}}"` : "";
    const delta = opts.delta;
    let deltaHtml = "";
    if (delta) {{
      const dTone = delta.tone && delta.tone !== "neutral" ? ` data-tone="${{delta.tone}}"` : "";
      const arrow = delta.direction === "up"
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M17 7H8M17 7V16"/></svg>`
        : delta.direction === "down"
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7L17 17M17 17H8M17 17V8"/></svg>`
          : "";
      const ctx = delta.context ? `<span class="ds-delta-context">${{esc(delta.context)}}</span>` : "";
      deltaHtml = `<span class="ds-delta"${{dTone}}>${{arrow}}<span>${{esc(delta.label)}}</span>${{ctx}}</span>`;
    }}
    const valueInner = parts
      ? `${{parts.sign ? `<span>${{parts.sign}} </span>` : ""}}<span class="ds-metric-currency">${{parts.currency}}</span><span>${{parts.integerPart}}</span><span class="ds-metric-cents">${{parts.centsPart}}</span>`
      : esc(opts.value ?? "");
    return `
      <div class="ds-metric" data-size="${{size}}"${{toneAttr}}>
        ${{label ? `<span class="ds-metric-label">${{esc(label)}}</span>` : ""}}
        <div class="ds-metric-row">
          <span class="ds-metric-value sensitive-num">${{valueInner}}</span>
          ${{deltaHtml}}
        </div>
      </div>`;
  }}

  function buildMergedDataset() {{
    const ds = createCanonicalDomusDataset();

    if (Array.isArray(STATE.sqliteOverrides.payrollRules)) {{
      ds.payrollRules = STATE.sqliteOverrides.payrollRules.map(pr => ({{
        id: pr.id,
        memberRole: pr.member_role,
        institutionCode: pr.institution_code,
        label: pr.label,
        pattern: pr.pattern,
        incomeMode: pr.income_mode || "VARIABLE",
        expectedCents: BigInt(pr.expected_cents),
        isActive: Boolean(pr.is_active),
        effectiveFromCycle: ds.activeCycleId,
      }}));
      ds.transactions = ds.transactions.filter(t => !(t.cycleId === ds.activeCycleId && t.linkedPayrollId));
      for (const pr of STATE.sqliteOverrides.payrollRules) {{
        if (pr.is_active && Number(pr.credited_cents) > 0) {{
          ds.transactions.unshift({{
            id: `tx-pay-${{pr.id}}-${{ds.activeCycleId}}`,
            cycleId: ds.activeCycleId,
            txDate: "2026-12-05",
            memberRole: pr.member_role,
            institutionCode: pr.institution_code,
            productId: `acc-${{pr.member_role}}-${{pr.institution_code.toLowerCase()}}`,
            descriptionRaw: `${{pr.pattern}} CICLO`,
            descriptionClean: pr.label,
            categorySlug: "servicios",
            amountCents: BigInt(pr.credited_cents),
            isCreditCardTx: false,
            explicitFlowKind: "INCOME_BASE",
            linkedPayrollId: pr.id,
          }});
        }}
      }}
    }}

    for (const cc of (STATE.sqliteOverrides.customCategories || [])) {{
      if (cc.is_deleted) {{
        ds.categories = ds.categories.filter(c => c.slug !== cc.slug);
        continue;
      }}
      const idx = ds.categories.findIndex(c => c.slug === cc.slug);
      if (idx >= 0) {{
        ds.categories[idx].name = cc.name;
        ds.categories[idx].budgetLimitCents = BigInt(cc.limit_cents);
        ds.categories[idx].isFixed = Boolean(cc.is_fixed);
      }} else {{
        ds.categories.push({{
          id: "cat-" + cc.slug,
          slug: cc.slug,
          name: cc.name,
          isFixed: Boolean(cc.is_fixed),
          irpfDeductibleType: "NONE",
          budgetLimitCents: BigInt(cc.limit_cents),
          colorHex: "#24493A",
        }});
      }}
    }}

    for (const mtx of (STATE.sqliteOverrides.manualTxs || [])) {{
      if (!ds.transactions.some(t => t.id === mtx.id)) {{
        ds.transactions.unshift({{
          id: mtx.id,
          cycleId: mtx.cycle_id,
          txDate: mtx.tx_date,
          memberRole: mtx.member_role,
          institutionCode: mtx.institution_code,
          productId: `acc-${{mtx.member_role}}-${{mtx.institution_code.toLowerCase()}}`,
          descriptionRaw: mtx.description_clean.toUpperCase(),
          descriptionClean: mtx.description_clean,
          categorySlug: mtx.category_slug,
          amountCents: BigInt(mtx.amount_cents),
          isCreditCardTx: false,
          explicitFlowKind: mtx.flow_kind,
        }});
      }}
    }}

    for (const itx of (STATE.sqliteOverrides.importedTxs || [])) {{
      if (!ds.transactions.some(t => t.id === itx.id)) {{
        ds.transactions.push({{
          id: itx.id,
          cycleId: itx.cycle_id,
          txDate: itx.tx_date,
          memberRole: itx.member_role,
          institutionCode: itx.institution_code,
          productId: `acc-${{itx.member_role}}-${{itx.institution_code.toLowerCase()}}`,
          descriptionRaw: itx.description_raw,
          descriptionClean: itx.description_clean,
          categorySlug: itx.category_slug,
          amountCents: BigInt(itx.amount_cents),
          isCreditCardTx: false,
        }});
      }}
    }}

    for (const dm of (STATE.sqliteOverrides.descMemory || [])) {{
      const idx = ds.descriptionMemory.findIndex(m => m.matchKey === dm.match_key);
      const entry = {{
        id: "dm-" + dm.match_key.slice(0, 10),
        matchKey: dm.match_key,
        descriptionClean: dm.description_clean,
        categorySlug: dm.category_slug,
        isAutoLearned: false,
      }};
      if (idx >= 0) ds.descriptionMemory[idx] = entry;
      else ds.descriptionMemory.unshift(entry);
    }}

    const renameMap = new Map((STATE.sqliteOverrides.txRenames || []).map(x => [x.tx_id, x]));
    for (const tx of ds.transactions) {{
      const hit = renameMap.get(tx.id);
      if (hit) {{
        tx.descriptionClean = hit.description_clean;
        tx.categorySlug = hit.category_slug;
        tx.needsReview = false;
      }}
    }}

    return ds;
  }}

  function renderBankCreditBars(bars) {{
    if (!bars.length) return `<p class="ds-body ds-text-secondary">Sin instituciones vinculadas.</p>`;
    return `
      <div class="row-gap ds-label ds-text-secondary" style="gap:16px;padding-bottom:12px">
        <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-negative)"></span>Este mes</span>
        <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-warning)"></span>Próximos meses</span>
        <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-accent)"></span>Disponible</span>
        <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-surface-3)"></span>Sin crédito</span>
      </div>
      ${{bars.map((b, idx) => {{
        const owner = b.memberRole === "tony" ? "Tony" : "Loli";
        const borderStyle = idx === 0 ? "" : "margin-top:12px;padding-top:12px;border-top:1px solid var(--ds-border)";
        if (!b.hasCreditLine) {{
          return `
            <div style="${{borderStyle}}">
              <div class="row-between" style="margin-bottom:8px">
                <div class="row-gap"><span class="ds-body ds-text-secondary">${{esc(b.institutionShortName)}}</span><span class="ds-badge">${{owner}}</span></div>
                <span class="ds-badge">Sin crédito</span>
              </div>
              <div class="bar-track" style="background:var(--ds-surface-3)"></div>
            </div>`;
        }}
        return `
          <div style="${{borderStyle}}">
            <div class="row-between" style="margin-bottom:8px">
              <div class="row-gap" style="min-width:0">
                <span class="ds-label">${{esc(b.institutionShortName)}}</span>
                <span class="ds-badge">${{owner}}</span>
                <span class="ds-label ds-text-tertiary ds-truncate">${{esc(b.cardName)}}</span>
              </div>
              <span class="ds-label ds-num ds-text-secondary sensitive-num">Límite ${{b.totalLimit.parts.full}}</span>
            </div>
            <div class="bar-track">
              ${{b.thisMonthPct > 0 ? `<div style="width:${{b.thisMonthPct}}%;background:var(--ds-negative)"></div>` : ""}}
              ${{b.futureMonthsPct > 0 ? `<div style="width:${{b.futureMonthsPct}}%;background:var(--ds-warning)"></div>` : ""}}
              ${{b.availablePct > 0 ? `<div style="width:${{b.availablePct}}%;background:var(--ds-accent)"></div>` : ""}}
            </div>
            <div class="row-between sub-meta">
              <span class="sensitive-num">Mes ${{b.thisMonth.parts.full}} · Próx. ${{b.futureMonths.parts.full}} · Uso ${{b.utilizationLabel}}</span>
              <span class="sensitive-num">Disp. ${{b.available.parts.full}}</span>
            </div>
          </div>`;
      }}).join("")}}`;
  }}

  function renderHomeBankPie(slices) {{
    if (!slices || !slices.length) return `<p class="ds-body ds-text-secondary">Sin movimientos en este filtro.</p>`;
    const totalBps = Math.max(1, slices.reduce((a, s) => a + s.shareBps, 0));
    let ang = -Math.PI / 2;
    const cx = 104, cy = 104, r = 88;
    const paths = slices.map((s, idx) => {{
      const sweep = (s.shareBps / totalBps) * Math.PI * 2;
      const a0 = ang, a1 = ang + sweep; ang = a1;
      let d = "";
      if (sweep >= Math.PI * 1.999) {{
        d = `M ${{cx-r}} ${{cy}} A ${{r}} ${{r}} 0 1 1 ${{cx+r}} ${{cy}} A ${{r}} ${{r}} 0 1 1 ${{cx-r}} ${{cy}} Z`;
      }} else {{
        const x1 = (cx + r * Math.cos(a0)).toFixed(2), y1 = (cy + r * Math.sin(a0)).toFixed(2);
        const x2 = (cx + r * Math.cos(a1)).toFixed(2), y2 = (cy + r * Math.sin(a1)).toFixed(2);
        d = `M ${{cx}} ${{cy}} L ${{x1}} ${{y1}} A ${{r}} ${{r}} 0 ${{sweep > Math.PI ? 1 : 0}} 1 ${{x2}} ${{y2}} Z`;
      }}
      const fill = PIE_TOKENS[idx % PIE_TOKENS.length];
      const op = STATE.pieHoverIdx === null || STATE.pieHoverIdx === idx ? "1" : "0.48";
      return `<path d="${{d}}" fill="${{fill}}" stroke="var(--ds-surface-1)" stroke-width="2" opacity="${{op}}" data-pie-idx="${{idx}}" style="cursor:pointer"/>`;
    }}).join("");

    const legend = slices.map((s, idx) => {{
      const fill = PIE_TOKENS[idx % PIE_TOKENS.length];
      const bg = STATE.pieHoverIdx === idx ? "var(--ds-surface-2)" : "transparent";
      const br = idx === 0 ? "none" : "1px solid var(--ds-border)";
      return `
        <div class="row-between" data-pie-idx="${{idx}}" style="padding:8px;border-top:${{br}};background:${{bg}};border-radius:4px;cursor:pointer">
          <div class="row-gap" style="min-width:0;flex:1">
            <span style="width:8px;height:8px;border-radius:4px;background:${{fill}};flex-shrink:0"></span>
            <span class="ds-body ds-truncate">${{esc(s.label)}}</span>
          </div>
          <div class="row-gap ds-label ds-num" style="gap:16px;flex-shrink:0">
            <span class="sensitive-num">${{s.amount.parts.full}}</span>
            <span class="ds-text-secondary" style="width:44px;text-align:right">${{s.sharePctLabel}}</span>
          </div>
        </div>`;
    }}).join("");

    return `<div class="pie-grid"><svg width="208" height="208" viewBox="0 0 208 208" style="margin:0 auto">${{paths}}</svg><div>${{legend}}</div></div>`;
  }}

  function renderStackedBarChart(items, getTony, getLoli, colorA, colorB, getDrop) {{
    const W = 820, H = 240, pL = 56, pR = 16, pT = 24, pB = 32;
    const iW = W - pL - pR, iH = H - pT - pB;
    const maxV = Math.max(500, ...items.map(it => (STATE.scope==="loli"?0:getTony(it)) + (STATE.scope==="tony"?0:getLoli(it)))) * 1.16;
    const slot = iW / Math.max(1, items.length);
    return `<svg viewBox="0 0 ${{W}} ${{H}}" style="width:100%;height:auto">
      ${{[0, 0.5, 1].map(t => {{
        const y = pT + iH * (1 - t);
        return `<line x1="${{pL}}" x2="${{W-pR}}" y1="${{y}}" y2="${{y}}" stroke="var(--ds-border)" stroke-dasharray="3 4"/>
                <text x="${{pL-8}}" y="${{y+4}}" text-anchor="end" font-size="11" fill="var(--ds-text-tertiary)" class="ds-num sensitive-num">R$ ${{Math.round(maxV*t)}}</text>`;
      }}).join("")}}
      ${{items.map((it, idx) => {{
        const bw = Math.min(32, slot * 0.56);
        const x = pL + idx * slot + (slot - bw) / 2;
        const tv = STATE.scope === "loli" ? 0 : getTony(it);
        const lv = STATE.scope === "tony" ? 0 : getLoli(it);
        const ht = (tv / maxV) * iH, hl = (lv / maxV) * iH;
        const yt = pT + iH - ht, yl = yt - hl;
        const drop = getDrop ? getDrop(it) : 0;
        return `<g>
          ${{ht > 0 ? `<rect x="${{x}}" y="${{yt}}" width="${{bw}}" height="${{ht}}" rx="4" fill="${{colorA}}"/>` : ""}}
          ${{hl > 0 ? `<rect x="${{x}}" y="${{yl}}" width="${{bw}}" height="${{hl}}" rx="4" fill="${{colorB}}"/>` : ""}}
          ${{drop > 0 && STATE.scope === "hogar" ? `<text x="${{x+bw/2}}" y="${{Math.min(yt,yl)-6}}" text-anchor="middle" font-size="11" fill="var(--ds-positive)" class="ds-num sensitive-num">−${{Math.round(drop)}}</text>` : ""}}
          <text x="${{x+bw/2}}" y="${{H-8}}" text-anchor="middle" font-size="11" fill="var(--ds-text-tertiary)">${{esc(it.label)}}</text>
        </g>`;
      }}).join("")}}
    </svg>`;
  }}

  function renderSkeleton() {{
    return `
      <section class="ds-card">
        <span class="ds-skeleton" style="width:140px;height:16px;margin-bottom:8px"></span>
        <span class="ds-skeleton" style="width:260px;height:44px"></span>
        <div class="ds-card-section grid-4">
          ${{[0,1,2,3].map(() => `<div><span class="ds-skeleton" style="width:96px;height:16px;margin-bottom:8px"></span><span class="ds-skeleton" style="width:128px;height:24px"></span></div>`).join("")}}
        </div>
      </section>
      <div class="grid-5-7">
        <section class="ds-card"><span class="ds-skeleton" style="width:140px;height:20px;margin-bottom:16px"></span>${{[0,1,2,3].map(() => `<div class="ds-card-section row-between"><span class="ds-skeleton" style="width:160px;height:16px"></span><span class="ds-skeleton" style="width:88px;height:16px"></span></div>`).join("")}}</section>
        <section class="ds-card"><span class="ds-skeleton" style="width:200px;height:20px;margin-bottom:16px"></span>${{[0,1,2,3].map(() => `<div class="ds-card-section"><div class="row-between" style="margin-bottom:8px"><span class="ds-skeleton" style="width:140px;height:16px"></span><span class="ds-skeleton" style="width:96px;height:16px"></span></div><span class="ds-skeleton" style="width:100%;height:8px"></span></div>`).join("")}}</section>
      </div>`;
  }}

  function renderEmptyCard() {{
    return `
      <section class="ds-card">
        <div class="stack-4" style="padding:24px 0;max-width:440px">
          <div><span class="ds-badge"><span class="ds-badge-dot"></span><span>Sin cuentas conectadas</span></span></div>
          <h1 class="ds-title" style="margin:0">Aún no hay movimientos registrados</h1>
          <p class="ds-body ds-text-secondary" style="margin:0">Registra tu primer movimiento o vincula una cuenta en Bóveda para ver tu patrimonio, saldos activos y estado de tarjetas en un solo lugar.</p>
          <div class="row-gap" style="padding-top:8px">
            <button class="ds-button" data-variant="primary" id="btn-open-manual-tx">Registrar movimiento</button>
            <button class="ds-button" data-variant="secondary" data-nav="ajustes">Ir a Bóveda</button>
          </div>
        </div>
      </section>`;
  }}

  function renderTab(snap) {{
    if (STATE.viewState === "loading") return renderSkeleton();
    if (STATE.viewState === "empty") return renderEmptyCard();

    const co = snap.coupleOverview;
    const actTotal = STATE.scope === "hogar" ? co.totalMoney.combined : STATE.scope === "tony" ? co.totalMoney.tony : co.totalMoney.loli;
    const actCheck = STATE.scope === "hogar" ? co.activeChecking.combined : STATE.scope === "tony" ? co.activeChecking.tony : co.activeChecking.loli;
    const actSav = STATE.scope === "hogar" ? co.savings.combined : STATE.scope === "tony" ? co.savings.tony : co.savings.loli;
    const actCred = STATE.scope === "hogar" ? co.creditSummary.combined : STATE.scope === "tony" ? co.creditSummary.tony : co.creditSummary.loli;

    // 1. RESUMEN PRINCIPAL
    if (STATE.tab === "resumen") {{
      const accs = [
        ...(STATE.scope !== "loli" ? co.accountsTony.map(a => ({{ ...a, owner: "Tony" }})) : []),
        ...(STATE.scope !== "tony" ? co.accountsLoli.map(a => ({{ ...a, owner: "Loli" }})) : []),
      ];
      const q = STATE.homeSearch.trim().toLowerCase();
      const recent = snap.credit.ledger
        .filter(tx => STATE.scope === "hogar" ? true : tx.memberRole === STATE.scope)
        .filter(tx => !q || tx.descriptionClean.toLowerCase().includes(q) || tx.institutionShortName.toLowerCase().includes(q))
        .slice(0, 6);

      return `
        <section class="ds-card">
          <div class="row-between" style="margin-bottom:16px">
            <div class="row-gap">
              <span class="ds-badge" data-tone="accent"><span class="ds-badge-dot"></span><span>Ciclo ${{snap.cycle.dayIndex}}/${{snap.cycle.totalDays}}</span></span>
              <span class="ds-label ds-text-tertiary ds-num">Próximo cobro ${{snap.cycle.nextPayDate}}</span>
            </div>
            <div class="row-gap">
              <button class="ds-button" data-variant="secondary" data-size="sm" id="btn-open-payrolls">Ingresos (${{snap.pulse.payrollStatusLabel}})</button>
              <button class="ds-button" data-variant="primary" data-size="sm" id="btn-open-manual-tx">Registrar movimiento</button>
            </div>
          </div>

          ${{renderMetric(STATE.scope === "hogar" ? "Patrimonio total" : STATE.scope === "tony" ? "Patrimonio de Tony" : "Patrimonio de Loli", actTotal.parts, "display", {{
            delta: {{ label: snap.pulse.investedNet.parts.full, direction: "up", tone: "positive", context: `ahorrados (${{snap.pulse.savingsRateLabel}})` }}
          }})}}

          <div class="ds-card-section grid-4">
            <div style="min-width:0">
              ${{renderMetric("Cuentas activas", actCheck.parts, "title")}}
              ${{STATE.scope === "hogar" ? `<p class="sub-meta ds-truncate">Tony ${{co.activeChecking.tony.parts.full}} · Loli ${{co.activeChecking.loli.parts.full}}</p>` : ""}}
            </div>
            <div style="min-width:0">
              ${{renderMetric("Ahorros", actSav.parts, "title")}}
              ${{STATE.scope === "hogar" ? `<p class="sub-meta ds-truncate">Tony ${{co.savings.tony.parts.full}} · Loli ${{co.savings.loli.parts.full}}</p>` : ""}}
            </div>
            <div style="min-width:0">
              ${{renderMetric("Factura este mes", actCred.thisMonth.parts, "title")}}
              <p class="sub-meta ds-truncate">Uso ${{actCred.utilizationLabel}} de ${{actCred.limit.parts.full}}</p>
            </div>
            <div style="min-width:0">
              ${{renderMetric("Próximos meses", actCred.futureMonths.parts, "title")}}
              <p class="sub-meta ds-truncate">Disponible ${{actCred.available.parts.full}}</p>
            </div>
          </div>
        </section>

        <div class="grid-5-7">
          <section class="ds-card" data-padding="none">
            <header class="ds-card-header">
              <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Cuentas activas</h2><p class="ds-body ds-text-secondary" style="margin:0">${{accs.length}} cuentas con saldo disponible</p></div>
            </header>
            <div class="table-wrap"><table class="ds-table"><tbody>
              <tr class="ds-tr" data-header="true"><th class="ds-td">Cuenta</th><th class="ds-td" data-numeric="true">Saldo</th></tr>
              ${{accs.map(a => `
                <tr class="ds-tr">
                  <td class="ds-td">${{esc(a.shortName)}}<span class="ds-td-sub">${{a.owner}} · ${{esc(a.accountName)}}</span></td>
                  <td class="ds-td sensitive-num" data-numeric="true">${{a.balance.parts.full}}</td>
                </tr>`).join("")}}
            </tbody></table></div>
          </section>

          <section class="ds-card">
            <header class="ds-card-header">
              <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Estado de crédito por banco</h2><p class="ds-body ds-text-secondary" style="margin:0">Factura actual, cuotas futuras y límite disponible</p></div>
              <button class="ds-button" data-variant="ghost" data-size="sm" data-nav="economico">Proyección 12M</button>
            </header>
            ${{renderBankCreditBars(co.bankStackedBars)}}
          </section>
        </div>

        <section class="ds-card" data-padding="none">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Movimientos recientes</h2><p class="ds-body ds-text-secondary" style="margin:0">Últimas operaciones sincronizadas</p></div>
            <div class="row-gap">
              <div class="ds-input-wrap" style="width:200px"><input id="home-search" class="ds-input" placeholder="Buscar comercio..." value="${{esc(STATE.homeSearch)}}"></div>
              <button class="ds-button" data-variant="secondary" data-size="sm" data-nav="credito">Ver todo</button>
            </div>
          </header>
          ${{recent.length === 0 ? `<div style="padding:8px 24px 24px" class="row-between"><p class="ds-body ds-text-secondary" style="margin:0">Sin movimientos que coincidan con «${{esc(STATE.homeSearch)}}».</p><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-clear-home-q">Limpiar filtro</button></div>` : `
          <div class="table-wrap"><table class="ds-table"><tbody>
            <tr class="ds-tr" data-header="true"><th class="ds-td">Comercio</th><th class="ds-td">Producto</th><th class="ds-td" data-numeric="true">Fecha</th><th class="ds-td" data-numeric="true">Importe</th></tr>
            ${{recent.map(tx => {{
              const isIn = Number(tx.amount.cents) > 0;
              const signed = isIn ? "+ " + tx.amount.parts.full.replace(/^\\+\\s*/,"") : "− " + tx.amount.parts.full.replace(/^[−-]\\s*/,"");
              return `<tr class="ds-tr" data-interactive="true">
                <td class="ds-td" style="max-width:300px"><span class="ds-truncate" style="display:block">${{esc(tx.descriptionClean)}}</span><span class="ds-td-sub">${{tx.memberRole==="tony"?"Tony":"Loli"}} · ${{esc(tx.categoryName)}}</span></td>
                <td class="ds-td" data-muted="true">${{esc(tx.institutionShortName)}} · ${{tx.productKind==="CREDIT_CARD"?"Tarjeta":"Cuenta"}}</td>
                <td class="ds-td" data-numeric="true" data-muted="true">${{tx.txDate.slice(5).replace("-","/")}}</td>
                <td class="ds-td sensitive-num" data-numeric="true" style="color:${{isIn?"var(--ds-positive)":"var(--ds-text-primary)"}}">${{signed}}</td>
              </tr>`;
            }}).join("")}}
          </tbody></table></div>`}}
        </section>`;
    }}

    // 2. MOVIMIENTOS OPEN FINANCE
    if (STATE.tab === "credito") {{
      const q = STATE.extSearch.trim().toLowerCase();
      const rows = snap.credit.ledger.filter(tx => {{
        if (STATE.scope !== "hogar" && tx.memberRole !== STATE.scope) return false;
        if (STATE.extInst !== "ALL" && tx.institutionCode !== STATE.extInst) return false;
        if (STATE.extProduct === "ONLY_ACCOUNTS" && tx.productKind !== "ACCOUNT") return false;
        if (STATE.extProduct === "ONLY_CARDS" && tx.productKind !== "CREDIT_CARD") return false;
        if (!["ALL","ONLY_ACCOUNTS","ONLY_CARDS"].includes(STATE.extProduct) && tx.productId !== STATE.extProduct) return false;
        if (STATE.extMonth !== "ALL" && tx.monthKey !== STATE.extMonth) return false;
        if (q && !tx.descriptionClean.toLowerCase().includes(q) && !tx.categoryName.toLowerCase().includes(q) && !tx.institutionShortName.toLowerCase().includes(q)) return false;
        return true;
      }});
      let inC = 0n, outC = 0n;
      for (const tx of rows) {{ const c = BigInt(tx.amount.cents); if (c > 0n) inC += c; else outC += -c; }}
      const netC = inC - outC;
      const prodByInst = new Map();
      for (const p of snap.credit.openFinanceProducts) {{
        if (STATE.extInst !== "ALL" && p.institutionCode !== STATE.extInst) continue;
        const arr = prodByInst.get(p.institutionShortName) || [];
        arr.push(p); prodByInst.set(p.institutionShortName, arr);
      }}

      return `
        <section class="ds-card">
          <div class="row-between">
            ${{renderMetric("Flujo neto filtrado", centsToParts(netC, true), "display", {{
              tone: netC > 0n ? "positive" : netC < 0n ? "negative" : "default",
              delta: {{ label: `${{rows.length}} movs`, direction: "flat", tone: "neutral" }}
            }})}}
            <div class="row-gap" style="gap:24px">
              ${{renderMetric("Entradas", centsToParts(inC, true), "title", {{ tone: "positive" }})}}
              ${{renderMetric("Salidas", centsToParts(-outC), "title")}}
            </div>
          </div>

          <div class="ds-card-section grid-4">
            <div class="ds-field"><label class="ds-field-label">Institución</label><div class="ds-input-wrap"><select id="f-inst" class="ds-input">
              <option value="ALL">Todas las instituciones</option>
              ${{snap.credit.availableBanks.map(b => `<option value="${{b.code}}" ${{STATE.extInst===b.code?"selected":""}}>${{esc(b.shortName)}}</option>`).join("")}}
            </select></div></div>

            <div class="ds-field"><label class="ds-field-label">Cuenta o tarjeta</label><div class="ds-input-wrap"><select id="f-prod" class="ds-input">
              <option value="ALL">Todas las cuentas y tarjetas</option>
              <option value="ONLY_ACCOUNTS" ${{STATE.extProduct==="ONLY_ACCOUNTS"?"selected":""}}>Solo cuentas (PIX / Débito)</option>
              <option value="ONLY_CARDS" ${{STATE.extProduct==="ONLY_CARDS"?"selected":""}}>Solo tarjetas de crédito</option>
              ${{Array.from(prodByInst.entries()).map(([iname, prods]) => `<optgroup label="${{esc(iname)}}">${{prods.map(p => `<option value="${{p.productId}}" ${{STATE.extProduct===p.productId?"selected":""}}>${{esc(p.label)}}</option>`).join("")}}</optgroup>`).join("")}}
            </select></div></div>

            <div class="ds-field"><label class="ds-field-label">Mes / período</label><div class="ds-input-wrap"><select id="f-month" class="ds-input">
              <option value="ALL">Todos los períodos</option>
              ${{snap.credit.availableMonths.map(m => `<option value="${{m}}" ${{STATE.extMonth===m?"selected":""}}>${{MONTH_ES[m.slice(5)] || m.slice(5)}} ${{m.slice(0,4)}}</option>`).join("")}}
            </select></div></div>

            <div class="ds-field"><label class="ds-field-label">Establecimiento</label><div class="ds-input-wrap"><input id="f-search" class="ds-input" placeholder="Ej. Assaí, LATAM..." value="${{esc(STATE.extSearch)}}"></div></div>
          </div>
        </section>

        <section class="ds-card" data-padding="none">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Historial de movimientos</h2><p class="ds-body ds-text-secondary" style="margin:0">Haz clic en una descripción para renombrarla y guardarla en memoria</p></div>
            ${{(STATE.extInst!=="ALL"||STATE.extProduct!=="ALL"||STATE.extMonth!=="ALL"||STATE.extSearch) ? `<button class="ds-button" data-variant="ghost" data-size="sm" id="btn-clear-ext">Limpiar filtros</button>` : ""}}
          </header>
          ${{rows.length === 0 ? `<div style="padding:8px 24px 24px"><p class="ds-body ds-text-secondary" style="margin:0">No hay movimientos para los filtros seleccionados.</p></div>` : `
          <div class="table-wrap"><table class="ds-table"><tbody>
            <tr class="ds-tr" data-header="true"><th class="ds-td">Fecha</th><th class="ds-td">Comercio / descripción</th><th class="ds-td">Producto</th><th class="ds-td">Categoría</th><th class="ds-td" data-numeric="true">Importe</th></tr>
            ${{rows.map(tx => {{
              const isIn = Number(tx.amount.cents) > 0;
              const signed = isIn ? "+ " + tx.amount.parts.full.replace(/^\\+\\s*/,"") : "− " + tx.amount.parts.full.replace(/^[−-]\\s*/,"");
              return `<tr class="ds-tr" data-interactive="true">
                <td class="ds-td ds-num" data-muted="true">${{tx.txDate}}</td>
                <td class="ds-td" style="max-width:300px">
                  <div class="row-gap"><button type="button" data-edit-desc="${{tx.id}}" class="ds-truncate" style="background:none;border:0;padding:0;color:var(--ds-text-primary);font:inherit;font-weight:500;cursor:pointer;text-align:left">${{esc(tx.descriptionClean)}}</button>${{tx.installmentBadge ? `<span class="ds-badge" data-tone="warning">Cuota ${{tx.installmentBadge}}</span>` : ""}}</div>
                  <span class="ds-td-sub">${{tx.memberRole==="tony"?"Tony":"Loli"}} · ${{esc(tx.institutionShortName)}}</span>
                </td>
                <td class="ds-td" data-muted="true">${{esc(tx.productLabel)}}</td>
                <td class="ds-td" data-muted="true">${{esc(tx.categoryName)}}</td>
                <td class="ds-td sensitive-num" data-numeric="true" style="color:${{isIn?"var(--ds-positive)":"var(--ds-text-primary)"}}">${{signed}}</td>
              </tr>`;
            }}).join("")}}
          </tbody></table></div>`}}
        </section>`;
    }}

    // 3. FACTURAS 12M
    if (STATE.tab === "economico") {{
      return `
        <section class="ds-card">
          <div class="row-between" style="margin-bottom:16px">
            <span class="ds-badge" data-tone="warning"><span class="ds-badge-dot"></span><span>Facturas y cuotas a 12 meses</span></span>
            <span class="ds-label ds-text-tertiary ds-num">Uso global ${{actCred.utilizationLabel}}</span>
          </div>
          ${{renderMetric("Factura a pagar este mes", actCred.thisMonth.parts, "display", {{
            delta: {{ label: snap.budgets.installments.reliefLabel, direction: "flat", tone: "positive" }}
          }})}}
          <div class="ds-card-section grid-3">
            ${{renderMetric("Comprometido próximos meses", actCred.futureMonths.parts, "title")}}
            ${{renderMetric("Límite aprobado", actCred.limit.parts, "title")}}
            ${{renderMetric("Crédito disponible", actCred.available.parts, "title")}}
          </div>
        </section>

        <section class="ds-card">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Proyección mensual de cuotas</h2><p class="ds-body ds-text-secondary" style="margin:0">Extinción progresiva de compras parceladas por titular</p></div>
          </header>
          <div class="row-gap ds-label ds-text-secondary" style="gap:16px;margin-bottom:12px">
            <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-accent)"></span>Cuotas Tony</span>
            <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-warning)"></span>Cuotas Loli</span>
          </div>
          ${{renderStackedBarChart(co.futureBills12m, s => s.tonyReais, s => s.loliReais, "var(--ds-accent)", "var(--ds-warning)", s => s.freedDeltaReais)}}
        </section>

        <section class="ds-card" data-padding="none">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Compras en cuotas activas</h2><p class="ds-body ds-text-secondary" style="margin:0">Detalle de parcelamentos vigentes y saldo restante</p></div>
          </header>
          <div class="table-wrap"><table class="ds-table"><tbody>
            <tr class="ds-tr" data-header="true"><th class="ds-td">Compra</th><th class="ds-td">Progreso</th><th class="ds-td" data-numeric="true">Cuota mensual</th><th class="ds-td" data-numeric="true">Saldo restante</th></tr>
            ${{co.activeInstallmentPlans.map(p => `<tr class="ds-tr">
              <td class="ds-td">${{esc(p.description)}}<span class="ds-td-sub">${{p.memberRole==="tony"?"Tony":"Loli"}} · ${{esc(p.institutionShortName)}}</span></td>
              <td class="ds-td ds-num" data-muted="true">${{p.progressLabel}} · restan ${{p.remainingMonths}} m</td>
              <td class="ds-td sensitive-num" data-numeric="true">${{p.monthlyAmount.parts.full}}</td>
              <td class="ds-td sensitive-num" data-numeric="true" data-muted="true">${{p.remainingTotal.parts.full}}</td>
            </tr>`).join("")}}
          </tbody></table></div>
        </section>`;
    }}

    // 4. GASTOS Y PRESUPUESTOS
    if (STATE.tab === "presupuesto") {{
      const remC = BigInt(snap.budgets.totalBudgeted.cents) - BigInt(snap.budgets.totalSpent.cents);
      const activeSlices = STATE.pieMode === "exp_desc" ? snap.budgets.expensePieByDescription : STATE.pieMode === "exp_cat" ? snap.budgets.expensePieByCategory : snap.budgets.incomePieByDescription;
      return `
        <section class="ds-card">
          <div class="row-between" style="margin-bottom:16px">
            <span class="ds-badge" data-tone="${{snap.budgets.globalUsedBps>10000?"negative":"accent"}}"><span class="ds-badge-dot"></span><span>Ejecución ${{snap.budgets.globalUsedLabel}}</span></span>
            <button class="ds-button" data-variant="primary" data-size="sm" id="btn-open-budgets">Gestionar presupuestos</button>
          </div>
          ${{renderMetric("Total gastado en el ciclo", snap.budgets.totalSpent.parts, "display", {{
            delta: {{ label: centsToParts(remC, true).full, direction: remC >= 0n ? "up" : "down", tone: remC >= 0n ? "positive" : "negative", context: "margen presupuestado" }}
          }})}}
          <div class="ds-card-section grid-3">
            ${{renderMetric("Presupuesto asignado", snap.budgets.totalBudgeted.parts, "title")}}
            ${{renderMetric("Categorías activas", null, "title", {{ value: String(snap.budgets.rows.length) }})}}
            ${{renderMetric("Ejecución global", null, "title", {{ value: snap.budgets.globalUsedLabel }})}}
          </div>
        </section>

        <section class="ds-card">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">${{STATE.pieMode==="exp_desc"?"Mayores gastos por concepto":STATE.pieMode==="exp_cat"?"Distribución por categoría":"Fuentes de ingreso"}}</h2><p class="ds-body ds-text-secondary" style="margin:0">Desglose proporcional estilo HomeBank</p></div>
            <div class="seg seg-surface">
              <button data-pie-mode="exp_desc" class="${{STATE.pieMode==="exp_desc"?"active":""}}">Conceptos</button>
              <button data-pie-mode="exp_cat" class="${{STATE.pieMode==="exp_cat"?"active":""}}">Categorías</button>
              <button data-pie-mode="inc_desc" class="${{STATE.pieMode==="inc_desc"?"active":""}}">Ingresos</button>
            </div>
          </header>
          ${{renderHomeBankPie(activeSlices)}}
        </section>

        <section class="ds-card">
          <header class="ds-card-header">
            <div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Presupuestos por categoría</h2><p class="ds-body ds-text-secondary" style="margin:0">Progreso conjunto y proporción pagada por Tony y Loli</p></div>
          </header>
          ${{snap.budgets.rows.map((r, idx) => {{
            const pct = Math.min(100, Math.round(r.usedBps / 100));
            const col = r.status === "EXCEDIDO" ? "var(--ds-negative)" : r.status === "ATENCION" ? "var(--ds-warning)" : "var(--ds-accent)";
            const tone = r.status === "EXCEDIDO" ? "negative" : r.status === "ATENCION" ? "warning" : "positive";
            return `<div style="${{idx===0?"":"margin-top:16px;padding-top:16px;border-top:1px solid var(--ds-border)"}}">
              <div class="row-between" style="margin-bottom:8px">
                <div class="row-gap"><span class="ds-label">${{esc(r.name)}}</span><span class="ds-badge" data-tone="${{tone}}">${{r.usedPctLabel}}</span></div>
                <span class="ds-label ds-num sensitive-num">${{r.spent.parts.full}} <span class="ds-text-tertiary">/ ${{r.limit.parts.full}}</span></span>
              </div>
              <div class="bar-track"><div style="width:${{pct}}%;background:${{col}}"></div></div>
              <div class="row-between sub-meta"><span>Tony ${{r.tonySpent.parts.full}} (${{r.tonySharePct}}%)</span><span>Loli ${{r.loliSpent.parts.full}} (${{r.loliSharePct}}%)</span></div>
            </div>`;
          }}).join("")}}
        </section>`;
    }}

    // 5. AHORROS Y EVOLUCIÓN
    if (STATE.tab === "patrimonio") {{
      const pos = snap.wealth.positions.filter(p => STATE.scope === "hogar" ? true : p.memberRole === STATE.scope);
      return `
        <section class="ds-card">
          <div class="row-between" style="margin-bottom:16px">
            <span class="ds-badge" data-tone="accent"><span class="ds-badge-dot"></span><span>CDI ${{snap.macro.cdiAnnualLabel}} · IPCA ${{snap.macro.ipca12mLabel}}</span></span>
            <span class="ds-label ds-text-tertiary ds-num">Cartera ${{snap.macro.weightedPortfolioCdiEqLabel}}</span>
          </div>
          ${{renderMetric("Ahorros e inversiones", actSav.parts, "display", {{
            delta: {{ label: snap.macro.realPortfolioReturnLabel, direction: "up", tone: "positive", context: "retorno real ex-IPCA" }}
          }})}}
          <div class="ds-card-section grid-4">
            ${{renderMetric("Ahorro Tony", co.savings.tony.parts, "title")}}
            ${{renderMetric("Ahorro Loli", co.savings.loli.parts, "title")}}
            ${{renderMetric("Cuentas activas", co.activeChecking.combined.parts, "title")}}
            ${{renderMetric("Patrimonio total", co.totalMoney.combined.parts, "title")}}
          </div>
        </section>

        <div class="grid-8-4">
          <section class="ds-card">
            <header class="ds-card-header"><div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Evolución mensual del ahorro</h2><p class="ds-body ds-text-secondary" style="margin:0">Aportes mensuales de Tony y Loli (Feb–Dic 2026)</p></div></header>
            <div class="row-gap ds-label ds-text-secondary" style="gap:16px;margin-bottom:12px">
              <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-accent)"></span>Aporte Tony</span>
              <span class="row-gap"><span style="width:8px;height:8px;border-radius:4px;background:var(--ds-positive)"></span>Aporte Loli</span>
            </div>
            ${{renderStackedBarChart(co.monthlySavingsEvolution, s => s.tonySavedReais, s => s.loliSavedReais, "var(--ds-accent)", "var(--ds-positive)", null)}}
          </section>

          <section class="ds-card">
            <header class="ds-card-header"><div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Metas compartidas</h2><p class="ds-body ds-text-secondary" style="margin:0">Progreso hacia objetivos</p></div></header>
            ${{snap.wealth.goals.map((g, idx) => {{
              const pct = Math.min(100, Math.round(g.progressBps / 100));
              return `<div style="${{idx===0?"":"margin-top:12px;padding-top:12px;border-top:1px solid var(--ds-border)"}}">
                <div class="row-between" style="margin-bottom:8px"><span class="ds-label">${{esc(g.name)}}</span><span class="ds-label ds-num ds-text-secondary">${{g.progressLabel}}</span></div>
                <div class="bar-track"><div style="width:${{pct}}%;background:${{g.isEmergencyFund?"var(--ds-positive)":"var(--ds-accent)"}}"></div></div>
              </div>`;
            }}).join("")}}
          </section>
        </div>

        <section class="ds-card" data-padding="none">
          <header class="ds-card-header"><div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Productos de ahorro e inversión</h2><p class="ds-body ds-text-secondary" style="margin:0">Posiciones abiertas por institución y titular</p></div></header>
          <div class="table-wrap"><table class="ds-table"><tbody>
            <tr class="ds-tr" data-header="true"><th class="ds-td">Producto</th><th class="ds-td">Titular</th><th class="ds-td" data-numeric="true">Rendimiento</th><th class="ds-td" data-numeric="true">Saldo neto</th></tr>
            ${{pos.map(p => `<tr class="ds-tr">
              <td class="ds-td">${{esc(p.name)}}<span class="ds-td-sub">${{p.institutionCode}} · ${{esc(p.indexer)}}</span></td>
              <td class="ds-td"><span class="ds-badge">${{p.memberRole==="tony"?"Tony":"Loli"}}</span></td>
              <td class="ds-td" data-numeric="true"><span class="ds-badge" data-tone="${{p.underperformingAlert?"warning":"positive"}}">${{esc(p.cdiEqLabel)}}</span></td>
              <td class="ds-td sensitive-num" data-numeric="true">${{p.netAmount.parts.full}}</td>
            </tr>`).join("")}}
          </tbody></table></div>
        </section>`;
    }}

    // 6. BÓVEDA Y SALARIOS
    return `
      <section class="ds-card">
        <div class="row-between" style="margin-bottom:16px">
          <span class="ds-badge" data-tone="accent"><span class="ds-badge-dot"></span><span>Bóveda activa · Custodia 3-2-1</span></span>
          <div class="row-gap">
            <button class="ds-button" data-variant="secondary" data-size="sm" id="btn-open-import">Importar OFX / CSV</button>
            <button class="ds-button" data-variant="primary" data-size="sm" id="btn-open-payrolls">Editar salarios</button>
          </div>
        </div>
        ${{renderMetric("Ingresos esperados del ciclo", snap.pulse.expectedIncomeBase.parts, "display", {{
          delta: {{ label: snap.pulse.incomeBase.parts.full, direction: "flat", tone: "positive", context: `acreditados (${{snap.pulse.payrollStatusLabel}})` }}
        }})}}
        <div class="ds-card-section grid-3">
          ${{renderMetric("Fuentes activas", null, "title", {{ value: String(snap.pulse.payrollItems.length) }})}}
          ${{renderMetric("Año fiscal IRPF", null, "title", {{ value: String(snap.irpf.taxYear) }})}}
          ${{renderMetric("Declarantes", null, "title", {{ value: String(snap.irpf.reports.length) }})}}
        </div>
      </section>

      <section class="ds-card" data-padding="none">
        <header class="ds-card-header"><div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Salarios y fuentes de ingreso</h2><p class="ds-body ds-text-secondary" style="margin:0">Configuración dinámica del ciclo</p></div></header>
        <div class="table-wrap"><table class="ds-table"><tbody>
          <tr class="ds-tr" data-header="true"><th class="ds-td">Fuente</th><th class="ds-td">Titular</th><th class="ds-td">Estado</th><th class="ds-td" data-numeric="true">Importe</th></tr>
          ${{snap.pulse.payrollItems.map(it => `<tr class="ds-tr">
            <td class="ds-td">${{esc(it.label)}}<span class="ds-td-sub">${{it.institutionCode}}</span></td>
            <td class="ds-td"><span class="ds-badge">${{it.memberRole==="tony"?"Tony":"Loli"}}</span></td>
            <td class="ds-td"><span class="ds-badge" data-tone="${{it.isAccredited?"positive":"warning"}}">${{it.isAccredited?"Acreditado":"Pendiente"}}</span></td>
            <td class="ds-td sensitive-num" data-numeric="true">${{it.received.reais>0?it.received.parts.full:it.expected.parts.full}}</td>
          </tr>`).join("")}}
        </tbody></table></div>
      </section>

      <section class="ds-card">
        <header class="ds-card-header"><div class="ds-card-header-text"><h2 class="ds-title" style="margin:0">Respaldos y carga de extractos</h2><p class="ds-body ds-text-secondary" style="margin:0">Exportación portable en CSV / SQLite</p></div></header>
        <div class="row-gap">
          <a href="/api/backup?format=csv_tx" class="ds-button" data-variant="secondary" data-size="sm">CSV Movimientos</a>
          <a href="/api/backup?format=csv_irpf" class="ds-button" data-variant="secondary" data-size="sm">CSV IRPF 31/12</a>
          <a href="/api/backup?format=sqlite_bin" class="ds-button" data-variant="secondary" data-size="sm">Respaldo SQLite</a>
        </div>
      </section>`;
  }}

  function renderModal(snap) {{
    if (!STATE.modal) return "";
    let body = "";
    if (STATE.modal.type === "manual_tx") {{
      body = `
        <header class="ds-card-header"><div class="ds-card-header-text"><h3 class="ds-title" style="margin:0">Registrar movimiento</h3><p class="ds-body ds-text-secondary" style="margin:0">Ingreso, gasto o ahorro</p></div><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-close-modal">Cerrar</button></header>
        <form id="form-manual-tx" class="stack-4">
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Titular</label><div class="ds-input-wrap"><select name="memberRole" class="ds-input"><option value="tony">Tony</option><option value="loli">Loli</option></select></div></div>
            <div class="ds-field"><label class="ds-field-label">Banco</label><div class="ds-input-wrap"><select name="institutionCode" class="ds-input"><option value="NU">Nubank</option><option value="BB">Banco do Brasil</option><option value="SAN">Santander</option><option value="INTER">Banco Inter</option><option value="STONE">Stone / TON</option></select></div></div>
          </div>
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Tipo</label><div class="ds-input-wrap"><select name="flowKind" class="ds-input"><option value="VARIABLE_EXPENSE">Gasto variable (−)</option><option value="FIXED_EXPENSE">Gasto fijo (−)</option><option value="INCOME_BASE">Ingreso (+)</option><option value="INVESTMENT_FLOW">Aporte a ahorro</option></select></div></div>
            <div class="ds-field"><label class="ds-field-label">Fecha</label><div class="ds-input-wrap"><input name="txDate" type="date" class="ds-input" value="2026-12-18"></div></div>
          </div>
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Descripción</label><div class="ds-input-wrap"><input name="description" required class="ds-input" placeholder="Ej. Alquiler de moto"></div></div>
            <div class="ds-field"><label class="ds-field-label">Importe (R$)</label><div class="ds-input-wrap"><input name="amountReais" required class="ds-input" data-numeric="true" placeholder="800,00"></div></div>
          </div>
          <button type="submit" class="ds-button" data-variant="primary" data-full-width="true">Guardar movimiento</button>
        </form>`;
    }} else if (STATE.modal.type === "edit_desc") {{
      const tx = STATE.modal.tx;
      body = `
        <header class="ds-card-header"><div class="ds-card-header-text"><h3 class="ds-title" style="margin:0">Renombrar movimiento</h3><p class="ds-body ds-text-secondary" style="margin:0">Se guarda en la memoria automática</p></div><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-close-modal">Cerrar</button></header>
        <form id="form-edit-desc" class="stack-4">
          <div class="ds-field"><label class="ds-field-label">Descripción</label><div class="ds-input-wrap"><input name="newDescription" required class="ds-input" value="${{esc(tx.descriptionClean)}}"></div></div>
          <div class="ds-field"><label class="ds-field-label">Categoría</label><div class="ds-input-wrap"><select name="categorySlug" class="ds-input">${{snap.budgets.rows.map(c => `<option value="${{c.slug}}" ${{c.slug===tx.categorySlug?"selected":""}}>${{esc(c.name)}}</option>`).join("")}}</select></div></div>
          <button type="submit" class="ds-button" data-variant="primary" data-full-width="true">Aplicar y recordar</button>
        </form>`;
    }} else if (STATE.modal.type === "payrolls") {{
      body = `
        <header class="ds-card-header"><div class="ds-card-header-text"><h3 class="ds-title" style="margin:0">Salarios y fuentes</h3><p class="ds-body ds-text-secondary" style="margin:0">Edita o añade fuentes del ciclo</p></div><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-close-modal">Cerrar</button></header>
        <form id="form-payroll" class="stack-4">
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Titular</label><div class="ds-input-wrap"><select name="memberRole" class="ds-input"><option value="tony">Tony</option><option value="loli">Loli</option></select></div></div>
            <div class="ds-field"><label class="ds-field-label">Banco</label><div class="ds-input-wrap"><select name="institutionCode" class="ds-input"><option value="BB">Banco do Brasil</option><option value="NU">Nubank</option><option value="SAN">Santander</option></select></div></div>
          </div>
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Concepto</label><div class="ds-input-wrap"><input name="label" required class="ds-input" placeholder="Ej. Bono Mensual"></div></div>
            <div class="ds-field"><label class="ds-field-label">Importe (R$)</label><div class="ds-input-wrap"><input name="expectedReais" required class="ds-input" data-numeric="true" placeholder="3200,00"></div></div>
          </div>
          <button type="submit" class="ds-button" data-variant="primary" data-full-width="true">Guardar fuente</button>
        </form>`;
    }} else if (STATE.modal.type === "budgets") {{
      body = `
        <header class="ds-card-header"><div class="ds-card-header-text"><h3 class="ds-title" style="margin:0">Gestionar presupuestos</h3><p class="ds-body ds-text-secondary" style="margin:0">Crea o actualiza una categoría</p></div><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-close-modal">Cerrar</button></header>
        <form id="form-budget" class="stack-4">
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Nombre</label><div class="ds-input-wrap"><input name="name" required class="ds-input" placeholder="Ej. Alquiler Moto"></div></div>
            <div class="ds-field"><label class="ds-field-label">Tope mensual (R$)</label><div class="ds-input-wrap"><input name="limitReais" required class="ds-input" data-numeric="true" placeholder="950,00"></div></div>
          </div>
          <button type="submit" class="ds-button" data-variant="primary" data-full-width="true">Guardar presupuesto</button>
        </form>`;
    }} else if (STATE.modal.type === "import") {{
      body = `
        <header class="ds-card-header"><div class="ds-card-header-text"><h3 class="ds-title" style="margin:0">Importar extracto OFX / CSV</h3><p class="ds-body ds-text-secondary" style="margin:0">Deduplicación SHA-256</p></div><button class="ds-button" data-variant="ghost" data-size="sm" id="btn-close-modal">Cerrar</button></header>
        <form id="form-import" class="stack-4">
          <div class="grid-2">
            <div class="ds-field"><label class="ds-field-label">Titular</label><div class="ds-input-wrap"><select name="memberRole" class="ds-input"><option value="tony">Tony</option><option value="loli">Loli</option></select></div></div>
            <div class="ds-field"><label class="ds-field-label">Banco</label><div class="ds-input-wrap"><select name="institutionCode" class="ds-input"><option value="NU">Nubank</option><option value="BB">Banco do Brasil</option><option value="SAN">Santander</option><option value="INTER">Banco Inter</option><option value="STONE">Stone / TON</option></select></div></div>
          </div>
          <div class="ds-field"><label class="ds-field-label">CSV / OFX</label><textarea name="content" rows="4" class="ds-input-wrap ds-body ds-num" style="height:auto;padding:12px;width:100%">Data;Descrição;Valor&#10;14/04/2026;ALUGUEL MOTO MENSAL;-800,00</textarea></div>
          <button type="submit" class="ds-button" data-variant="primary" data-full-width="true">Importar extracto</button>
        </form>`;
    }}
    return `<div class="modal-backdrop" id="modal-backdrop"><section class="ds-card modal-card">${{body}}</section></div>`;
  }}

  const NAV = [
    {{ id: "resumen", label: "Resumen", path: "/", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>` }},
    {{ id: "credito", label: "Movimientos", path: "/credito", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>` }},
    {{ id: "economico", label: "Facturas", path: "/economico", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>` }},
    {{ id: "presupuesto", label: "Gastos", path: "/presupuesto", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>` }},
    {{ id: "patrimonio", label: "Ahorros", path: "/patrimonio", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/></svg>` }},
    {{ id: "ajustes", label: "Bóveda", path: "/ajustes", svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="3"/></svg>` }},
  ];

  function render() {{
    document.documentElement.dataset.theme = STATE.theme;
    document.body.dataset.discreet = STATE.discreet ? "true" : "false";
    const ds = buildMergedDataset();
    const snap = buildDashboardSnapshot(ds, STATE.scope, "ciclo");
    const isoSrc = STATE.theme === "dark" ? "/brand/isotipo-light.svg" : "/brand/isotipo-dark.svg";
    const imaSrc = STATE.theme === "dark" ? "/brand/imagotipo-light.svg" : "/brand/imagotipo-dark.svg";

    const sunSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
    const moonSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
    const eyeSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;

    document.getElementById("app-root").innerHTML = `
      <div class="app-shell">
        <aside class="rail">
          <div class="rail-top">
            <button class="rail-btn" data-nav="resumen" title="Domus"><img src="${{isoSrc}}" width="24" height="24" alt="Domus"></button>
            <nav class="rail-nav">
              ${{NAV.map(n => `<button class="rail-btn ${{STATE.tab===n.id?"active":""}}" data-nav="${{n.id}}" title="${{n.label}}">${{n.svg}}</button>`).join("")}}
            </nav>
          </div>
          <div class="rail-bottom">
            <button class="rail-btn" id="btn-toggle-theme" title="Cambiar tema">${{STATE.theme==="dark"?sunSvg:moonSvg}}</button>
            <button class="rail-btn" id="btn-toggle-discreet" title="Ocultar importes">${{eyeSvg}}</button>
          </div>
        </aside>

        <div class="stage">
          <header class="topbar">
            <div class="topbar-in">
              <button data-nav="resumen" style="background:none;border:0;padding:4px 0;cursor:pointer"><img src="${{imaSrc}}" height="20" style="height:20px;width:auto;display:block" alt="Domus"></button>
              <div class="row-gap">
                <div class="seg" role="tablist">
                  <button data-scope="hogar" class="${{STATE.scope==="hogar"?"active":""}}">Ambos</button>
                  <button data-scope="tony" class="${{STATE.scope==="tony"?"active":""}}">Tony</button>
                  <button data-scope="loli" class="${{STATE.scope==="loli"?"active":""}}">Loli</button>
                </div>
                <button class="ds-button mobile-only" data-variant="ghost" data-size="sm" data-icon-only="true" id="btn-toggle-theme-m">${{STATE.theme==="dark"?sunSvg:moonSvg}}</button>
              </div>
            </div>
          </header>

          <main class="main">
            ${{STATE.flashMsg ? `<div class="flash-bar">${{esc(STATE.flashMsg)}}</div>` : ""}}
            ${{renderTab(snap)}}
          </main>
        </div>

        <nav class="mobile-dock">
          ${{NAV.map(n => `<button class="dock-btn ${{STATE.tab===n.id?"active":""}}" data-nav="${{n.id}}">${{n.svg}}<span>${{n.label}}</span></button>`).join("")}}
        </nav>
      </div>
      ${{renderModal(snap)}}
    `;

    bindEvents(snap);
  }}

  async function syncFromSqlite() {{
    try {{
      const res = await fetch("/api/state", {{ cache: "no-store" }});
      if (res.ok) STATE.sqliteOverrides = await res.json();
    }} catch (e) {{}}
    render();
  }}

  function bindEvents(snap) {{
    document.querySelectorAll("[data-nav]").forEach(el => {{
      el.addEventListener("click", () => {{
        const next = el.getAttribute("data-nav");
        STATE.tab = next;
        const found = NAV.find(n => n.id === next);
        if (found) history.pushState({{}}, "", found.path);
        render();
      }});
    }});
    document.querySelectorAll("[data-scope]").forEach(el => {{
      el.addEventListener("click", () => {{ STATE.scope = el.getAttribute("data-scope"); render(); }});
    }});
    document.querySelectorAll("[data-pie-mode]").forEach(el => {{
      el.addEventListener("click", () => {{ STATE.pieMode = el.getAttribute("data-pie-mode"); STATE.pieHoverIdx = null; render(); }});
    }});
    document.querySelectorAll("[data-pie-idx]").forEach(el => {{
      el.addEventListener("mouseenter", () => {{ STATE.pieHoverIdx = Number(el.getAttribute("data-pie-idx")); render(); }});
    }});
    const toggleTh = () => {{
      STATE.theme = STATE.theme === "dark" ? "light" : "dark";
      try {{ localStorage.setItem("domus_theme", STATE.theme); }} catch (e) {{}}
      render();
    }};
    document.getElementById("btn-toggle-theme")?.addEventListener("click", toggleTh);
    document.getElementById("btn-toggle-theme-m")?.addEventListener("click", toggleTh);
    document.getElementById("btn-toggle-discreet")?.addEventListener("click", () => {{ STATE.discreet = !STATE.discreet; render(); }});

    document.getElementById("home-search")?.addEventListener("input", e => {{ STATE.homeSearch = e.target.value; render(); }});
    document.getElementById("btn-clear-home-q")?.addEventListener("click", () => {{ STATE.homeSearch = ""; render(); }});
    document.getElementById("f-inst")?.addEventListener("change", e => {{ STATE.extInst = e.target.value; STATE.extProduct = "ALL"; render(); }});
    document.getElementById("f-prod")?.addEventListener("change", e => {{ STATE.extProduct = e.target.value; render(); }});
    document.getElementById("f-month")?.addEventListener("change", e => {{ STATE.extMonth = e.target.value; render(); }});
    document.getElementById("f-search")?.addEventListener("input", e => {{ STATE.extSearch = e.target.value; render(); }});
    document.getElementById("btn-clear-ext")?.addEventListener("click", () => {{ STATE.extInst="ALL"; STATE.extProduct="ALL"; STATE.extMonth="ALL"; STATE.extSearch=""; render(); }});

    document.getElementById("btn-open-manual-tx")?.addEventListener("click", () => {{ STATE.modal = {{ type: "manual_tx" }}; render(); }});
    document.getElementById("btn-open-payrolls")?.addEventListener("click", () => {{ STATE.modal = {{ type: "payrolls" }}; render(); }});
    document.getElementById("btn-open-budgets")?.addEventListener("click", () => {{ STATE.modal = {{ type: "budgets" }}; render(); }});
    document.getElementById("btn-open-import")?.addEventListener("click", () => {{ STATE.modal = {{ type: "import" }}; render(); }});
    document.getElementById("btn-close-modal")?.addEventListener("click", () => {{ STATE.modal = null; render(); }});
    document.querySelectorAll("[data-edit-desc]").forEach(el => {{
      el.addEventListener("click", () => {{
        const id = el.getAttribute("data-edit-desc");
        const tx = snap.credit.ledger.find(t => t.id === id);
        if (tx) {{ STATE.modal = {{ type: "edit_desc", tx }}; render(); }}
      }});
    }});

    document.getElementById("form-manual-tx")?.addEventListener("submit", async e => {{
      e.preventDefault();
      const fd = new FormData(e.target);
      await fetch("/api/transactions", {{ method: "POST", headers: {{ "Content-Type": "application/json" }}, body: JSON.stringify(Object.fromEntries(fd)) }});
      STATE.modal = null; STATE.flashMsg = "Movimiento registrado."; await syncFromSqlite();
    }});
    document.getElementById("form-edit-desc")?.addEventListener("submit", async e => {{
      e.preventDefault();
      const fd = new FormData(e.target);
      await fetch("/api/descriptions", {{ method: "POST", headers: {{ "Content-Type": "application/json" }}, body: JSON.stringify({{ txId: STATE.modal.tx.id, rawText: STATE.modal.tx.descriptionRaw, newDescription: fd.get("newDescription"), categorySlug: fd.get("categorySlug"), rememberRule: true }}) }});
      STATE.modal = null; STATE.flashMsg = "Descripción actualizada y recordada."; await syncFromSqlite();
    }});
    document.getElementById("form-payroll")?.addEventListener("submit", async e => {{
      e.preventDefault();
      const fd = new FormData(e.target);
      await fetch("/api/payrolls", {{ method: "POST", headers: {{ "Content-Type": "application/json" }}, body: JSON.stringify({{ ...Object.fromEntries(fd), creditedThisCycleReais: fd.get("expectedReais"), isActive: true }}) }});
      STATE.modal = null; STATE.flashMsg = "Fuente de ingreso guardada."; await syncFromSqlite();
    }});
    document.getElementById("form-budget")?.addEventListener("submit", async e => {{
      e.preventDefault();
      const fd = new FormData(e.target);
      await fetch("/api/budgets", {{ method: "POST", headers: {{ "Content-Type": "application/json" }}, body: JSON.stringify({{ category: {{ name: fd.get("name"), limitReais: fd.get("limitReais"), isFixed: false, colorHex: "#24493A" }} }}) }});
      STATE.modal = null; STATE.flashMsg = "Presupuesto actualizado."; await syncFromSqlite();
    }});
    document.getElementById("form-import")?.addEventListener("submit", async e => {{
      e.preventDefault();
      const fd = new FormData(e.target);
      await fetch("/api/import-statement", {{ method: "POST", headers: {{ "Content-Type": "application/json" }}, body: JSON.stringify({{ ...Object.fromEntries(fd), format: "CSV" }}) }});
      STATE.modal = null; STATE.flashMsg = "Extracto importado."; await syncFromSqlite();
    }});
  }}

  render();
  syncFromSqlite();
  </script>
</body>
</html>
"""
