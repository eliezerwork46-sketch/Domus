# Domus — Sistema de Diseño

> Minimalismo suizo de alta precisión y calidez editorial. Fuente única de verdad en [`tokens.css`](./tokens.css).

---

## 1. Tokens estrictos

### 1.1 Tipografía
- **Familia única:** `Inter` (cargada vía `next/font/google` como `--font-inter`, con fallback del sistema en `--ds-font-sans`).
- **Regla obligatoria de cifras:** Toda cifra monetaria, porcentaje, fecha y columna numérica **debe** usar `font-variant-numeric: tabular-nums` (clase `.ds-num`, etiqueta `<time>`, atributo `data-numeric` o el componente `MetricValue`).
- **Escala tipográfica cerrada (5 roles):**

| Rol | Clase / Token | Tamaño / Línea | Peso | Tracking | Uso |
|---|---|---|---|---|---|
| **Display Balance** | `.ds-display` | `40px / 44px` (`32px / 36px` móvil) | `600` | `-0.025em` | Saldo principal o patrimonio total |
| **Section Title** | `.ds-title` | `17px / 24px` | `600` | `-0.011em` | Encabezados de tarjeta o sección |
| **Body** | `.ds-body` | `14px / 20px` | `400` | `-0.006em` | Texto general, celdas de tabla, inputs |
| **Label** | `.ds-label` | `13px / 16px` | `500` | `0` | Etiquetas de campo, botones, deltas |
| **Micro / Caption** | `.ds-caption` | `11px / 16px` | `500` | `0.04em` | Cabeceras de tabla, badges, metadata (`uppercase`) |

### 1.2 Superficies y Color

#### Modo Oscuro (por defecto, `[data-theme="dark"]`)
Prohibido el negro puro (`#000000`). La jerarquía se comunica aclarando progresivamente la capa de carbón cálido y usando bordes de `1px` (`rgba(255,255,255,0.08)`), nunca con sombras pesadas.

| Capa | Token | Valor | Uso |
|---|---|---|---|
| Fondo | `--ds-bg` | `#0F0E0D` | Lienzo principal |
| Superficie 1 | `--ds-surface-1` | `#171614` | Tarjetas |
| Superficie 2 | `--ds-surface-2` | `#1F1D1A` | Inputs, hover de filas, popovers |
| Superficie 3 | `--ds-surface-3` | `#282521` | Estado activo / seleccionado |
| Borde sutil | `--ds-border` | `rgba(255,255,255,0.08)` | Contornos de tarjeta y divisores `1px` |
| Borde fuerte | `--ds-border-strong` | `rgba(255,255,255,0.14)` | Botones secundarios y hover de inputs |

#### Modo Claro (`[data-theme="light"]`)
Fondo hueso cálido con superficies blanco puro y bordes finos de piedra:

| Capa | Token | Valor | Uso |
|---|---|---|---|
| Fondo | `--ds-bg` | `#FAF8F4` | Lienzo principal |
| Superficie 1 | `--ds-surface-1` | `#FFFFFF` | Tarjetas |
| Superficie 2 | `--ds-surface-2` | `#F2EFE9` | Inputs y hover de filas |
| Superficie 3 | `--ds-surface-3` | `#E6E1D8` | Estado seleccionado |
| Borde sutil | `--ds-border` | `#E6E1D8` | Contornos de tarjeta y divisores `1px` |
| Borde fuerte | `--ds-border-strong` | `#D3CCC0` | Botones secundarios y hover de inputs |

#### Acento y Semántica Financiera (WCAG AA >= 4.5:1)
- **Acento de marca (Verde Ciprés):** `#24493A` en modo claro (`9,48:1`), `#8DB5A0` en modo oscuro (`7,96:1`). Reservado para la acción primaria y marca; nunca colorea importes.
- **Semántica financiera:** Toda variación positiva, negativa o alerta **debe** ir acompañada de signo explícito (`+` / `−`) o flecha direccional (`↗` / `↘`), nunca solo de color:
  - **Positivo:** `#2D6359` (claro) / `#7DB8AD` (oscuro)
  - **Negativo:** `#A1442F` (claro) / `#E49784` (oscuro)
  - **Alerta:** `#86591A` (claro) / `#D8AE6B` (oscuro)

