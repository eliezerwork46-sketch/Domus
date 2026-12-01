#!/usr/bin/env python3
"""
Generador determinista de la identidad vectorial de Domus.

Toda la geometría se define aquí sobre cuadrículas enteras, para que el logo
pueda regenerarse exactamente igual (y auditarse) en lugar de dibujarse a mano.

  Isotipo  -> cuadrícula de 64 u (módulo 4 u = 1 px a 16 px de favicon)
  Logotipo -> monolínea, trazo 10 u, altura x 48 u, ascendente 80 u
  Imagotipo -> isotipo escalado a la altura del ascendente (80 u)

Uso:  python3 brand/source/build_brand.py
"""

import math
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent

# ---------------------------------------------------------------- Paleta
CIPRES_700 = "#24493A"   # Verde Ciprés: acento primario
CARBON_900 = "#22201D"   # Tinta (texto principal en modo claro)
PAPEL_50 = "#FAF8F4"     # Papel (texto principal en modo oscuro)
CARBON_1000 = "#0F0E0D"  # Fondo modo oscuro

# ---------------------------------------------------------------- Isotipo
# "La Columna y la Bóveda": 2 primitivas sobre cuadrícula de 64 u.
#   1. Columna  : rectángulo x 8–20, y 8–56   (12 u = 3 px a 16 px)
#   2. Bóveda   : medio disco, radio 24, centro (32, 32), con un tramo recto
#                 de 4 u (x 28–32) que lo convierte en el cuenco de una "D".
#   Umbral      : espacio negativo x 20–28 (8 u = 2 px a 16 px), la "puerta".
ISO_GRID = 64


def iso_shapes(fill: str, scale: float = 1.0, dx: float = 0.0, dy: float = 0.0, origin: float = 8.0) -> str:
    """
    "El Pórtico": 3 primitivas sobre cuadrícula de 64 u (todas en múltiplos de 4 u).
      1. Muro     : rectángulo x 8–32, y 8–56
      2. Ábside   : semicírculo r 24, centro (32, 32)   -> juntos forman la "D"
      3. Vano     : rectángulo negativo x 20–28, y 24–56 (la puerta, 8 u = 2 px a 16 px)
    El vano deja una jamba de 12 u a la izquierda y un dintel de 16 u arriba.
    Con origin=8 se recorta el margen interno de 8 u (uso dentro del imagotipo).
    """
    def X(v):
        return fmt((v - origin) * scale + dx)

    def Y(v):
        return fmt((v - origin) * scale + dy)

    r = fmt(24 * scale)
    d = (
        f"M{X(8)} {Y(8)}H{X(32)}A{r} {r} 0 0 1 {X(32)} {Y(56)}H{X(8)}Z"
        f"M{X(20)} {Y(24)}V{Y(56)}H{X(28)}V{Y(24)}Z"
    )
    return f'<path d="{d}" fill="{fill}" fill-rule="evenodd"/>'


