# Domus — Finanzas Personales Compartidas & Open Finance Brasil (Tony y Loli)

Aplicación fintech de finanzas compartidas en pareja (**Ambos | Tony | Loli**) compatible con la jerarquía de **Open Finance Brasil** (`Titular → Institución → Cuenta / Tarjeta / Ahorro`), con estética limpia mobile-first de degradados abiertos sobre obsidiana (`#050608`), barras apiladas de crédito por banco y pasteles estilo **HomeBank**.

## Dos Modos de Ejecución Inmediata en Linux

### 1. Arranque Instantáneo Local (`0,2 s` · SQLite 3 en vivo)
Ejecuta el servidor interactivo respaldado por `SQLite 3` (`data/domus_vault.sqlite`):

```bash
python3 scripts/instant_server.py
```
Abre `http://127.0.0.1:4321` en el navegador.

### 2. Despliegue Completo `Next.js 15 + TypeScript + Drizzle + Supabase + Vercel`
```bash
./setup-node-and-run.sh
```

## Verificación Matemática en Motor V8 y Suite E2E

```bash
python3 scripts/verify_core_v8.py
python3 scripts/e2e_verify.py
```

## Arquitectura de Pantallas

1. **Pantalla 1 — Resumen Principal (`/`):** Selector rápido `Ambos | Tony | Loli`. Responde al instante liquidez total, saldo en cuentas activas de Tony y Loli, ahorros individuales/conjuntos, resumen de tarjetas de crédito y **Barras Apiladas de Crédito por Banco** (1. A pagar este mes, 2. A pagar próximos meses, 3. Crédito disponible, más estado vacío en gris `"Sin crédito"`).
2. **Pantalla 2 — Historial de Compras y Movimientos (`/credito`):** Feed cronológico unificado con filtros combinables por titular (`Ambos | Tony | Loli`), jerarquía Open Finance Brasil (`Institución → Cuenta PIX/Débito o Tarjeta de Crédito`), mes/período, buscador de establecimiento y edición en 1 clic con memoria automática de descripciones.
3. **Pantalla 3 — Proyección de Facturas 12M (`/economico`):** Compromisos futuros de cuotas (*parcelas*) mes a mes separados entre Tony y Loli y detalle de compras parceladas activas.
4. **Pantalla 4 — Distribución de Gastos (`/presupuesto`):** Comparativa individual vs. conjunto por categoría, diagramas de pastel circulares estilo **HomeBank** (*Aluguel de la casa*, *Alquiler de moto*, etc.) y gestión libre de presupuestos.
5. **Pantalla 5 — Evolución del Ahorro (`/patrimonio`):** Crecimiento mensual del ahorro de la pareja (Feb–Dic 2026) y desglose de reservas/inversiones por titular.
6. **Pantalla 6 — Bóveda y Salarios (`/ajustes`):** Configuración libre de salarios variables, importador `OFX/CSV`, reporte `IRPF 31/12` y exportación `CSV / SQLite`.