### 1.3 Espaciado y Radii
- **Espaciado estricto (múltiplos de `4px`):** `4px` (`--ds-space-1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `24px` (`6`), `32px` (`8`).
- **Radii consistentes:**
  - `12px` (`--ds-radius-card`): tarjetas.
  - `8px` (`--ds-radius-control`): botones e inputs.
  - `4px` (`--ds-radius-inline`): barras de progreso e indicadores compactos.
  - `9999px` (`--ds-radius-pill`): exclusivamente para badges/pills pequeñas.

### 1.4 Iconografía
- **Librería única:** `Lucide` (`lucide-react`) con trazo uniforme `strokeWidth={1.5}` (`--ds-icon-stroke: 1.5`), tamaños `16px` en controles y `20px` en navegación.

---

## 2. Reglas NEGATIVAS (Prohibiciones "Anti-AI Slop")

Estas reglas son inquebrantables en cualquier pantalla o componente de Domus:

1. **PROHIBIDO** usar degradados violeta, azul o neón en fondos, botones o encabezados.
2. **PROHIBIDO** abusar del glassmorphism (`backdrop-blur`) o bordes brillantes (*glow*).
3. **PROHIBIDO** encerrar cada elemento en una tarjeta separada; agrupa información relacionada mediante espaciado negativo (`16px`/`24px`) y líneas divisoras sutiles de `1px` (`CardSection`).
4. **PROHIBIDO** usar emojis como iconos de interfaz.
5. **PROHIBIDO** usar animaciones rebotantes o decorativas; toda transición debe ser rápida (`150ms–200ms`, `cubic-bezier(0, 0, 0.2, 1)`) y estrictamente funcional.
6. **PROHIBIDO** usar textos genéricos de relleno tipo *"Bienvenido de nuevo, ¡gestiona tus finanzas hoy!"*. Ve directo al dato útil.

---

## 3. Componentes Primitivos

Implementados en [`src/components/primitives/`](./src/components/primitives/index.ts) junto con [`primitives.css`](./src/components/primitives/primitives.css):

| Componente | Archivo | Responsabilidad y variantes |
|---|---|---|
| `Button` | [`Button.tsx`](./src/components/primitives/Button.tsx) | Variantes `primary \| secondary \| ghost \| danger`; tamaños `sm` (`32px`) y `md` (`40px`); `iconOnly`, `fullWidth`, `loading`. |
| `Card`, `CardHeader`, `CardSection` | [`Card.tsx`](./src/components/primitives/Card.tsx) | Superficie elevada `1px` con radio `12px`; `padding="default \| compact \| none"`. `CardSection` separa bloques internos con divisores de `1px` sin anidar tarjetas. |
| `Badge` | [`Badge.tsx`](./src/components/primitives/Badge.tsx) | Pill `9999px` de `20px` de alto; tonos `neutral \| accent \| positive \| negative \| warning`, punto opcional o icono de `12px`. |
| `MetricValue` | [`MetricValue.tsx`](./src/components/primitives/MetricValue.tsx) | Renderiza centavos `BIGINT` (`centsToParts`), `parts` o texto libre con `tabular-nums` obligatorio; tamaños `display \| title \| body` y `delta` con flecha direccional + signo. |
| `Input` | [`Input.tsx`](./src/components/primitives/Input.tsx) | Campo de `40px` en `--ds-surface-2` con `label`, `hint`, `error`, `prefix`/`suffix` y modo `numeric` alineado a la derecha con `tabular-nums`. |
| `Table`, `TableRow`, `TableCell` | [`TableRow.tsx`](./src/components/primitives/TableRow.tsx) | Filas separadas por `1px` (`header`, `interactive`, `selected`) y celdas con `numeric` (`tabular-nums`), `muted` y `subtitle`. |