def fmt(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


# ---------------------------------------------------------------- Logotipo
# Minúsculas geométricas monolínea. Coordenadas = línea central del trazo.
STROKE = 10
HALF = STROKE / 2
X_TOP = 32          # borde superior de la altura x
BASE = 80           # línea base
OVERSHOOT = 1       # compensación óptica de las formas redondas
R_BOWL = (BASE - X_TOP - STROKE) / 2 + OVERSHOOT  # 20
CY_BOWL = (X_TOP + BASE) / 2                       # 56
R_ARCH = 14

# Espaciado óptico (distancia entre bordes exteriores):
# recto-recto 13, redondo-recto 11, redondo-redondo 9
SB_ROUND_ROUND = 9
SB_ROUND_STRAIGHT = 11
SB_STRAIGHT_STRAIGHT = 13


def glyph_d(x0):
    cx = x0 + HALF + R_BOWL
    stem = cx + R_BOWL
    d = (
        f"M{fmt(cx - R_BOWL)} {fmt(CY_BOWL)}"
        f"A{fmt(R_BOWL)} {fmt(R_BOWL)} 0 1 1 {fmt(cx + R_BOWL)} {fmt(CY_BOWL)}"
        f"A{fmt(R_BOWL)} {fmt(R_BOWL)} 0 1 1 {fmt(cx - R_BOWL)} {fmt(CY_BOWL)}Z"
        f"M{fmt(stem)} 0V{fmt(BASE)}"
    )
    return d, stem + HALF


def glyph_o(x0):
    cx = x0 + HALF + R_BOWL
    d = (
        f"M{fmt(cx - R_BOWL)} {fmt(CY_BOWL)}"
        f"A{fmt(R_BOWL)} {fmt(R_BOWL)} 0 1 1 {fmt(cx + R_BOWL)} {fmt(CY_BOWL)}"
        f"A{fmt(R_BOWL)} {fmt(R_BOWL)} 0 1 1 {fmt(cx - R_BOWL)} {fmt(CY_BOWL)}Z"
    )
    return d, cx + R_BOWL + HALF


def glyph_m(x0):
    s1 = x0 + HALF
    s2 = s1 + 2 * R_ARCH
    s3 = s2 + 2 * R_ARCH
    cy = X_TOP + HALF + R_ARCH  # centro de los arcos
    d = (
        f"M{fmt(s1)} {fmt(X_TOP)}V{fmt(BASE)}"
        f"M{fmt(s1)} {fmt(cy)}A{R_ARCH} {R_ARCH} 0 0 1 {fmt(s2)} {fmt(cy)}V{fmt(BASE)}"
        f"M{fmt(s2)} {fmt(cy)}A{R_ARCH} {R_ARCH} 0 0 1 {fmt(s3)} {fmt(cy)}V{fmt(BASE)}"
    )
    return d, s3 + HALF


def glyph_u(x0):
    s1 = x0 + HALF
    s2 = s1 + 2 * R_ARCH
    cy = BASE - HALF - R_ARCH
    d = (
        f"M{fmt(s1)} {fmt(X_TOP)}V{fmt(cy)}"
        f"A{R_ARCH} {R_ARCH} 0 0 0 {fmt(s2)} {fmt(cy)}"
        f"M{fmt(s2)} {fmt(X_TOP)}V{fmt(BASE)}"
    )
    return d, s2 + HALF


def glyph_s(x0):
    rx = 15.0
    top = X_TOP + HALF - OVERSHOOT / 2
    bot = BASE - HALF + OVERSHOOT / 2
    ry = (bot - top) / 4
    cx = x0 + HALF + rx
    cy1 = top + ry
    cy2 = bot - ry
    mid = cy1 + ry
    t = math.radians(32)
    start = (cx + rx * math.cos(t), cy1 - ry * math.sin(t))
    end = (cx - rx * math.cos(t), cy2 + ry * math.sin(t))
    d = (
        f"M{fmt(start[0])} {fmt(start[1])}"
        f"A{fmt(rx)} {fmt(ry)} 0 1 0 {fmt(cx)} {fmt(mid)}"
        f"A{fmt(rx)} {fmt(ry)} 0 1 1 {fmt(end[0])} {fmt(end[1])}"
    )
    return d, cx + rx + HALF


def build_wordmark(x_start: float = 0.0):
    parts = []
    x = x_start
    d, x = glyph_d(x); parts.append(d)
    x += SB_ROUND_ROUND
    d, x = glyph_o(x); parts.append(d)
    x += SB_ROUND_STRAIGHT
    d, x = glyph_m(x); parts.append(d)
    x += SB_STRAIGHT_STRAIGHT
    d, x = glyph_u(x); parts.append(d)
    x += SB_ROUND_STRAIGHT
    d, x = glyph_s(x); parts.append(d)
    return "".join(parts), x


def wordmark_path(color: str, x_start: float = 0.0):
    d, x_end = build_wordmark(x_start)
    path = (
        f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{STROKE}" '
        f'stroke-linecap="butt" stroke-linejoin="miter"/>'
    )
    return path, x_end


# ---------------------------------------------------------------- Escritura
def svg(view_w, view_h, body, title, min_x=0, min_y=0):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{fmt(min_x)} {fmt(min_y)} {fmt(view_w)} {fmt(view_h)}" '
        f'role="img" aria-label="{title}">\n'
        f"  <title>{title}</title>\n"
        f"  {body}\n"
        f"</svg>\n"
    )


def write(name, content):
    (OUT / name).write_text(content, encoding="utf-8")
    print("escrito", name)


def main():
    variants = {
        "": (CIPRES_700, CARBON_900),        # color de marca
        "-dark": (CARBON_900, CARBON_900),   # tinta oscura -> fondos claros
        "-light": (PAPEL_50, PAPEL_50),      # tinta clara  -> fondos oscuros
    }

    for suffix, (sym_color, word_color) in variants.items():
        # Isotipo: cuadrícula completa 64 u con 8 u de margen de seguridad interno
        write(
            f"isotipo{suffix}.svg",
            svg(ISO_GRID, ISO_GRID, iso_shapes(sym_color, origin=0), "Domus"),
        )

        # Logotipo
        path, x_end = wordmark_path(word_color)
        write(
            f"logotipo{suffix}.svg",
            svg(x_end + 2, BASE + 4, path, "Domus", min_x=-1, min_y=-2),
        )

        # Imagotipo: isotipo escalado a 80 u (ascendente) + espacio 32 u + palabra
        iso_scale = BASE / 48
        gap = 32
        iso_w = 48 * iso_scale
        sym = iso_shapes(sym_color, scale=iso_scale, origin=8)
        word, x_end = wordmark_path(word_color, x_start=iso_w + gap)
        write(
            f"imagotipo{suffix}.svg",
            svg(x_end + 2, BASE + 4, sym + "\n  " + word, "Domus", min_x=-1, min_y=-2),
        )

    # Ícono de app (512): placa Ciprés + isotipo en papel. Superficie plana, sin degradados.
    app_body = (
        f'<rect width="64" height="64" rx="14" fill="{CIPRES_700}"/>\n  '
        + iso_shapes(PAPEL_50, scale=0.75, dx=14, dy=14, origin=8)
    )
    write("app-icon.svg", svg(64, 64, app_body, "Domus"))

    # Favicon: misma geometría, píxel-alineada a 16 px.
    write("favicon.svg", svg(64, 64, iso_shapes(CIPRES_700, origin=0), "Domus"))


if __name__ == "__main__":
    main()
