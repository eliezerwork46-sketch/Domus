# Domus — Identidad de Marca

> Arquitectura financiera. Calma doméstica.

---

## 1. Concepto

**Domus** es la casa romana: no un edificio cualquiera, sino el lugar donde se guarda lo que importa. La marca traslada esa idea al dinero de una familia: **estructura, orden y resguardo**, sin la frialdad de un banco ni la ansiedad de una app cripto.

Tres ideas guían cada decisión:

| Principio | Qué significa en la práctica |
|---|---|
| **Precisión suiza** | Cuadrícula estricta, cifras exactas, nada decorativo que no cumpla una función. |
| **Calidez editorial** | Papel en vez de blanco puro, carbón en vez de negro puro, tipografía con ritmo de libro. |
| **Autoridad silenciosa** | Un solo color de acento, usado con moderación. La seguridad se transmite con calma, no con alarmas. |

### El símbolo: «El Pórtico»

Una **«D» maciza** construida con dos primitivas, un muro rectangular y un ábside semicircular, en la que se recorta un **vano de puerta** (tercera primitiva, en negativo).

- Se lee como la inicial **D**.
- Se lee como una **fachada**: muro, dintel y puerta. Es arquitectura, no el dibujo infantil de una casa.
- La puerta es **el umbral**: lo que está dentro está resguardado.

---

## 2. Tono de voz

Domus habla como un buen asesor que además es de la familia: **directo, sereno y humano.**

| Hacemos | Evitamos |
|---|---|
| «Este mes te quedan `R$ 2.340` para gastar con tranquilidad.» | «Su saldo disponible proyectado es de `R$ 2.340`.» |
| «La factura de Nubank cierra el día 12.» | «Atención: vencimiento próximo detectado.» |
| «Gastaste un 18 % menos en mercado que en octubre.» | «¡Increíble! ¡Ahorraste muchísimo!» |
| «No pudimos conectar con Santander. Vuelve a intentarlo en unos minutos.» | «Error 503: fallo en la sincronización del agregador.» |

**Reglas**

1. **Frases cortas, verbos activos.** Una idea por frase.
2. **Cifras antes que adjetivos.** «`R$ 540` menos» vale más que «mucho menos».
3. **Sin jerga innecesaria.** Si existe una palabra cotidiana, se usa esa (*factura*, no *fatura consolidada*; *cuotas*, no *parcelamento*, salvo en contexto legal).
4. **Sin alarmismo.** El rojo y las exclamaciones se reservan para lo que de verdad lo requiere.
5. **Sin emojis** en la interfaz ni en las comunicaciones de marca.
6. **Tuteo cálido** y uso de los nombres de las personas («Tony», «Loli»), nunca «usuario».

---

## 3. Paleta

### 3.1 Primario — Verde Ciprés `#24493A`

**Por qué verde ciprés y no azul pizarra o terracota:**

- **Atemporal.** Es el verde de la encuadernación en tela, el *British Racing Green*, la pátina del bronce y el ciprés de los atrios mediterráneos. No pertenece a ninguna década.
- **Diferenciador.** El azul pizarra es el color por defecto de la banca corporativa (justo la frialdad que queremos evitar). La terracota es cálida y muy arquitectónica, pero en una app financiera choca con el rojo semántico de las pérdidas.
- **Significado correcto.** El verde profundo transmite crecimiento lento y patrimonio, no la especulación del verde neón.
- **Contraste.** Sobre papel alcanza **9,48 : 1** (AAA), y el papel sobre ciprés también.

> **Regla de oro:** el Ciprés es la marca, no un dato. Nunca colorea importes positivos (para eso existe el semántico *Positivo*, de matiz azulado y distinguible).

| Token | Hex | Uso |
|---|---|---|
| `cipres-50` | `#EEF4F0` | Fondos de selección suaves (modo claro) |
| `cipres-100` | `#D6E5DC` | Hover suave, chips |
| `cipres-200` | `#B1CDBD` | Bordes de foco (modo claro) |
| `cipres-300` | `#8DB5A0` | **Acento en modo oscuro** (7,96 : 1 sobre `carbon-950`) |
| `cipres-400` | `#62927A` | Ilustración, gráficos |
| `cipres-500` | `#41745B` | Gráficos, estados activos |
| `cipres-600` | `#2F5C49` | Hover del primario (7,20 : 1 sobre papel) |
| **`cipres-700`** | **`#24493A`** | **Color de marca.** Botón primario, isotipo, enlaces |
| `cipres-800` | `#1B382D` | Pulsado (*pressed*) |
| `cipres-900` | `#122820` | Placas oscuras de marca |

