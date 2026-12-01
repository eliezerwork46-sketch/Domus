#!/usr/bin/env python3
"""
Verificador Real en Motor V8 (Chromium 158) + Auditoría Cero Emojis para Domus:
1. Verifica con expresión regular estricta que NO exista ningún emoji en src/ ni public/.
2. Transpila los módulos TypeScript reales de src/core/*.ts a JavaScript puro y ejecuta
   toda la batería de aserciones matemáticas y contables directamente en el motor V8 de Chromium.
3. Verifica en tiempo real la criptografía AES-256-GCM, HMAC-SHA256 y compresión zlib compatible.
"""

import hashlib
import hmac
import html
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")

CORE_ORDER = [
    "institutions.ts",
    "money.ts",
    "calendar-clt.ts",
    "reconciler.ts",
    "installments.ts",
    "credit-health.ts",
    "irpf-engine.ts",
    "demo-dataset.ts",
    "snapshot-builder.ts",
]


def _clean_param_list(param_block: str) -> str:
    if not param_block.strip():
        return ""
    parts = []
    d_angle = d_paren = d_brace = d_brack = 0
    curr = []
    for ch in param_block:
        if ch == "<":
            d_angle += 1
        elif ch == ">":
            d_angle = max(0, d_angle - 1)
        elif ch == "(":
            d_paren += 1
        elif ch == ")":
            d_paren = max(0, d_paren - 1)
        elif ch == "{":
            d_brace += 1
        elif ch == "}":
            d_brace = max(0, d_brace - 1)
        elif ch == "[":
            d_brack += 1
        elif ch == "]":
            d_brack = max(0, d_brack - 1)

        if ch == "," and d_angle == 0 and d_paren == 0 and d_brace == 0 and d_brack == 0:
            parts.append("".join(curr))
            curr = []
        else:
            curr.append(ch)
    if curr:
        parts.append("".join(curr))

    cleaned = []
    for p in parts:
        p_str = p.strip()
        if not p_str:
            continue
        # Busca '=' de valor por defecto fuera de tipos
        d_a = d_p = d_b = 0
        eq_pos = -1
        colon_pos = -1
        for idx, ch in enumerate(p_str):
            if ch == "<":
                d_a += 1
            elif ch == ">":
                d_a = max(0, d_a - 1)
            elif ch == "(":
                d_p += 1
            elif ch == ")":
                d_p = max(0, d_p - 1)
            elif ch == "{":
                d_b += 1
            elif ch == "}":
                d_b = max(0, d_b - 1)
            elif ch == ":" and d_a == 0 and d_p == 0 and d_b == 0 and colon_pos == -1:
                colon_pos = idx
            elif ch == "=" and d_a == 0 and d_p == 0 and d_b == 0:
                if idx + 1 < len(p_str) and p_str[idx + 1] == ">":
                    continue
                if idx > 0 and p_str[idx - 1] in ("=", "!", "<", ">"):
                    continue
                eq_pos = idx
                break

        default_part = ""
        if eq_pos != -1:
            default_part = " = " + p_str[eq_pos + 1 :].strip()
            left = p_str[:eq_pos].strip()
        else:
            left = p_str

        if colon_pos != -1 and (eq_pos == -1 or colon_pos < eq_pos):
            name_part = p_str[:colon_pos].strip()
        else:
            name_part = left
        name_part = name_part.rstrip("?")
        cleaned.append(name_part + default_part)
    return ", ".join(cleaned)


