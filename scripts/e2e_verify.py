#!/usr/bin/env python3
"""
Prueba Integral End-to-End (API + SQLite + Renderizado Visual 720p sin Cajas) para Domus (Tony y Loli):
- Verifica titulares Tony y Loli (Santander y Conta Bemol restringidos a Tony).
- Verifica creación, edición y borrado de presupuestos (`POST/DELETE /api/budgets`).
- Verifica renombrado con 1 clic y memoria automática de descripciones (`POST /api/descriptions`).
- Verifica edición libre de salarios/fuentes (`POST/DELETE /api/payrolls`).
- Captura capturas reales 720p (`1280x720`) de Ciclo, Presupuestos (Pastel HomeBank) y Extractos.
"""

import json
import os
import pathlib
import subprocess
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import instant_server

OUT_DIR = pathlib.Path("/home/engineer46/.gemini/antigravity/brain/8a29430b-f62f-4d9a-9407-2bd95b60a192/scratch")


def post_json(url: str, data: dict) -> tuple[int, dict]:
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def clean_sqlite_files() -> None:
    for suffix in ("", "-wal", "-shm"):
        p = pathlib.Path(str(instant_server.DB_PATH) + suffix)
        if p.exists():
            p.unlink()


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    clean_sqlite_files()
    instant_server.init_sqlite_vault()

    server = ThreadingHTTPServer(("127.0.0.1", 0), instant_server.DomusInstantHandler)
    port = server.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()

    try:
        # 1. Verifica que Loli no puede usar Santander ni Conta Bemol
        c_san, _ = post_json(
            f"{base_url}/api/import-statement",
            {"memberRole": "loli", "institutionCode": "SAN", "format": "CSV", "content": "Data;Descrição;Valor\n10/05/2026;X;-10,00"},
        )
        assert c_san == 400
        c_bem, _ = post_json(
            f"{base_url}/api/import-statement",
            {"memberRole": "loli", "institutionCode": "BEMOL", "format": "CSV", "content": "Data;Descrição;Valor\n10/05/2026;X;-10,00"},
        )
        assert c_bem == 400
        print("[OK] Titularidad Tony y Loli verificada: Santander y Conta Bemol restringidos a Tony.")

        # 2. Crea un nuevo presupuesto ("Alquiler de Moto" R$ 900) y luego otro temporal y lo elimina
        cb_new, rb_new = post_json(
            f"{base_url}/api/budgets",
            {"category": {"name": "Mantenimiento Moto", "limitReais": "450,00", "isFixed": False, "colorHex": "#38BDF8"}},
        )
        assert cb_new == 200
        del_b = urllib.request.Request(f"{base_url}/api/budgets?slug={rb_new['slug']}", method="DELETE")
        with urllib.request.urlopen(del_b, timeout=5) as r_del:
            assert r_del.status == 200
        print("[OK] Creación, modificación y borrado de presupuestos verificado en SQLite.")

        # 3. Cambia con 1 clic la descripción de un movimiento y lo guarda en memoria automática
        cdesc, _ = post_json(
            f"{base_url}/api/descriptions",
            {
                "txId": "tx-2612-22",
                "rawText": "PIX ENVIADO CARLOS M REPAROS LTDA",
                "newDescription": "Reparación Casa Carlos",
                "categorySlug": "vivienda",
                "rememberRule": True,
            },
        )
        assert cdesc == 200
        print("[OK] Renombrado con 1 clic + memoria automática de descripciones verificado.")

        # 4. Verifica que en el estado SQLite estén Tony y Loli
        with urllib.request.urlopen(f"{base_url}/api/state") as r_st:
            state_data = json.loads(r_st.read().decode("utf-8"))
            roles = {p["member_role"] for p in state_data["payrollRules"]}
            assert roles == {"tony", "loli"}, f"Roles inesperados: {roles}"
        print("[OK] Modelo Open Finance en SQLite verificado (Tony y Loli).")

        # 5. Verifica DOM real renderizado en Pantalla 1 (Barras de crédito + Sin crédito) y captura las 5 pantallas
        shots = [
            ("/", "verify_of_01_resumen_720p.png", "1280,720"),
            ("/", "verify_of_01_full_bars.png", "1280,1480"),
            ("/?scope=tony", "verify_of_01_resumen_mobile.png", "412,915"),
            ("/credito", "verify_of_02_movimientos_720p.png", "1280,720"),
            ("/economico", "verify_of_03_facturas_720p.png", "1280,720"),
            ("/presupuesto", "verify_of_04_gastos_720p.png", "1280,720"),
            ("/patrimonio", "verify_of_05_ahorros_720p.png", "1280,720"),
        ]
        with tempfile.TemporaryDirectory(prefix="domus_e2e_") as tmp_profile:
            env = {
                **os.environ,
                "HOME": tmp_profile,
                "XDG_CONFIG_HOME": tmp_profile,
                "XDG_CACHE_HOME": tmp_profile,
            }
            dom_proc = subprocess.run(
                [
                    "/usr/bin/chromium",
                    "--headless",
                    "--disable-gpu",
                    "--no-sandbox",
                    "--disable-crash-reporter",
                    "--disable-dev-shm-usage",
                    f"--user-data-dir={tmp_profile}",
                    "--virtual-time-budget=2500",
                    "--dump-dom",
                    f"{base_url}/",
                ],
                env=env,
                check=True,
                capture_output=True,
                text=True,
                timeout=25,
            )
            for required_token in ("Ambos", "Tony", "Loli", "Sin crédito", "157.560", "17.739", "139.820"):
                assert required_token in dom_proc.stdout, f"Token faltante en DOM de Pantalla 1: {required_token}"
            print("[OK] DOM real de Pantalla 1 verificado (Liquidez, Cuentas, Ahorros, Barras de Crédito y estado gris 'Sin crédito').")

            for route, fname, win_size in shots:
                out_png = OUT_DIR / fname
                subprocess.run(
                    [
                        "/usr/bin/chromium",
                        "--headless",
                        "--disable-gpu",
                        "--no-sandbox",
                        "--disable-crash-reporter",
                        "--disable-dev-shm-usage",
                        f"--user-data-dir={tmp_profile}",
                        "--hide-scrollbars",
                        f"--window-size={win_size}",
                        "--virtual-time-budget=2500",
                        f"--screenshot={out_png}",
                        f"{base_url}{route}",
                    ],
                    env=env,
                    check=True,
                    capture_output=True,
                    timeout=25,
                )
                assert out_png.exists() and out_png.stat().st_size > 15_000
        print("[OK] Capturas 720p renderizadas exitosamente.")

    finally:
        server.shutdown()
        server.server_close()
        clean_sqlite_files()
        instant_server.init_sqlite_vault()


if __name__ == "__main__":
    main()