### 3.2 Neutros — Piedra (claro) y Carbón (oscuro)

Una única escala con **tinte cálido constante** (matiz ≈ 38°, saturación muy baja). El modo claro evoca papel y piedra caliza; el modo oscuro, carbón y pizarra húmeda. Nunca se usa `#FFFFFF` ni `#000000` como superficie.

| Token | Hex | Modo claro | Modo oscuro |
|---|---|---|---|
| `piedra-50` · Papel | `#FAF8F4` | Fondo de la app | Texto principal (`#F4F1EB` si se desea menos brillo) |
| `piedra-100` | `#F2EFE9` | Superficie secundaria | — |
| `piedra-200` | `#E6E1D8` | Divisores, bordes sutiles | — |
| `piedra-300` | `#D3CCC0` | Bordes de campos | — |
| `piedra-400` | `#A8A196` | Iconos inactivos | Texto secundario (7,06 : 1) |
| `piedra-500` | `#857F75` | Solo decorativo (no texto) | Texto terciario / *placeholder* (4,56 : 1) |
| `piedra-600` | `#66615A` | Texto secundario (5,78 : 1) | — |
| `piedra-700` | `#4A4640` | Texto de apoyo fuerte | — |
| `carbon-800` | `#2E2B27` | — | Bordes, divisores |
| `carbon-900` | `#22201D` · Tinta | **Texto principal** (15,32 : 1) | Superficie elevada (`#1F1D1A`) |
| `carbon-950` | `#171614` | — | Superficie (tarjetas) |
| `carbon-1000` | `#0F0E0D` | — | **Fondo de la app** |

### 3.3 Semánticos desaturados

Todos cumplen **WCAG AA (≥ 4,5 : 1) como texto** sobre su fondo, medidos en el peor caso (`piedra-100` en claro, `carbon-900` en oscuro).

| Rol | Modo claro | Contraste peor caso | Modo oscuro | Contraste peor caso |
|---|---|---|---|---|
| **Positivo** · Agua | `#2D6359` | 6,02 : 1 | `#7DB8AD` | 7,47 : 1 |
| **Negativo** · Óxido | `#A1442F` | 5,41 : 1 | `#E49784` | 7,25 : 1 |
| **Alerta** · Ocre | `#86591A` | 5,29 : 1 | `#D8AE6B` | 8,16 : 1 |

> **Accesibilidad:** el color nunca va solo. Todo importe lleva signo (`+` / `−`) y toda alerta, una etiqueta de texto.

### 3.4 Proporción de uso

```
Neutros (piedra / carbón) ............ ~90 %
Verde Ciprés ......................... ~7 %   (marca, acción principal)
Semánticos ........................... ~3 %   (solo donde aportan información)
```

---

## 4. Sistema de logo

### 4.1 Piezas

| Archivo | Contenido | Uso |
|---|---|---|
| [`isotipo.svg`](./isotipo.svg) | Símbolo en Verde Ciprés | Avatar, firma breve, marca de agua |
| [`logotipo.svg`](./logotipo.svg) | Palabra *domus* en Tinta | Cuando el símbolo ya está presente en la pantalla |
| [`imagotipo.svg`](./imagotipo.svg) | Símbolo + palabra | **Versión principal** |
| [`app-icon.svg`](./app-icon.svg) | Placa Ciprés + símbolo en Papel | Ícono de app (512 px), PWA |
| [`favicon.svg`](./favicon.svg) | Símbolo alineado al píxel | Pestaña del navegador (16 / 32 px) |

**Versiones monocromáticas** (para todas las piezas):

- `*-dark.svg` → **tinta oscura** (`#22201D`), para **fondos claros**.
- `*-light.svg` → **tinta clara** (`#FAF8F4`), para **fondos oscuros**.

### 4.2 Construcción