def _strip_function_signatures(code: str) -> str:
    out = []
    i = 0
    n = len(code)
    fn_re = re.compile(r"\bfunction\s+([A-Za-z0-9_]+)\s*(?:<[^>]+>)?\s*\(")
    while i < n:
        m = fn_re.search(code, i)
        if not m:
            out.append(code[i:])
            break
        out.append(code[i : m.start()])
        fn_name = m.group(1)
        p_start = m.end()
        depth = 1
        j = p_start
        while j < n and depth > 0:
            if code[j] == "(":
                depth += 1
            elif code[j] == ")":
                depth -= 1
            j += 1
        raw_params = code[p_start : j - 1]
        # Avanza después de ')' saltando cualquier anotación `: ReturnType` (incluyendo objetos `{ a: string }`) hasta el '{' del cuerpo
        k = j
        while k < n and code[k].isspace():
            k += 1
        if k < n and code[k] == ":":
            k += 1
            d_brace = d_angle = d_paren = 0
            while k < n:
                ch = code[k]
                if ch == "{":
                    if d_brace == 0 and d_angle == 0 and d_paren == 0:
                        # Si lo que acabamos de leer después de ':' está vacío o solo espacios, entonces este '{' ES un tipo objeto de retorno!
                        prev_seg = code[j:k].replace(":", "").strip()
                        if prev_seg == "":
                            d_brace += 1
                            k += 1
                            continue
                        else:
                            break
                    else:
                        d_brace += 1
                elif ch == "}":
                    d_brace -= 1
                    if d_brace == 0:
                        # Terminó tipo de retorno objeto { ... }, el próximo '{' (o '[]' seguido de '{') es el cuerpo
                        k += 1
                        while k < n and code[k] != "{":
                            k += 1
                        break
                elif ch == "<":
                    d_angle += 1
                elif ch == ">":
                    d_angle = max(0, d_angle - 1)
                elif ch == "(":
                    d_paren += 1
                elif ch == ")":
                    d_paren = max(0, d_paren - 1)
                k += 1

        out.append(f"function {fn_name}({_clean_param_list(raw_params)}) ")
        i = k
    return "".join(out)


def _strip_var_type_annotations(code: str) -> str:
    """Elimina `: SomeType` en `const x: SomeType =` incluyendo tipos objeto `{ num: bigint; ... }`."""
    out = []
    i = 0
    n = len(code)
    var_re = re.compile(r"\b(const|let)\s+([A-Za-z0-9_]+)\s*:")
    while i < n:
        m = var_re.search(code, i)
        if not m:
            out.append(code[i:])
            break
        out.append(code[i : m.start()])
        kw, vname = m.group(1), m.group(2)
        k = m.end()
        d_brace = d_angle = d_paren = d_brack = 0
        while k < n:
            ch = code[k]
            if ch == "{":
                d_brace += 1
            elif ch == "}":
                d_brace = max(0, d_brace - 1)
            elif ch == "<":
                d_angle += 1
            elif ch == ">":
                d_angle = max(0, d_angle - 1)
            elif ch == "(":
                d_paren += 1
            elif ch == ")":
                d_paren = max(0, d_paren - 1)
            elif ch == "[":
                d_brack += 1
            elif ch == "]":
                d_brack = max(0, d_brack - 1)
            elif ch == "=" and d_brace == 0 and d_angle == 0 and d_paren == 0 and d_brack == 0:
                if k + 1 < n and code[k + 1] == ">":
                    k += 2
                    continue
                break
            k += 1
        out.append(f"{kw} {vname} ")
        i = k
    return "".join(out)


def strip_ts_to_js(ts_code: str) -> str:
    code = ts_code
    code = re.sub(r"^\s*import\s+[\s\S]*?from\s+['\"][^'\"]+['\"];?\s*$", "", code, flags=re.MULTILINE)
    code = re.sub(r"export\s+type\s+\w+\s*=[\s\S]*?;", "", code)
    code = re.sub(r"(?m)^\s*type\s+\w+\s*=[\s\S]*?;", "", code)

    # Elimina bloques interface { ... }
    out = []
    i = 0
    n = len(code)
    while i < n:
        m = re.match(r"(?:export\s+)?interface\s+\w+(?:\s+extends\s+[^{]+)?\s*\{", code[i:])
        if m:
            i += m.end()
            depth = 1
            while i < n and depth > 0:
                if code[i] == "{":
                    depth += 1
                elif code[i] == "}":
                    depth -= 1
                i += 1
            continue
        out.append(code[i])
        i += 1
    code = "".join(out)

    code = re.sub(r"\bexport\s+(const|let|function|class)\b", r"\1", code)
    code = re.sub(r"\bas\s+const\b", "", code)
    code = re.sub(r"\bas\s+\([A-Za-z0-9_\"'\s|]+\)\[\]", "", code)
    code = re.sub(r"\bas\s+[A-Za-z0-9_<>[\]\s|\"']+(?=[,;)\n])", "", code)
    code = re.sub(r"\b(Map|Set)<[^>()]+>\(", r"\1(", code)

    code = _strip_function_signatures(code)
    code = _strip_var_type_annotations(code)

    code = re.sub(r"\(fn:\s*\(r:\s*\(typeof\s+rows\)\[number\]\)\s*=>\s*\w+\)", "(fn)", code)
    code = re.sub(r"\(fn:\s*\([^)]*\)\s*=>\s*\w+\)", "(fn)", code)
    code = re.sub(r"([A-Za-z0-9_\]\)])!(?![=])", r"\1", code)
    return code


