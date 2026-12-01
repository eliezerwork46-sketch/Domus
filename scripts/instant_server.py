#!/usr/bin/env python3
"""
Servidor Interactivo Instantáneo de Domus — Open Finance Brasil para Tony y Loli (Python 3.14 + SQLite 3.54):
- Pantalla 1 (Resumen Principal): Liquidez total, cuentas activas de Tony y Loli, ahorros de la pareja y
  Barras Horizontales Apiladas de Estado de Crédito por Banco (Este mes · Próximos meses · Disponible · Estado gris "Sin crédito").
- Pantalla 2 (Movimientos): Filtros combinables por Titular + Jerarquía Open Finance (Institución -> Cuenta o Tarjeta) +
  Mes/Período + Establecimiento + Edición con 1 clic y memoria automática en SQLite.
- Pantallas 3, 4, 5 y 6: Proyección de Facturas a 12 meses, Gastos Individual vs. Conjunto + Pastel HomeBank,
  Evolución del Ahorro Mensual y Bóveda 3-2-1.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import re
import sqlite3
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

SCRIPT_DIR = pathlib.Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from verify_core_v8 import build_core_js_bundle  # noqa: E402

DATA_DIR = ROOT_DIR / "data"
DB_PATH = DATA_DIR / "domus_vault.sqlite"

ALLOWED_ROLES_BY_INST = {
    "NU": {"tony", "loli"},
    "BB": {"tony", "loli"},
    "SAN": {"tony"},
    "CAIXA": {"tony", "loli"},
    "INTER": {"tony", "loli"},
    "BEMOL": {"tony"},
    "STONE": {"tony", "loli"},
}


def normalize_raw_sig(raw: str) -> str:
    s = raw.upper()
    s = re.sub(r"\d{1,2}/\d{1,2}", "", s)
    s = re.sub(r"\b\d+\b", "", s)
    s = re.sub(r"[^A-ZÀ-ÿ\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()[:48]


def init_sqlite_vault() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS vault_meta (
                k TEXT PRIMARY KEY,
                v TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS payroll_rules (
                id TEXT PRIMARY KEY,
                member_role TEXT NOT NULL,
                institution_code TEXT NOT NULL,
                label TEXT NOT NULL,
                pattern TEXT NOT NULL,
                income_mode TEXT NOT NULL DEFAULT 'VARIABLE',
                expected_cents INTEGER NOT NULL,
                credited_cents INTEGER NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS custom_categories (
                slug TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                limit_cents INTEGER NOT NULL,
                is_fixed INTEGER NOT NULL DEFAULT 0,
                color_hex TEXT NOT NULL DEFAULT '#34D399',
                is_deleted INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS description_memory (
                match_key TEXT PRIMARY KEY,
                description_clean TEXT NOT NULL,
                category_slug TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tx_renames (
                tx_id TEXT PRIMARY KEY,
                description_clean TEXT NOT NULL,
                category_slug TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS manual_transactions (
                id TEXT PRIMARY KEY,
                cycle_id TEXT NOT NULL,
                tx_date TEXT NOT NULL,
                member_role TEXT NOT NULL,
                institution_code TEXT NOT NULL,
                description_clean TEXT NOT NULL,
                category_slug TEXT NOT NULL,
                flow_kind TEXT NOT NULL,
                amount_cents INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pix_rules (
                id TEXT PRIMARY KEY,
                counterparty_hmac TEXT UNIQUE NOT NULL,
                display_alias TEXT NOT NULL,
                masked_doc TEXT NOT NULL,
                category_slug TEXT NOT NULL,
                flow_kind TEXT NOT NULL,
                hit_count INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS credit_scores (
                cycle_id TEXT NOT NULL,
                member_role TEXT NOT NULL,
                serasa INTEGER NOT NULL,
                spc INTEGER NOT NULL,
                positivo INTEGER NOT NULL,
                PRIMARY KEY (cycle_id, member_role)
            );

            CREATE TABLE IF NOT EXISTS imported_transactions (
                id TEXT PRIMARY KEY,
                cycle_id TEXT NOT NULL,
                tx_date TEXT NOT NULL,
                member_role TEXT NOT NULL,
                institution_code TEXT NOT NULL,
                description_raw TEXT NOT NULL,
                description_clean TEXT NOT NULL,
                category_slug TEXT NOT NULL,
                amount_cents INTEGER NOT NULL
            );
            """
        )
        for tbl in ("payroll_rules", "manual_transactions", "credit_scores", "imported_transactions"):
            conn.execute(f"UPDATE {tbl} SET member_role='tony' WHERE member_role='yo'")
            conn.execute(f"UPDATE {tbl} SET member_role='loli' WHERE member_role='esposa'")

        seeded = conn.execute("SELECT v FROM vault_meta WHERE k='payrolls_seeded_v2'").fetchone()
        if not seeded:
            conn.execute("DELETE FROM payroll_rules WHERE id IN ('pay-yo-bb','pay-yo-san','pay-esp-bb')")
            conn.executemany(
                """
                INSERT OR IGNORE INTO payroll_rules
                (id, member_role, institution_code, label, pattern, income_mode, expected_cents, credited_cents, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                [
                    ("pay-tony-bb", "tony", "BB", "Sueldo BB Tony", "CREDITO SALARIO BB", "VARIABLE", 840000, 840000),
                    ("pay-tony-san", "tony", "SAN", "Ingreso Santander Tony", "FOLHA PAGAMENTO SANTANDER", "VARIABLE", 435000, 435000),
                    ("pay-loli-bb", "loli", "BB", "Sueldo BB Loli", "CREDITO SALARIO LOLI", "VARIABLE", 575000, 575000),
                ],
            )
            conn.execute("INSERT OR REPLACE INTO vault_meta (k, v) VALUES ('payrolls_seeded_v2', '1')")


def _normalize_date(raw: str) -> str:
    s = raw.strip()
    m_ofx = re.match(r"^(\d{4})(\d{2})(\d{2})", s)
    if m_ofx and "-" not in s and "/" not in s:
        return f"{m_ofx.group(1)}-{m_ofx.group(2)}-{m_ofx.group(3)}"
    m_br = re.match(r"^(\d{2})/(\d{2})/(\d{4})", s)
    if m_br:
        return f"{m_br.group(3)}-{m_br.group(2)}-{m_br.group(1)}"
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m_iso:
        return f"{m_iso.group(1)}-{m_iso.group(2)}-{m_iso.group(3)}"
    raise ValueError(f"Fecha inválida: {raw}")


def _parse_brl_cents(raw: str) -> int:
    cleaned = re.sub(r"[R$\s]", "", raw)
    if "," in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".")
    return int(round(float(cleaned) * 100))


def _cycle_for_date_approx(iso_date: str) -> str:
    y, m, d = map(int, iso_date.split("-"))
    if d < 5:
        return f"{y - 1}-12" if m == 1 else f"{y}-{m - 1:02d}"
    return f"{y}-{m:02d}"


def parse_uploaded_statement(fmt: str, content: str, inst: str, role: str) -> list[dict]:
    rows: list[dict] = []
    if fmt.upper() == "OFX":
        blocks = re.split(r"<STMTTRN>", content, flags=re.IGNORECASE)[1:]
        for blk in blocks:
            dt_m = re.search(r"<DTPOSTED>([^<\r\n]+)", blk, re.IGNORECASE)
            am_m = re.search(r"<TRNAMT>([^<\r\n]+)", blk, re.IGNORECASE)
            id_m = re.search(r"<FITID>([^<\r\n]+)", blk, re.IGNORECASE)
            me_m = re.search(r"<(?:MEMO|NAME)>([^<\r\n]+)", blk, re.IGNORECASE)
            if not dt_m or not am_m:
                continue
            tx_date = _normalize_date(dt_m.group(1))
            cents = _parse_brl_cents(am_m.group(1))
            memo = (me_m.group(1) if me_m else "MOVIMENTO OFX").strip()
            fit = (id_m.group(1) if id_m else memo).strip()
            ext_id = "imp_" + inst.lower() + "_" + hashlib.sha256(
                f"{inst}|{role}|{tx_date}|{cents}|{fit}".encode()
            ).hexdigest()[:24]
            rows.append(
                {
                    "id": ext_id,
                    "cycle_id": _cycle_for_date_approx(tx_date),
                    "tx_date": tx_date,
                    "member_role": role,
                    "institution_code": inst,
                    "description_raw": memo,
                    "description_clean": memo,
                    "category_slug": "servicios",
                    "amount_cents": cents,
                }
            )
    else:
        lines = [ln.strip() for ln in content.splitlines() if ln.strip()]
        if len(lines) < 2:
            return []
        delim = ";" if ";" in lines[0] else ","
        headers = [h.strip('"').lower() for h in lines[0].split(delim)]
        d_idx = next((i for i, h in enumerate(headers) if "data" in h or "date" in h), 0)
        m_idx = next((i for i, h in enumerate(headers) if "descri" in h or "hist" in h or "memo" in h), 1)
        v_idx = next((i for i, h in enumerate(headers) if "valor" in h or "amount" in h), 2)
        for idx, ln in enumerate(lines[1:], start=1):
            parts = [c.strip('"').strip() for c in ln.split(delim)]
            if len(parts) <= max(d_idx, v_idx):
                continue
            tx_date = _normalize_date(parts[d_idx])
            cents = _parse_brl_cents(parts[v_idx])
            memo = parts[m_idx] if len(parts) > m_idx and parts[m_idx] else "MOVIMENTO CSV"
            ext_id = "imp_" + inst.lower() + "_" + hashlib.sha256(
                f"{inst}|{role}|{tx_date}|{cents}|{idx}:{memo}".encode()
            ).hexdigest()[:24]
            rows.append(
                {
                    "id": ext_id,
                    "cycle_id": _cycle_for_date_approx(tx_date),
                    "tx_date": tx_date,
                    "member_role": role,
                    "institution_code": inst,
                    "description_raw": memo,
                    "description_clean": memo,
                    "category_slug": "servicios",
                    "amount_cents": cents,
                }
            )
    return rows



from domus_spa_ui import build_domus_spa_html  # noqa: E402


def build_spa_html() -> str:
    return build_domus_spa_html(ROOT_DIR, build_core_js_bundle())


SPA_HTML_CACHE: str | None = None


class DomusInstantHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: object) -> None:
        return

    def _send_json(self, payload: object, status: int = 200) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        global SPA_HTML_CACHE
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/brand/") and path.endswith(".svg"):
            fname = pathlib.Path(path).name
            f = ROOT_DIR / "brand" / fname
            if f.exists() and f.is_file():
                data = f.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "image/svg+xml")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        if path in {"/manifest.webmanifest", "/sw.js", "/icon-192.svg", "/icon-512.svg"}:
            f = ROOT_DIR / "public" / path.lstrip("/")
            mime = (
                "application/manifest+json"
                if path.endswith(".webmanifest")
                else "application/javascript"
                if path.endswith(".js")
                else "image/svg+xml"
            )
            data = f.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/state":
            with sqlite3.connect(DB_PATH) as conn:
                conn.row_factory = sqlite3.Row
                payrolls = [dict(r) for r in conn.execute("SELECT * FROM payroll_rules").fetchall()]
                cats = [dict(r) for r in conn.execute("SELECT * FROM custom_categories").fetchall()]
                dmem = [dict(r) for r in conn.execute("SELECT * FROM description_memory").fetchall()]
                tren = [dict(r) for r in conn.execute("SELECT * FROM tx_renames").fetchall()]
                mtxs = [dict(r) for r in conn.execute("SELECT * FROM manual_transactions").fetchall()]
                pix = [dict(r) for r in conn.execute("SELECT * FROM pix_rules").fetchall()]
                scores = [dict(r) for r in conn.execute("SELECT * FROM credit_scores").fetchall()]
                itxs = [dict(r) for r in conn.execute("SELECT * FROM imported_transactions").fetchall()]
            self._send_json(
                {
                    "payrollRules": payrolls,
                    "customCategories": cats,
                    "descMemory": dmem,
                    "txRenames": tren,
                    "manualTxs": mtxs,
                    "pixRules": pix,
                    "scores": scores,
                    "importedTxs": itxs,
                }
            )
            return

        if path == "/api/backup":
            qs = parse_qs(parsed.query)
            fmt = (qs.get("format") or ["csv_tx"])[0]
            if fmt == "sqlite_bin":
                raw_db = DB_PATH.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/vnd.sqlite3")
                self.send_header("Content-Disposition", 'attachment; filename="domus_vault.sqlite"')
                self.send_header("Content-Length", str(len(raw_db)))
                self.end_headers()
                self.wfile.write(raw_db)
                return

            if fmt == "csv_irpf":
                csv_body = (
                    "\ufeffano,titular,grupo,codigo,cnpj,discriminacao,31_12_2025,31_12_2026\n"
                    "2026,tony,04,02,18.236.120/0001-58,Conta e RDB Nubank,0.00,42820.50\n"
                    "2026,tony,04,02,00.000.000/0001-91,Conta e Tesouro IPCA+ BB,0.00,32480.00\n"
                    "2026,tony,04,02,90.400.888/0001-42,Conta e CDB Santander,0.00,10954.00\n"
                    "2026,loli,04,02,18.236.120/0001-58,Conta e RDB Nubank Loli,0.00,19180.25\n"
                    "2026,loli,04,03,00.000.000/0001-91,LCI Isenta e Conta BB Loli,0.00,33625.00\n"
                ).encode("utf-8")
                fname = "domus_irpf_2026.csv"
            else:
                with sqlite3.connect(DB_PATH) as conn:
                    extra = conn.execute(
                        "SELECT id, tx_date, cycle_id, member_role, institution_code, description_clean, amount_cents FROM imported_transactions"
                    ).fetchall()
                lines = ["\ufeffid,fecha,ciclo,titular,banco,descripcion,monto_brl"]
                for r in extra:
                    lines.append(f"{r[0]},{r[1]},{r[2]},{r[3]},{r[4]},\"{r[5]}\",{r[6]/100:.2f}")
                csv_body = "\n".join(lines).encode("utf-8")
                fname = "domus_transacciones_2026.csv"

            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
            self.send_header("Content-Length", str(len(csv_body)))
            self.end_headers()
            self.wfile.write(csv_body)
            return

        if SPA_HTML_CACHE is None:
            SPA_HTML_CACHE = build_spa_html()
        body = SPA_HTML_CACHE.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        if parsed.path == "/api/payrolls":
            pid = (qs.get("id") or [""])[0].strip()
            if not pid:
                self._send_json({"error": "Falta id"}, 400)
                return
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute("DELETE FROM payroll_rules WHERE id = ?", (pid,))
            self._send_json({"ok": True})
            return

        if parsed.path == "/api/budgets":
            slug = (qs.get("slug") or [""])[0].strip()
            if not slug:
                self._send_json({"error": "Falta slug"}, 400)
                return
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    """
                    INSERT INTO custom_categories (slug, name, limit_cents, is_fixed, color_hex, is_deleted)
                    VALUES (?, ?, 0, 0, '#64748B', 1)
                    ON CONFLICT(slug) DO UPDATE SET is_deleted=1
                    """,
                    (slug, slug),
                )
            self._send_json({"ok": True})
            return

        self._send_json({"error": "Ruta DELETE no encontrada"}, 404)

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        path = urlparse(self.path).path

        if path == "/api/descriptions":
            tx_id = str(payload.get("txId", "")).strip()
            raw_txt = str(payload.get("rawText", "")).strip()
            new_desc = str(payload.get("newDescription", "")).strip()
            cat_slug = str(payload.get("categorySlug", "servicios")).strip()
            remember = bool(payload.get("rememberRule", True))
            if not tx_id or not new_desc:
                self._send_json({"error": "Datos de descripción incompletos"}, 400)
                return
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    """
                    INSERT INTO tx_renames (tx_id, description_clean, category_slug)
                    VALUES (?, ?, ?)
                    ON CONFLICT(tx_id) DO UPDATE SET
                      description_clean=excluded.description_clean,
                      category_slug=excluded.category_slug
                    """,
                    (tx_id, new_desc, cat_slug),
                )
                if remember:
                    sig = normalize_raw_sig(raw_txt or new_desc)
                    if sig:
                        conn.execute(
                            """
                            INSERT INTO description_memory (match_key, description_clean, category_slug)
                            VALUES (?, ?, ?)
                            ON CONFLICT(match_key) DO UPDATE SET
                              description_clean=excluded.description_clean,
                              category_slug=excluded.category_slug
                            """,
                            (sig, new_desc, cat_slug),
                        )
            self._send_json({"ok": True})
            return

        if path == "/api/payrolls":
            role = str(payload.get("memberRole", "tony"))
            inst = str(payload.get("institutionCode", "BB")).upper()
            if role not in ALLOWED_ROLES_BY_INST.get(inst, set()):
                self._send_json({"error": f"La entidad {inst} no pertenece a '{role}'."}, 400)
                return
            pid = str(payload.get("id") or "").strip() or f"pay_{hashlib.sha256((str(payload.get('label',''))+role+inst).encode()).hexdigest()[:10]}"
            label = str(payload.get("label", "Ingreso Mensual")).strip()
            mode = str(payload.get("incomeMode", "VARIABLE")).strip()
            exp_cents = _parse_brl_cents(str(payload.get("expectedReais", "0")))
            cred_raw = payload.get("creditedReais")
            cred_cents = exp_cents if cred_raw is None or str(cred_raw).strip() == "" else _parse_brl_cents(str(cred_raw))
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    """
                    INSERT INTO payroll_rules (id, member_role, institution_code, label, pattern, income_mode, expected_cents, credited_cents, is_active)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                    ON CONFLICT(id) DO UPDATE SET
                      member_role=excluded.member_role,
                      institution_code=excluded.institution_code,
                      label=excluded.label,
                      pattern=excluded.pattern,
                      income_mode=excluded.income_mode,
                      expected_cents=excluded.expected_cents,
                      credited_cents=excluded.credited_cents,
                      is_active=1
                    """,
                    (pid, role, inst, label, label.upper(), mode, exp_cents, cred_cents),
                )
            self._send_json({"ok": True, "id": pid})
            return

        if path == "/api/budgets":
            cat = payload.get("category")
            if cat and cat.get("name"):
                name = str(cat["name"]).strip()
                slug = str(cat.get("slug") or "").strip() or re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or f"cat-{hashlib.sha256(name.encode()).hexdigest()[:6]}"
                l_cents = _parse_brl_cents(str(cat.get("limitReais", "0")))
                is_fix = 1 if cat.get("isFixed") else 0
                chex = str(cat.get("colorHex") or "#34D399")
                with sqlite3.connect(DB_PATH) as conn:
                    conn.execute(
                        """
                        INSERT INTO custom_categories (slug, name, limit_cents, is_fixed, color_hex, is_deleted)
                        VALUES (?, ?, ?, ?, ?, 0)
                        ON CONFLICT(slug) DO UPDATE SET
                          name=excluded.name, limit_cents=excluded.limit_cents,
                          is_fixed=excluded.is_fixed, color_hex=excluded.color_hex, is_deleted=0
                        """,
                        (slug, name, l_cents, is_fix, chex),
                    )
                self._send_json({"ok": True, "slug": slug})
                return

            limits = payload.get("limits") or []
            with sqlite3.connect(DB_PATH) as conn:
                for item in limits:
                    slug = str(item.get("slug", "")).strip()
                    l_cents = _parse_brl_cents(str(item.get("limitReais", "0")))
                    if slug and l_cents >= 0:
                        conn.execute(
                            """
                            INSERT INTO custom_categories (slug, name, limit_cents, is_fixed, color_hex, is_deleted)
                            VALUES (?, ?, ?, 0, '#34D399', 0)
                            ON CONFLICT(slug) DO UPDATE SET limit_cents=excluded.limit_cents, is_deleted=0
                            """,
                            (slug, slug.capitalize(), l_cents),
                        )
            self._send_json({"ok": True})
            return

        if path == "/api/transactions":
            role = str(payload.get("memberRole", "tony"))
            inst = str(payload.get("institutionCode", "NU")).upper()
            if role not in ALLOWED_ROLES_BY_INST.get(inst, set()):
                self._send_json({"error": f"La entidad {inst} no pertenece a '{role}'."}, 400)
                return
            fkind = str(payload.get("flowKind", "VARIABLE_EXPENSE"))
            desc = str(payload.get("description", "Movimiento Manual")).strip()
            cat = str(payload.get("categorySlug", "servicios")).strip()
            raw_cents = abs(_parse_brl_cents(str(payload.get("amountReais", "0"))))
            signed_cents = raw_cents if fkind in ("INCOME_BASE", "INCOME_EXTRA_CLT") else -raw_cents
            tid = f"mtx_{hashlib.sha256((desc+str(signed_cents)+role).encode()).hexdigest()[:14]}"
            sig = normalize_raw_sig(desc)
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO manual_transactions
                    (id, cycle_id, tx_date, member_role, institution_code, description_clean, category_slug, flow_kind, amount_cents)
                    VALUES (?, '2026-12', '2026-12-18', ?, ?, ?, ?, ?, ?)
                    """,
                    (tid, role, inst, desc, cat, fkind, signed_cents),
                )
                if sig:
                    conn.execute(
                        "INSERT OR IGNORE INTO description_memory (match_key, description_clean, category_slug) VALUES (?, ?, ?)",
                        (sig, desc, cat),
                    )
            self._send_json({"ok": True, "id": tid})
            return

        if path == "/api/scores":
            cid = str(payload.get("cycleId", "2026-12"))
            role = str(payload.get("memberRole", "tony"))
            serasa = max(0, min(1000, int(payload.get("serasa", 850))))
            spc = max(0, min(1000, int(payload.get("spc", 830))))
            pos = max(0, min(1000, int(payload.get("positivo", 860))))
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    """
                    INSERT INTO credit_scores (cycle_id, member_role, serasa, spc, positivo)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(cycle_id, member_role) DO UPDATE SET
                      serasa=excluded.serasa, spc=excluded.spc, positivo=excluded.positivo
                    """,
                    (cid, role, serasa, spc, pos),
                )
            self._send_json({"ok": True})
            return

        if path == "/api/import-statement":
            role = str(payload.get("memberRole", "tony"))
            inst = str(payload.get("institutionCode", "NU")).upper()
            fmt = str(payload.get("format", "CSV")).upper()
            content = str(payload.get("content", ""))
            if role not in ALLOWED_ROLES_BY_INST.get(inst, set()):
                self._send_json({"error": f"La entidad {inst} no pertenece a '{role}'."}, 400)
                return
            try:
                parsed_rows = parse_uploaded_statement(fmt, content, inst, role)
            except Exception as exc:
                self._send_json({"error": str(exc)}, 400)
                return

            imported = 0
            skipped = 0
            with sqlite3.connect(DB_PATH) as conn:
                for r in parsed_rows:
                    cur = conn.execute(
                        """
                        INSERT OR IGNORE INTO imported_transactions
                        (id, cycle_id, tx_date, member_role, institution_code, description_raw, description_clean, category_slug, amount_cents)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            r["id"],
                            r["cycle_id"],
                            r["tx_date"],
                            r["member_role"],
                            r["institution_code"],
                            r["description_raw"],
                            r["description_clean"],
                            r["category_slug"],
                            r["amount_cents"],
                        ),
                    )
                    if cur.rowcount > 0:
                        imported += 1
                        sig = normalize_raw_sig(r["description_raw"])
                        if sig:
                            conn.execute(
                                "INSERT OR IGNORE INTO description_memory (match_key, description_clean, category_slug) VALUES (?, ?, ?)",
                                (sig, r["description_clean"], r["category_slug"]),
                            )
                    else:
                        skipped += 1
            self._send_json({"ok": True, "importedCount": imported, "skippedDuplicates": skipped})
            return

        self._send_json({"error": "Ruta no encontrada"}, 404)


def main() -> None:
    parser = argparse.ArgumentParser(description="Servidor local instantáneo Domus — Open Finance Brasil")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4321)
    args = parser.parse_args()

    init_sqlite_vault()
    server = ThreadingHTTPServer((args.host, args.port), DomusInstantHandler)
    print(f"Domus (Tony & Loli) activo en http://{args.host}:{args.port} (SQLite: {DB_PATH})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    main()