**Isotipo:** cuadrícula de 64 u con margen interno de 8 u. Todas las coordenadas son múltiplos de 4 u, así que a 16 px **cada borde cae exactamente sobre un píxel** (muro de 3 px, puerta de 2 px).

```
        8      20  28  32            56
   8    ┌──────────────┐ ╮
        │              │   ╲
  24    │      ┌───┐   │    │   Ábside  r = 24
        │      │   │   │    │   centro (32, 32)
        │ Jamba│Vano   │    │
  56    └──────┘   └───┘ ──╯
```

**Logotipo:** minúsculas geométricas monolínea, dibujadas a mano como trazos (no dependen de ninguna fuente).

- Trazo uniforme: **10 u**, terminales rectos.
- Altura x: **48 u**; ascendente de la *d*: **80 u** (proporción 0,6).
- Las formas redondas (*d*, *o*, *s*) **sobresalen 1 u** por arriba y por abajo para compensar la ilusión óptica.
- Espaciado óptico entre letras (borde a borde): redondo-redondo **9 u**, redondo-recto **11 u**, recto-recto **13 u**.
- Nunca en mayúsculas.

**Imagotipo:** el símbolo se escala a la altura del ascendente (80 u), de modo que **su base coincide con la línea base y su techo con el remate de la *d***. La separación entre símbolo y palabra es de **32 u** (= 0,4 × altura del símbolo).

La geometría completa es reproducible con [`source/build_brand.py`](./source/build_brand.py) y puede revisarse en [`source/preview.html`](./source/preview.html).

### 4.3 Espacio de respeto

Alrededor de cualquier pieza se reserva un margen libre igual a **X = la mitad de la altura del isotipo** (en el imagotipo, `X` = 40 u, es decir, la altura del dintel más la jamba). Ningún texto, borde ni imagen puede entrar en esa zona.

### 4.4 Tamaños mínimos

| Pieza | Digital | Impreso |
|---|---|---|
| Isotipo | **16 px** (usa `favicon.svg`) | 5 mm |
| Logotipo | 64 px de ancho | 18 mm |
| Imagotipo | **96 px de ancho** (≈ 20 px de alto) | 25 mm |

### 4.5 Fondos permitidos

- Versión a color sobre `Papel`, `piedra-100` o blanco.
- `*-light.svg` sobre `carbon-1000`, `carbon-950` o `cipres-700`/`900`.
- `*-dark.svg` sobre cualquier neutro claro o fotografía clara y uniforme.

### 4.6 Qué NO hacer

1. No deformar, estirar ni inclinar ninguna pieza.
2. No rotar el símbolo: la puerta siempre apoya en la línea base.
3. No añadir sombras, contornos, brillos, biseles ni degradados.
4. No cambiar los colores fuera de la paleta ni usar el semántico *Positivo* en el logo.
5. No escribir *DOMUS* en mayúsculas ni recomponer la palabra con otra tipografía.
6. No reordenar el imagotipo (símbolo arriba, a la derecha) ni alterar la separación de 32 u.
7. No rellenar la puerta ni añadirle elementos (chimeneas, ventanas, monedas, billetes).
8. No colocar el logo dentro de una caja o pastilla con borde; la placa del ícono de app es la única excepción.
9. No usar la versión a color sobre fondos de bajo contraste o fotografías con mucho detalle.

---

## 5. Tipografía de interfaz (recomendación)

- **Interfaz y cifras:** *Inter* o *Geist*, con números tabulares (`font-variant-numeric: tabular-nums`) para que las columnas de importes se alineen.
- **Titulares editoriales (opcional):** una serif de texto sobria como *Newsreader* o *Source Serif*, en tamaños grandes y con moderación.
- **Importes:** los centavos van a menor tamaño y en tono secundario (`R$ 4.820,50` → los `,50` en `piedra-600`).

---

## 6. Resumen de archivos

```
brand/
├── brand-identity.md
├── isotipo.svg         isotipo-dark.svg     isotipo-light.svg
├── logotipo.svg        logotipo-dark.svg    logotipo-light.svg
├── imagotipo.svg       imagotipo-dark.svg   imagotipo-light.svg
├── app-icon.svg
├── favicon.svg
└── source/
    ├── build_brand.py   (generador geométrico determinista)
    └── preview.html     (prueba visual de 16 px a 512 px, claro y oscuro)
```