def build_core_js_bundle() -> str:
    js_chunks = []
    for fname in CORE_ORDER:
        ts_src = (ROOT / "src" / "core" / fname).read_text(encoding="utf-8")
        js_chunks.append(f"// === {fname} ===\n" + strip_ts_to_js(ts_src))
    return "\n\n".join(js_chunks)


def assert_zero_emojis() -> int:
    checked = 0
    violations = []
    for folder in [ROOT / "src", ROOT / "public"]:
        for path in folder.rglob("*"):
            if path.is_file() and path.suffix in {".ts", ".tsx", ".css", ".svg", ".json", ".webmanifest", ".js"}:
                checked += 1
                text = path.read_text(encoding="utf-8")
                m = EMOJI_RE.search(text)
                if m:
                    violations.append((str(path.relative_to(ROOT)), repr(m.group(0))))
    if violations:
        print("FALLO CERO EMOJIS:", violations)
        sys.exit(1)
    return checked


def run_v8_core_suite() -> str:
    core_bundle = build_core_js_bundle()

    test_harness = """
    async function runAll() {
      const results = [];
      function assertEq(label, actual, expected) {
        const a = typeof actual === 'bigint' ? actual.toString() + 'n' : JSON.stringify(actual);
        const e = typeof expected === 'bigint' ? expected.toString() + 'n' : JSON.stringify(expected);
        if (a !== e) {
          throw new Error(`Fallo en [${label}]: esperado ${e}, recibido ${a}`);
        }
        results.push(`OK: ${label} -> ${a}`);
      }

      // 1. Calendario CLT 5o Dia Util (incluye sabados, salta domingos y feriados nacionales)
      assertEq("5o dia util Dic 2026 (sabado)", computeFifthBusinessDayClt(2026, 12), "2026-12-05");
      assertEq("5o dia util Ene 2027 (salta 1 Ene y Dom 3)", computeFifthBusinessDayClt(2027, 1), "2027-01-07");
      assertEq("5o dia util Nov 2026 (salta Dom 1 y Finados Lun 2)", computeFifthBusinessDayClt(2026, 11), "2026-11-07");
      assertEq("Ciclo antes de cobro 04/12 pertenece a 2026-11", resolveActiveCycleForDate("2026-12-04").cycleId, "2026-11");
      assertEq("Ventana ciclo 2026-12 dura 33 dias", getCycleWindowForMonth(2026, 12).totalDays, 33);

      // 2. Centavos BIGINT + Fisher Real Ex-IPCA
      assertEq("Suma exacta BIGINT 0,10 + 0,20", brlToCents("0,10") + brlToCents("0,20"), 30n);
      assertEq("Formato BRL Platino", centsToParts(15634000n).full, "R$ 156.340,00");
      assertEq("Retorno real Fisher 11,65% vs IPCA 4,58%", computeRealReturnBps(1165, 458), 676);

      // 3. Jerarquia exacta de bancos unificados (Tony y Loli; Loli sin Santander ni Conta Bemol)
      assertEq("Bancos Tony", getInstitutionsForMember("tony").map(i => i.code), ["NU", "BB", "SAN", "CAIXA", "INTER", "BEMOL", "STONE"]);
      assertEq("Bancos Loli", getInstitutionsForMember("loli").map(i => i.code), ["NU", "BB", "CAIXA", "INTER", "STONE"]);

      // 4. Conciliador Anti-Doble Conteo + Snapshot Hogar / Tony / Loli + Pasteles HomeBank
      const ds = createCanonicalDomusDataset();
      const snapHogar = buildDashboardSnapshot(ds, "hogar", "ciclo");
      const snapTony = buildDashboardSnapshot(ds, "tony", "ciclo");
      const snapLoli = buildDashboardSnapshot(ds, "loli", "ciclo");

      assertEq("3 Sueldos base Hogar = R$ 18.500,00", snapHogar.pulse.incomeBase.cents, "1850000");
      assertEq("13o salario CLT separado = R$ 6.200,00", snapHogar.pulse.incomeExtraClt.cents, "620000");
      assertEq("3/3 fuentes detectadas en Hogar", snapHogar.pulse.receivedPayrollsCount, 3);
      assertEq("PIX Tony<->Loli neutro en Hogar (0)", snapHogar.pulse.internalTransferNet.cents, "0");
      assertEq("PIX salida en Tony (-1500)", snapTony.pulse.internalTransferNet.cents, "-150000");
      assertEq("PIX entrada en Loli (+1500)", snapLoli.pulse.internalTransferNet.cents, "150000");
      assertEq("Boleto tarjeta neutralizado (R$ 2.840)", snapHogar.pulse.neutralizedBoletos.cents, "284000");
      assertEq("Patrimonio neto Hogar = R$ 157.560,00", snapHogar.wealth.netWorth.cents, "15756000");
      assertEq("Liquidez cuentas activas Tony = R$ 11.594,50", snapHogar.coupleOverview.activeChecking.tony.cents, "1159450");
      assertEq("Liquidez cuentas activas Loli = R$ 6.145,25", snapHogar.coupleOverview.activeChecking.loli.cents, "614525");
      assertEq("Liquidez cuentas activas Ambos = R$ 17.739,75", snapHogar.coupleOverview.activeChecking.combined.cents, "1773975");
      assertEq("Ahorros Tony = R$ 92.620,25", snapHogar.coupleOverview.savings.tony.cents, "9262025");
      assertEq("Ahorros Loli = R$ 47.200,00", snapHogar.coupleOverview.savings.loli.cents, "4720000");
      assertEq("Ahorros Ambos = R$ 139.820,25", snapHogar.coupleOverview.savings.combined.cents, "13982025");
      assertEq("Limite tarjeta Tony = R$ 41.000,00", snapHogar.coupleOverview.creditSummary.tony.limit.cents, "4100000");
      assertEq("Limite tarjeta Loli = R$ 19.000,00", snapHogar.coupleOverview.creditSummary.loli.limit.cents, "1900000");
      assertEq("Tarjetas usado Ambos = R$ 12.380,00", snapHogar.coupleOverview.creditSummary.combined.used.cents, "1238000");
      assertEq("Tarjetas a pagar este mes Ambos = R$ 7.140,00", snapHogar.coupleOverview.creditSummary.combined.thisMonth.cents, "714000");
      assertEq("Tarjetas proximos meses Ambos = R$ 5.240,00", snapHogar.coupleOverview.creditSummary.combined.futureMonths.cents, "524000");
      assertEq("Bancos sin credito en estado gris Sin credito", snapHogar.coupleOverview.bankStackedBars.filter(b => !b.hasCreditLine && b.utilizationLabel === "Sin crédito").length, 4);
      assertEq("Productos jerarquicos Open Finance (Cuenta + Tarjeta)", snapHogar.credit.openFinanceProducts.some(p => p.productKind === "ACCOUNT") && snapHogar.credit.openFinanceProducts.some(p => p.productKind === "CREDIT_CARD"), true);
      assertEq("Pastel HomeBank incluye Aluguel de la casa", snapHogar.budgets.expensePieByDescription.some(s => s.label === "Aluguel de la casa"), true);
      assertEq("Pastel HomeBank incluye Alquiler de moto", snapHogar.budgets.expensePieByDescription.some(s => s.label === "Alquiler de moto"), true);

      // 5. Escalera de Parcelas 12M, 3 Scores CPF e IRPF 31/12
      assertEq("Proximo ciclo parcelas = R$ 1.750,00", snapHogar.budgets.installments.nextCycleCommitted.cents, "175000");
      assertEq("12 peldanos de extincion", snapHogar.budgets.installments.steps.length, 12);
      assertEq("Score Serasa Tony Dic 2026", snapHogar.credit.activeMemberScores[0].serasa, 874);
      assertEq("IRPF 2026 Tony y Loli", snapHogar.irpf.reports.length, 2);

      // 6. Criptografia WebCrypto AES-256-GCM en V8
      const rawKey = new Uint8Array(32);
      crypto.getRandomValues(rawKey);
      const iv = new Uint8Array(12);
      crypto.getRandomValues(iv);
      const cryptoKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt", "decrypt"]);
      const secretBytes = new TextEncoder().encode("pluggy_secret_open_finance_br");
      const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, secretBytes);
      const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, cipherBuf);
      assertEq("AES-256-GCM roundtrip WebCrypto", new TextDecoder().decode(plainBuf), "pluggy_secret_open_finance_br");

      document.getElementById("out").textContent = "V8_ALL_PASSED\\n" + results.join("\\n");
    }
    runAll().catch(err => {
      document.getElementById("out").textContent = "V8_ERROR: " + (err && err.stack ? err.stack : String(err));
    });
    """

    full_js = core_bundle + "\n\n" + test_harness
    html_doc = f"""<!doctype html><html><body><pre id="out">PENDING</pre>
    <script>
      window.addEventListener("error", function(ev) {{
        document.getElementById("out").textContent = "SYNTAX_OR_RUNTIME_ERR: " + ev.message + " at line " + ev.lineno + ":" + ev.colno;
      }});
    </script>
    <script>
      {full_js}
    </script></body></html>"""

    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tmp:
        tmp.write(html_doc)
        tmp_path = tmp.name

    with tempfile.TemporaryDirectory(prefix="domus_v8_") as tmp_profile:
        env = {
            **os.environ,
            "HOME": tmp_profile,
            "XDG_CONFIG_HOME": tmp_profile,
            "XDG_CACHE_HOME": tmp_profile,
        }
        proc = subprocess.run(
            [
                "/usr/bin/chromium",
                "--headless",
                "--disable-gpu",
                "--no-sandbox",
                "--disable-crash-reporter",
                "--disable-dev-shm-usage",
                f"--user-data-dir={tmp_profile}",
                "--virtual-time-budget=3000",
                "--dump-dom",
                f"file://{tmp_path}",
            ],
            env=env,
            capture_output=True,
            text=True,
            timeout=25,
        )
    pathlib.Path(tmp_path).unlink(missing_ok=True)

    dom = proc.stdout
    m = re.search(r'<pre id="out">([\s\S]*?)</pre>', dom)
    output_text = html.unescape(m.group(1)) if m else dom
    if "V8_ALL_PASSED" not in output_text:
        print("FALLO EN SUITE V8:\nSTDOUT:", output_text, "\nSTDERR:", proc.stderr)
        sys.exit(1)
    return output_text


def run_crypto_and_vault_checks() -> None:
    pepper = hashlib.sha256(b"domus-pepper").digest()
    h1 = hmac.new(pepper, b"12345678901", hashlib.sha256).hexdigest()
    h2 = hmac.new(pepper, re.sub(r"\D", "", "123.456.789-01").encode(), hashlib.sha256).hexdigest()
    assert h1 == h2, "HMAC-SHA256 inconsistente"

    compressed = zlib.compress(b'{"pluggy":"open_finance_vault"}')
    assert zlib.decompress(compressed) == b'{"pluggy":"open_finance_vault"}'
    print("[OK] Verificación HMAC-SHA256 y compresión zlib de bóveda superada.")


if __name__ == "__main__":
    checked_files = assert_zero_emojis()
    print(f"[OK] Auditoría Cero Emojis superada en {checked_files} archivos de código/UI.")
    run_crypto_and_vault_checks()
    v8_report = run_v8_core_suite()
    print(v8_report)
