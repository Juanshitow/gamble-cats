# Gamble Cats — Arte y Sonido

> Claude Code dibuja, anima y sonoriza el juego. Este documento es la guía de estilo y el pipeline.
> Regla de oro: **el dueño aprueba el estilo en el Hito 1 antes de producir en cantidad.**
> **Estilo vigente: "art déco felino con neón" (§15)**, aprobado el 2026-12-22. Donde choque con lo anterior, manda §15.

## 1. Dirección de arte
- **Ambiente**: casino de noche, lujoso pero caricaturesco. Terciopelo rojo, fieltro verde, dorados, neón.
- **Gatos**: chibi, tiernos, **no realistas**. Cabeza ≈ 60% del cuerpo, ojos grandes con 1–2 píxeles de
  brillo blanco, mejillas rosadas opcionales, contorno de 1 px en tinta oscura (`ink`), **nunca negro puro**.
- Sombreado con 2–3 tonos por material (rampas de la paleta). Luz desde arriba-izquierda.
- Legibilidad ante todo: cada gato reconocible por su silueta a tamaño 1×.
- Inspiración de sensación: el brillo y la exageración de Balatro, la ternura de Neko Atsume. No copiar sprites ni personajes de nadie.

## 2. Tamaños
| Elemento | Tamaño (px) | Frames |
|---|---|---|
| Mamá gata | 96×96 *(era 64×64; agrandada a pedido del dueño)* | idle 4, click (squash) 3, feliz 6, subir nivel 8 |
| Cojín de Mamá | 116×30 | 1 |
| Gato en tarjeta de revelación | 48×48 | idle 4–12 (respiración/parpadeo + su detalle animado); la reacción al salir es un tween (saltito), no frames; `golden` y `holo` los genera `npm run art` (§11) |
| Gato en Catdex (ícono) | 24×24 | 1 (+ silueta generada automáticamente) |
| Sellos de variante (`stamp_golden`, `stamp_holo`) | 11×11 | 1 (+ silueta) |
| Huevo | 24×30 *(era 16×20)* | idle 2 (brillo), temblor 3, grieta 3 etapas, estallido 4 |
| Grietas del huevo (`egg_crack`) | 24×30, se superpone al huevo | 2 etapas (sirven para todas las rarezas) |
| Huevo gordo (`egg_fat_<rareza>`, en `eggsFat.ts`) | 38×40: el mismo cascarón, panzón y con las patitas en la panza | idle como el normal; su grieta, aura y sombra son `egg_fat_crack`, `egg_fat_aura` y `egg_fat_shadow` |
| Ícono del contador (`egg_fat_icon`) | 16×14, dorado | 1 |
| Pausa (`ui_pause`) | 9×9, dos barritas doradas | 1 (parpadea en el panel "EN PAUSA") |
| Gato por dibujar (`cat_unknown`) | 48×48, blanco con sombras grises (se tiñe de la rareza) | idle 2 |
| Barra de progreso (`ui_bar` + `ui_bar_fill`) | marco 128×12, relleno 122×6 recortado al progreso | relleno: rayas que corren, 4 |
| Ficha Dorada | 16×16 | giro 8 |
| Íconos de mejoras | 16×16 | 1 |
| Monedas/partículas | 4×4 a 8×8 | 2–4 |
| Fondo | 640×360 | capas: pared, cortinas, máquinas al fondo (luces animadas), mesa/fieltro, cojín |
| Paneles UI | 9-slice, esquinas de 6×6 | marco dorado con remaches |

## 3. Paleta oficial (`art/palette.ts`)
Ningún sprite usa colores fuera de esta paleta. Se puede ampliar, pero se documenta aquí.

| Nombre | Hex | Uso |
|---|---|---|
| ink | `#140f1f` | contornos, sombras más oscuras |
| night_1 | `#1d1530` | fondo profundo |
| night_2 | `#2e2147` | fondo, paneles oscuros |
| night_3 | `#4a3a6b` | luces del fondo |
| felt_1 | `#0f3d2e` | fieltro sombra |
| felt_2 | `#17694a` | fieltro base |
| felt_3 | `#2fa36b` | fieltro luz |
| velvet_1 | `#4a0e1f` | terciopelo sombra |
| velvet_2 | `#8c1c32` | terciopelo base |
| velvet_3 | `#d33a4b` | terciopelo luz |
| gold_1 | `#6b4a12` | oro sombra |
| gold_2 | `#b8860b` | oro base |
| gold_3 | `#f2c14e` | oro luz |
| gold_4 | `#fff2a8` | brillo de oro |
| cream | `#f7ead7` | textos claros, pelaje crema |
| white | `#ffffff` | brillos de ojos, destellos |
| grey_1 | `#5a5870` | pelaje gris sombra |
| grey_2 | `#9a98b0` | pelaje gris |
| fur_orange_1 | `#c47a4a` | pelaje naranja sombra |
| fur_orange_2 | `#e8b07a` | pelaje naranja |
| fur_cream | `#f3e1c7` | pelaje crema |
| fur_black | `#3a3340` | pelaje negro (no puro) |
| pink | `#ff9bc0` | narices, mejillas, orejas internas |
| rare_common | `#c8c8d4` | rareza común |
| rare_uncommon | `#7dff6a` | rareza poco común |
| rare_special | `#3ee6ff` | rareza especial |
| rare_epic | `#9b5cff` | rareza épica |
| rare_legendary | `#f2c14e` | rareza legendaria |
| rare_mythic | `#ff4fa3` | rareza mítica |
| neon_orange | `#ff9a3c` | acentos, fuego del combo |
| pastel_blue | `#9fd8ff` | pastel: melena del Gaticornio (Hito 4) |
| pastel_lilac | `#c4a6ff` | pastel: melena del Gaticornio (Hito 4) |
| pastel_mint | `#a6f0c4` | pastel: melena del Gaticornio (Hito 4) |
| velvet_0 | `#2b0a22` | pliegue más hondo del terciopelo |
| gold_0 | `#43261f` | oro en penumbra |
| felt_0 | `#0a2630` | fieltro en penumbra |
| felt_lit | `#22835a` | fieltro entre base y luz |
| plum_1 | `#3b1a4a` | pared bajo neón rosa, escalón 1 |
| plum_2 | `#652a68` | pared bajo neón rosa, escalón 2 |
| plum_3 | `#a3448a` | pared bajo neón rosa, escalón 3 |
| teal_1 | `#173a58` | pared bajo neón celeste, escalón 1 |
| teal_2 | `#22788f` | pared bajo neón celeste, escalón 2 |
| fur_cream_1 | `#e3bfa8` | sombra cálida del pelaje crema |
| fur_cream_0 | `#b58799` | sombra malva del pelaje crema |
| fur_orange_0 | `#8a4545` | sombra honda del pelaje naranja |
| fur_black_1 | `#64577a` | luz del pelaje negro |
| line_warm | `#4b2238` | contorno del lado de la luz |

Rareza Cósmica: ciclo animado por `rare_*` + `white`.

Las 14 últimas (`velvet_0` a `line_warm`) son del rediseño art déco (§15): sombras que cambian de tono y
escalones intermedios para que el neón tiña lo que toca.

Los tres pastel se agregaron en el Hito 4 para que el Gaticornio (pedido especial del dueño) quedara
fiel a su boceto; el rosa y el amarillo pastel de su melena son `pink` y `gold_4`. Úsalos con
moderación: el resto del juego es de colores saturados de casino.

## 4. Pipeline de sprites (cómo dibuja Claude Code)
Los sprites se escriben como **texto** (cada carácter = un color de la paleta) en `art/sprites/*.ts`.
Ventajas: control píxel a píxel, diffs legibles en Git, fácil de iterar por instrucciones.

```ts
// art/sprites/items.ts (resumido)
import { art, defineSprite } from './dsl.ts';
const face = art`
  ..kkkk..
  .klllyk.
  ...
`;
export const coin = defineSprite({
  id: 'coin',
  group: 'objetos',            // sección de la galería
  size: [8, 8],
  legend: { /* solo lo que cambia respecto a STD_LEGEND */ },
  animations: { spin: { fps: 10, loop: true, frames: [face, side, edge, side] } },
});
```
- **Leyenda estándar** (`STD_LEGEND` en `art/sprites/dsl.ts`, cada sprite puede sobrescribirla):
  `.` transparente · `k` ink · `1 2 3` night_1..3 · `G g h` felt_1..3 · `R r t` velvet_1..3 ·
  `U Y y l` gold_1..4 · `C` cream · `w` white · `S s` grey_1..2 · `O o` fur_orange_1..2 · `c` fur_cream ·
  `b` fur_black · `p` pink · `q` rare_common · `x` neon_orange. (Convención: MAYÚSCULA = sombra.)
- **Herramientas del DSL** (todas puras, devuelven filas nuevas):
  `art\`...\`` (bloque de texto → filas) · `symmetric` (dibujar solo la mitad izquierda) · `halfShape`
  (silueta grande desde "dónde empieza cada fila") · `outline` (contorno ink automático de 1 px, sin dobles) ·
  `shade` (sombra/luz en un borde de la silueta) · `recolor` / `recolorMask` (manchas de pelaje, variantes) ·
  `overlay` (`.` deja ver, `_` borra) · `compose` (apilar partes: cola, cuerpo, cabeza…) · `shift`, `mirror`,
  `flipV`, `place`, `crop` · `hold(rows, ms)` (frame con duración propia, p. ej. parpadeo de 140 ms).
- **Formas para dibujos grandes** (Mamá 96×96, huevos, íconos): `blobStarts` (silueta "mochi" de
  superelipse para `halfShape`), `ellipse`, `polygon` (orejas, picos) y `stroke` (trazo grueso: colas,
  cetros). Se rellena con formas, se sombrea con `shade`, se detalla a mano (ojos, boca) y se cierra con
  `outline`. Las curvas salen limpias sin contar píxeles.
- **Animar por partes**: cada sprite grande se arma con `compose` a partir de partes (cola, cuerpo, patitas,
  cabeza, accesorios). Respirar = bajar la cabeza 1 px; parpadear = cambiar el parche de los ojos.
- `npm run art` → `tools/build-sprites.ts` valida (tamaños, caracteres de la leyenda, colores en paleta;
  avisa de píxeles sueltos salvo `allowOrphans`), y genera en `public/assets/generated/`: `atlas.png/json`
  (frames repetidos se guardan una vez), `anims.json` (Phaser), siluetas blancas (`silhouette: true`, se
  tiñen en el juego), fondos, fuentes y `manifest.json` para la galería.
- **Nombres**: frame `<id>/<anim>/<n>` (p. ej. `mom/idle/0`), animación `<id>/<anim>`, silueta
  `<id>/silhouette`. Helpers en `art/assetKeys.ts`.
- **Fondos** (`art/backgrounds/`): 640×360 no se escribe a mano; se dibuja con `PixelCanvas`
  (`rect`, `dither` con tramado Bayer, `ellipse`, `stamp` de piezas del DSL…), que solo acepta colores de la
  paleta. Las posiciones que el juego necesita (centro del escenario, cojín, baranda, tragamonedas) viven en
  `casinoLayout.ts`, compartido con las escenas. Lo animado del fondo (luces) son sprites aparte.
- PNG dibujados a mano en `art/png/` (Aseprite o LibreSprite) entran al mismo atlas. Un `<id>.json` al lado
  define `frameWidth/frameHeight` y `animations` (índices de frame). Se valida que usen solo la paleta.
- **Galería**: `tools/gallery.html` muestra los efectos de sonido (forma de onda y botón ▶ para escucharlos)
  y todos los sprites y animaciones a 1×, 4× y 8× sobre fondo oscuro, sus tiras de frames, siluetas, fondos
  y fuentes. `npm run snap` la captura por partes (`screenshots/gallery-1.png`, `-2`…): Chromium sin
  ventana no dibuja más de ~8192 px de alto en una sola captura.
  Claude Code **mira las capturas** antes de dar por bueno un sprite.

### Checklist de un buen sprite
- [ ] Silueta clara a 1×.  [ ] Contorno de 1 px continuo, sin "dobles" (pixeles en escalera limpios).
- [ ] Sin píxeles huérfanos.  [ ] Brillo en los ojos.  [ ] Máx. 3 tonos por material.
- [ ] La animación idle es sutil (respiración 1 px, parpadeo cada ~3 s, cola).

## 5. Huevos por rareza
Todos comparten la silueta, **con orejitas de gato** (rediseño, §15). Cambia el cascarón y crece el brillo:

| Rareza | Cascarón | Al esperar |
|---|---|---|
| Común | crema atigrado, con la "M" en la frente | un brillo |
| Poco común | crema con huellitas verde neón | un brillo |
| Especial | rayas diagonales celestes y blancas | destello |
| Épico | morado con dos zigzags rosa | un brillo que lo cruza |
| Legendario | oro con rayos déco y un rubí | destello y un brillo que lo cruza |
| Mítico | rosa neón, dos cordones de oro y un corazón | destellos + aura rosa que late |
| Cósmico | noche estrellada, nebulosa y franja de arcoíris | la franja corre + aura arcoíris |

El aura de Mítico y Cósmico es un sprite blanco tramado que el juego tiñe del color de la rareza y late. Las
grietas (`egg_crack`) se superponen a cualquiera: si cambia la silueta, hay que revisarlas.

## 6. Tipografía
Fuente pixel con **soporte para á é í ó ú ü ñ ¡ ¿**. Verificar con una captura de una frase de prueba:
"¡Ñandú pidió más jugo! ¿Qué? — 1.234.567".

**Decisión (Hito 1): fuente bitmap propia `gc_small`** (`art/fonts/gc_small.ts`), dibujada con el DSL.
Motivo: las fuentes TTF en Phaser se dibujan con suavizado (bordes grises, colores fuera de paleta); una
fuente bitmap se ve nítida y controlamos cada letra. Al ser propia no hay licencia de terceros que guardar.
- Mayúsculas 5×7, minúsculas de 4 de ancho (m, v, w, x de 5), **dígitos todos de 5 px** (los contadores no
  "bailan"). Celda de 12 filas: 0–1 tildes de mayúsculas, 3–9 mayúsculas, 5–9 minúsculas, 10–11 descendentes.
  Interlineado 12, espacio de 4 px, 1 px entre letras.
- 116 letras: ASCII imprimible + á é í ó ú ü ñ Á É Í Ó Ú Ü Ñ ¡ ¿ — – · × … °.
- En el juego: `bitmapText(x, y, 'gc_small', texto, 12)` = 1× (24 = 2×). Se tiñe con `setTint(color)`
  (la tinta es blanca) y se le pone `setDropShadow(1, 1, ink)` para leerse sobre cualquier fondo.

## 7. Sonido
### 7.1 Efectos (jsfxr)
Presets en `tools/sfx-presets.ts` → `npm run sfx` los genera en `public/assets/generated/sfx/`.
Lista inicial: `click_pop`, `crit`, `combo_up`, `bar_full`, `egg_drop`, `egg_bounce`, `egg_crack_1..3`,
`reveal_common` … `reveal_cosmic` (cada uno más largo y brillante), `coin`, `coins_many`, `buy`,
`cant_afford`, `level_up`, `chip_appear`, `chip_collect`, `ability_ready`, `slot_spin`, `slot_stop`,
`dice_roll`, `card_flip`, `roulette_tick`, `win_small`, `win_big`, `lose`, `rebirth`.

Reglas del gestor de audio: variación de tono aleatoria ±8% en sonidos repetidos; el tono del pop sube
con el combo; máximo 4 instancias simultáneas del mismo sonido; volumen maestro/música/SFX.

**Cómo están hechos (Hito 3).** jsfxr es un sintetizador de 8 bits: un sonido es una lista de parámetros
(onda, frecuencia, envolvente, barrido…). Cada preset de `tools/sfx-presets.ts` es una o más **capas**
que se mezclan (por ejemplo, la moneda son dos notas cuadradas seguidas: "cling"), escritas con ayudantes
legibles: `hz(784)` o `note('G5')` para el tono y `ms(90)` para la duración, que se traducen a la escala
interna de sfxr. `tools/build-sfx.ts` fija la semilla del ruido de jsfxr (solo dentro de esa herramienta),
así cada corrida da exactamente los mismos `.wav` (16 bits, mono, 44,1 kHz) y git solo ve cambios reales.
También escribe `sfx/manifest.json` (id, descripción, duración) para la galería.

**Cómo llegan al juego (Hito 10).** Pedir 69 `.wav` sueltos (3,2 MB) demoraba el menú. Ahora viajan juntos en `sfx/pack.bin`
(0,5 MB): un índice y cada sonido comprimido en Opus a 96 kbps, el mismo formato que la música (`src/audio/sfxPack.ts`). El juego
lo pide recién cuando terminaron los dibujos y **nada lo espera**: un sonido que todavía no llegó no suena. Si el navegador no
entiende Opus, o al paquete le falta alguno, esos bajan sueltos en `.wav`. En la galería, «▶» es el comprimido y «original» el
`.wav`, para compararlos.

Los 12 del Hito 3: `click_pop`, `bar_full`, `egg_drop`, `egg_bounce`, `egg_crack_1..3`, `reveal_common`,
`reveal_new` (gato nuevo en el Catdex: arpegio brillante con vibrato), `coin`, `coins_many`, `level_up`.

En el juego (`src/audio/sfx.ts`): volumen = maestro × SFX × el de cada uso; el tono del pop sube con el
combo (+2,5% por click de combo, hasta +50%: `comboPitch`); las monedas al llegar
al contador suben de tono una tras otra. El navegador no deja sonar nada antes del primer click: Phaser
desbloquea el audio solo en ese click.

Los 6 del Hito 5: `crit` (zarpazo de ruido + "¡shing!"), `combo_up` (blip que sube; cada escalón de
10 suena más agudo), `buy` ("¡ka-ching!"), `cant_afford` ("bonk-bonk" grave que avisa sin retar),
`ability_use` ("fuuush" + arpegio) y `ability_ready` ("¡ding-ding!" de campanita). Los críticos de la
Patita Mecánica suenan a la mitad de volumen.

### 7.2 Música
Un salón de jazz: contrabajo que camina, piano eléctrico, vibráfono, flauta y escobillas. La eligió el dueño el 2026-12-28 entre esa
y una versión de consola de 8 bits; del Frenesí pidió "algo mucho más frenético y rápido".

Es nuestra de punta a punta: una partitura (`tools/music/score.ts`), instrumentos hechos con fórmulas (`synth.ts`), quién toca qué
(`band.ts`) y la mezcla (`mix.ts`). `npm run music` la toca y la guarda comprimida en `public/assets/generated/music/`.

| Canción | Cómo es | Cuándo suena |
|---|---|---|
| `lounge` | 116 pulsos por minuto, 32 compases | Jugando. En el menú y en la primera página de la intro se oye apagada, desde la calle; al entrar se destapa |
| `chase` | Persecución: la misma banda **al doble** (232), con vientos, tambores y un xilófono que corre. Sube un tono a la mitad | Frenesí, Click Furioso y Hora Feliz, mientras quede uno |
| `baron` | 84, en do menor: el bajo en puntas de pie y un trombón tapado | Cuando habla el Barón, en la intro desde la sombra y al empezar el final |
| `dawn` | 92, el tema del salón en tono mayor, con cuerdas | En el final, cuando entra la mañana (antes, desde «¡BASTA!», silencio), y en el menú de quien ya lo vio |

- **Los cambios caen sobre el pulso** (`src/audio/music.ts`). El Frenesí avisa con un redoble de un compás (medio, si dura menos de
  15 s) que suena encima del salón, y explota justo cuando el salón se calla. Al terminar, el salón sigue desde el compás en que quedó.
- **Sin costura**: cada archivo trae la cola del último acorde, y la vuelta siguiente empieza mientras esa cola se apaga. Las medidas
  están en `src/data/music.ts`; si cambian ahí, hay que volver a generar.
- **Volúmenes**: el salón a −18 LUFS y la persecución a −14,5 (LUFS mide qué tan fuerte lo siente el oído). Con el ajuste de fábrica
  (música al 60%) queda por debajo de los clicks y bastante por debajo de los premios: nunca tapa los efectos.
- Arranca con el primer click (los navegadores no dejan sonar antes) y se calla al cambiar de ventana. Se baja después de que el juego
  ya abrió. Si el navegador no entiende el formato (Ogg Opus), se juega sin música.

### 7.3 Lo que se ve antes y afuera del juego
- **Pantalla de carga** (`art/backgrounds/loading.ts`): el casino a oscuras con su letrero prendido y Mamá dormida. Todo está en el
  mismo lugar que en el escenario, así cuando abre los ojos parece que se encienden las luces. Es HTML, para verse antes que el juego.
- **Ícono, celular y tarjeta para compartir** (`art/backgrounds/brand.ts`): la cara de Mamá redibujada a 32×32, para que se reconozca a
  16, y una escena de 1200×630 con el letrero, Mamá y algunos gatitos.
- **Las imágenes se guardan con paleta** (`tools/lib/png.ts`): 6,1 MB pasaron a 0,8 MB sin cambiar un píxel.

## 8. Estilo aprobado: lo aprendido en el Hito 1
El dueño aprobó el estilo el 2026-12-02 ("este es el estilo"). Capturas en `docs/capturas/hito-1-*.png`.
Esto es lo que funcionó y hay que mantener en todo el arte que venga:

**Composición**
- **Mamá es la protagonista**: 96×96, al centro, bajo el foco de luz. Lo que compita con ella por
  espacio (tienda, Catdex, renacer, mesas) va en **botones de borde que despliegan cajones**, nunca en
  paneles fijos. Las ventanas emergentes (tarjeta de revelación) oscurecen el fondo con un velo liso.
- **Vista frontal** elegida. La vista cenital (`art/backgrounds/casinoTop.ts`, layout `TOP`) queda guardada
  por si la cantidad de huevos no cabe más adelante.
- Todo se dibuja **a su tamaño real** (nada de agrandar sprites ×1,5). Excepción aceptada: el gato de la
  tarjeta de revelación se muestra a 2× como "zoom" de premio.

**Gatos**
- Chibi: cabeza ≈ 55–60% del alto, forma de "mochi" (superelipse más plana abajo, mejillas anchas).
- Ojos grandes oscuros: brillo blanco grande arriba-izquierda, brillo chico abajo-derecha y un reflejo
  violeta (`night_3`) abajo. **Iris de color = aro alrededor de una pupila grande y centrada**; una pupila
  pegada a un lado se lee como la letra "n".
- Pelaje claro sombreado hacia el violeta (`rare_common` → `grey_2`): encaja con la luz nocturna del
  casino. Borde superior con un píxel de luz en las manchas de color.
- Cada gato tiene una idea que se lee desde la silueta (rebanada de pan, visera, corona) y un accesorio
  de casino. Mamá es calicó con moño de terciopelo y medalla con huellita.
- Respirar = bajar la cabeza 1 px; parpadeo de ~140 ms una vez cada ~3 s; click = ojos felices (^ ^).

**Cómo dibujar (flujo que dio buen resultado)**
1. Silueta con formas (`blobStarts`/`ellipse`/`polygon`/`stroke`), dibujando solo la mitad (`symmetric`).
2. Manchas con `recolorMask` (nunca pintan fuera), sombras con `shade` (luz arriba-izquierda).
3. Detalles a mano como texto (ojos, nariz, boca), `outline` al final.
4. Antes de generar, imprimir el frame como texto en la terminal para revisar la forma; después,
   ampliar el PNG del atlas a 5–8× y mirarlo.

**Interfaz y texto**
- Paneles con marco dorado biselado y remaches (9-slice de 18×18), interior `night_2`.
- Texto siempre con `gc_small`, teñido con un color de la paleta y sombra de 1 px en `ink`.
- Nada de transparencias parciales, con **una excepción** aprobada por el dueño (2026-12-23): el velo detrás de las
  ventanas es tinta lisa al 60 % (`dimLayer` en `src/ui/pixel.ts`). El tramado de antes ensuciaba lo que tapaba y
  cambiaba de color cuando la pantalla no agranda el juego en un número entero.

## 9. Efectos visuales (Hito 3)
Sprites en `art/sprites/fx.ts`; el código de cada efecto en `src/fx/`.
- **Partículas**: `fx_heart` y `fx_star` (click a Mamá), `fx_sparkle` (destello de 5×5), `fx_shell`
  (trocitos de cascarón, 3 formas), `fx_puff` (humo grande al abrir y polvo chico al aterrizar),
  `fx_confetti` y `fx_ring` (anillo que se expande al abrir un huevo). `ui_bar_shine` es el brillo que
  recorre la barra; `icon_settings` y `ui_toggle` son del cajón de ajustes.
- `fx_sparkle`, `fx_shell` y `fx_ring` son **blancos** (el cascarón, con un tono de sombra) y se tiñen en
  el juego: cascarón, destellos y anillo toman el color de la rareza del huevo.
- Sin transparencias parciales tampoco aquí: las partículas no se desvanecen, **se encogen** al final de
  su vida; el humo se "disuelve" con tramado en sus últimos frames.
- Topes (regla de rendimiento): 200 partículas vivas por escena, 40 textos flotantes y 40 monedas en vuelo,
  todos reutilizados (pools).

## 10. Borradores del Hito 2 (reemplazados en el Hito 4)
*Hito 4: los huevos de las 7 rarezas y los 29 gatos ya tienen su dibujo definitivo. `cat_unknown`
queda solo como respaldo para un gato nuevo que todavía no tenga sprite (el test de contenido exige
que todos lo tengan).*
- **Huevos de las 7 rarezas**: misma forma; el cascarón toma el color de su rareza y el adorno crece con
  ella (manchas → zigzag → diamante → rubí → corazón y franjas de oro → franja de arcoíris que corre
  sobre un cielo estrellado). Los de Poco común, Especial, Épico, Mítico y Cósmico son borradores.
- **Gato por dibujar**: los 21 gatos sin sprite salen en la tarjeta como una silueta con "?" teñida del
  color de su rareza. Al dibujar un gato, su archivo de datos (`src/data/cats/<id>.ts`) pasa a tener `sprite`.
- **Barra de progreso**: rosa neón con rayas diagonales que avanzan, dentro de un marco dorado; contrasta
  con el fieltro verde y el oro del escenario.

## 11. Gatos, variantes y sellos (Hito 4)
- **Piezas compartidas** (`art/sprites/cats/deco.ts`, ver §15): cabezas con luz, ojos, hocicos, patitas, colas e íconos.
  Un gato nuevo arranca de ahí y le suma lo suyo (accesorios, pelaje, efectos).
- **Un archivo por gato** (`art/sprites/cats/<id>.ts`): el sprite `cat_<id>` (48×48, animación `idle`)
  y su ícono `cat_<id>_icon` (24×24, con silueta para el Catdex). Los efectos (monedas, llamas,
  destellos, el olor de Basurín) viven dentro del propio sprite.
- **Variantes generadas** (`tools/lib/variants.ts`, en `npm run art`): a partir del `idle` de cada gato
  salen dos animaciones más, sin dibujarlas a mano:
  - `golden`: cada color pasa a la rampa dorada (`gold_1`…`gold_4`) según su **rango de luminosidad
    dentro de ese gato** (así un gato blanco y uno negro quedan igual de dorados y con sombreado), y al
    final de cada vuelta un brillo diagonal lo recorre.
  - `holo`: bandas diagonales de arcoíris (7 pares de colores de la paleta) que avanzan en cada frame;
    el largo es múltiplo de 7 frames para que el bucle no salte. Las sombras se oscurecen.
  - La tinta (`ink` y casi negros) se conserva, y todo sale de la paleta.
- **Sellos** `stamp_golden` (medalla de oro) y `stamp_holo` (arcoíris), 11×11, con una cabeza de gato grabada:
  marcan en el Catdex las variantes que ya viste.
- **Bocetos del dueño**: son referencias (JPG con muchos tonos), nunca se importan. Se redibujan a 48×48
  con la paleta. Los "pedidos especiales" (Gaticornio, Ramis) quedan lo más fieles posible al boceto;
  un boceto realista (Ramis) se pasa a chibi conservando sus rasgos.
- El atlas pasó a **2048 px de ancho** (caben los 29 gatos con sus variantes).

## 12. Tienda, Patita Mecánica y accesorios (Hito 5)
- **Íconos de la Tienda** (`art/sprites/shop.ts`, 16×16): `upgrade_<id>` y `ability_<id>`. La patita de
  Patitas Fuertes (`PAW`) está dibujada a mano con 1 px de hueco entre dedos, así el contorno los
  separa; Toque de Midas, la Barredora, Click Furioso y la mano de la Patita Mecánica son la misma patita
  con otra rampa (`pawIn`). Las piezas que se tocan (hojas del trébol, huevos del nido) se contornean
  **por separado** y después se juntan: queda una línea de tinta entre ellas en vez de una mancha.
- `fx_flame` (8×11, 4 frames en bucle): la llamita del medidor de combo, con dos lenguas que suben y bajan
  como orejas; crece con el combo (escala de juice, permitida).
- `robo_paw` (40×40): una cabeza de gato de latón con collar de terciopelo, brazo de acero con bisagra de oro
  y la patita al final; en `idle` los ojos se prenden y se apagan, y `tap` estira el brazo (3 frames, 220 ms).
  Va a la izquierda del cojín (`ROBO_PAW` en `casinoLayout.ts`).
- **Accesorios de Mamá** (`art/sprites/momAccessories.ts`, `mom_acc_<id>`): sprites aparte, no frames
  de Mamá. `MOM_ACCESSORY_LAYOUT` dice dónde va cada uno dentro del cuadro de 96×96 y `MOM_HEAD_DY`
  cuánto baja la cabeza en cada frame de `idle` y `click` (lo usan el dibujo de Mamá y el juego). En el
  juego (`src/scenes/momAccessory.ts`) el accesorio copia en cada frame la posición, la escala y la
  bajada de cabeza de Mamá, así acompaña el squash & stretch. Llevan su misma luz: volumen de cilindro
  (`turned`) y filo de neón celeste y rosa.
- `ui_cooldown` (18×18, 24 frames): el "reloj" de espera de las habilidades. Un círculo tramado en tinta
  (1 de cada 2 píxeles, como el fondo oscurecido) que tapa la parte que falta, en sentido horario desde
  las 12; se genera por código, sin colores fuera de la paleta ni transparencias. Una marca de oro corre por
  el borde: corta, para no tapar el tiempo que el juego escribe encima.
- `upgrade_sweeping_paw` (Patita Barredora): la misma patita en celeste (para no confundirla con Patitas
  Fuertes), rayas de viento a la izquierda y un pedacito de cascarón saltando a la derecha.
- **Columna de últimos gatos** (`src/ui/catFeed.ts`, revelación rápida): sin sprites nuevos. Cada entrada
  es un rectángulo `night_1` con borde del color de la rareza, el ícono de 24×24 del gato, su nombre del
  color de la rareza, "+$X" en `gold_3` y, si es dorado u holo, su sello encima del ícono. Entra desde la
  izquierda con un rebote, baja un lugar cuando llega otra y se va deslizándose; si el mismo gato repite,
  el "×N" salta. Va sobre la pared (`CAT_FEED` en `casinoLayout.ts`), nunca sobre el fieltro.
- El atlas quedó en **2048×1328** (116 sprites).

## 13. Eventos y logros (Hito 6)
- **Ficha Dorada** (`golden_chip`, `art/sprites/events.ts`): 16×16, 8 fotogramas `spin` a 10 fps
  (`spinFrames`: la cara se angosta y asoma el canto). En el juego se dibuja **al doble** y flota; suelta
  brillitos dorados y parpadea en sus últimos 3 s. Tiene que brillar sobre la escena: cara clara, sombra solo en
  el canto.
- **Rueda de la Fortuna** (`bg_wheel`, `art/backgrounds/wheel.ts`, fondo **transparente** de 240×280):
  la rueda de 232 px sobre una columna acanalada y una base escalonada con dos patitas de gato. Casillas
  rojo/ciruela alternadas y la Legendaria en oro oscuro (para que el huevo se despegue), con borde de
  abanicos (uno por foco), un sol alrededor del centro y la sombra que proyecta el aro; rayos dorados que
  terminan en un rombo; aro de dos labios de oro biselados con un canal oscuro para los 50 focos; medallón de
  terciopelo con huellita en el centro. **No rota** (rotar pixel art rompe los píxeles): encima van 50 focos
  (`wheel_bulb`, 7×7, `off`/`on`) y una luz que los recorre y frena en la casilla ganadora. Los íconos van al doble en las casillas anchas y a 1× en la del Legendario
  (4%: no entra uno de 32 px). Al ganar, el premio aparece al doble en el centro y las demás casillas
  se apagan. Las medidas viven en `art/backgrounds/wheelLayout.ts` y las comparten dibujo y escena.
- **Sol y orejas** (`bg_wheel_burst`, 360×360) detrás de la rueda: 16 rayos ciruela en escalones limpios con
  filete de oro, que tapan el desorden de atrás, y las dos orejas de gato con tubo de neón rosa.
  **Cinta del título** (`bg_wheel_ribbon`, 300×36): banda de terciopelo con ribete dorado y colas dobladas con corte en V. El Crupier (`cat_crupier` al
  doble) presenta la rueda a la izquierda con un globo que cambia ("¡Gira y gana!", "¡Vamos,
  vamos…!", "¡Felicidades!").
- **Íconos de premios** (16×16): `reward_loot`, `reward_loot_big` (bolsas), `reward_eggs`,
  `reward_eggs_many`, `reward_epic_egg`, `reward_legendary_egg` (con destellos sueltos: `allowOrphans`),
  `reward_frenzy` (moneda con un 7), `reward_click_frenzy` (patita con rayo), `reward_free_spin` (mini rueda).
- `upgrade_chip_magnet` (imán con la ficha) e `icon_trophy` (con silueta, para los logros que faltan).
- **Crupier**: sin sprites nuevos, es `cat_crupier` cruzando a saltitos con un globo de diálogo.
- **Carteles**: logros y hitos bajan desde arriba (panel 9-slice, ícono y dos líneas); los premios salen
  donde estaba la Ficha. Los buffs son líneas grandes con cuenta regresiva (Hora Feliz `gold_3`, Frenesí
  `neon_orange`, Click Furioso `rare_special`).
- **Sonidos nuevos**: `chip_appear` (campanita al aparecer), `chip_collect` (arpegio y monedas),
  `wheel_tick` (cada foco), `wheel_win` (fanfarria corta), `achievement` (tres notas que suben),
  `dealer_arrive` (dos toques de timbre).
- El atlas sigue en **2048×1328** (129 sprites).

## 14. Sala VIP y mesas (Hito 8)
- **Muebles con el lienzo**: la puerta y las mesas son grandes para escribirlas letra por letra. Se dibujan con
  `PixelCanvas` y `art/sprites/canvasSprite.ts` las convierte en sprites normales (`drawn`), con su validación y
  en el mismo atlas. `dimmed` saca solo la versión con las luces apagadas: baja cada color a uno más oscuro de la
  paleta, así no hay que dibujar dos veces cada mesa.
- **Medidas** en `art/backgrounds/loungeLayout.ts`: la puerta (`DOOR`, `DOOR_SIGN`, `DOOR_LAMPS`), el lugar de
  cada mesa (`STATION_SPOTS`), las telas (`STATION_COVERS`) y dónde van sus textos (`StationLayout`).
- **Puerta** (`lounge_door`, 96×124): arco dorado, cortinas con 6 frames para abrirse y un pasillo iluminado.
  **Cartel** (`lounge_sign`, 126×50; `lounge_title` es el mismo colgado adentro): cinta curva con bombitas. Los
  carteles no llevan texto: lo escribe el juego en cada idioma; `curvedText` baja cada letra con la curva, sin girarla.
- **Sala** (`bg_lounge`): el papel de abanicos de la pantalla principal pero en borgoña (`drawFanWallpaper` acepta
  `FanTones`), el nicho con forma de cabeza de gato a escala (`nicheField` acepta un `NicheShape`), dos cabezas de neón
  (♠ y ♥), charcos de luz en el fieltro, y una alfombra con huella que baja de la tarima. Los haces de los focos
  (`lounge_beam`) son sprites que se prenden con cada mesa: el tramado usa marrones casi igual de oscuros que la pared,
  así se lee como luz. **Telón** (`bg_lounge_curtain`): media cortina con media cabeza de gato; el espejo la completa.
- **Una mesa nueva** = `station_<id>` (`open` con bombitas corriendo, `closed` con `dimmed`) en
  `art/sprites/stations.ts`, apoyada en su `STATION_SPOTS`, con su esmalte y su neón en `STYLES` y las piezas de siempre:
  `catSign` (cartel con orejas), `fanPanel`, `neonTube`, `playPlate` y `pawBase` (base con patitas). El gato va detrás de la mesa (`cat`); si la atiende desde
  adentro (`inside: true`), además `station_<id>_back`. Su tela `cover_<id>` ya está: tiene la forma de lo que tapa,
  con las orejas del cartel. El ruedo va bien abajo, para que el precio quede sobre la tela lisa. Si se usa un tono nuevo de
  la paleta, sumarlo a `DIM` (`canvasSprite.ts`) o no se apaga con el resto.
- **Sonido nuevo**: `curtain` (terciopelo que se corre): telón, puerta y telas.
- **Tragamonedas grande** (`bg_slots_machine`, 176×202, medidas en `art/backgrounds/slotsLayout.ts`): es un gato, con
  orejas a los lados de la marquesina, la bandeja de monedas como boca (nariz y bigotes) y patitas en la base; esmalte rojo
  con un tubo de neón rosa por costado y **tres huecos transparentes**. La curva del cilindro son pocas líneas oscuras
  arriba y abajo, sin tramado, para no ensuciar los símbolos. Los símbolos giran por detrás y el gabinete tapa lo que sobra, así no
  hace falta recortar nada; la sombra de arriba y abajo, tramada sobre el hueco, los hace ver como cilindros. Sueltas van la
  palanca (`slots_lever`: `idle` · `pull`) y las bombitas (`slots_bulb`), una por punto de `SLOTS_BULBS`.
- **Símbolos borrosos**: cada `sym_<id>` tiene su `blur` (el dibujo desdoblado línea por medio) para cuando el rodillo va
  rápido. Se genera solo a partir del símbolo.
- **Símbolos y tarjeta** (`art/sprites/casino.ts`, `art/backgrounds/scratchCard.ts`): cada símbolo conserva su color (celeste,
  rosa, violeta, oro, rojo, tricolor) porque así se reconoce de un vistazo. El 7 tiene orejas, la campana lleva un gato
  grabado y `sym_mom` es la cara de Mamá de la pantalla principal (mismas manchas y ojos): si cambia una, cambia la otra.
  La lámina (`scratch_foil`) lleva un gato en relieve, y el cartón es claro para que se lea la línea de abajo.
- **Sonidos de la Tragamonedas**: `slots_lever` (cla-chunk), `slots_spin` (trinquete, se repite mientras giran), `reel_stop`
  (clac, más agudo en cada rodillo) y `slots_jackpot` (campana de casino con fanfarria).
- **Mesa de Dados** (`bg_dice_table`, 512×236, casi toda la pantalla; medidas en `art/backgrounds/diceLayout.ts`): canto
  de oro y rollo de terciopelo rojo con bombitas (las mismas `slots_bulb`, ahora en `src/minigames/bulbs.ts`), fieltro
  verde con un óvalo de luz y abanicos en las esquinas. La casa a la izquierda y tú a la derecha: un marco hundido con
  orejas por lado, su suma debajo y, en el medio, un galón con una medalla de gato y lo que está en juego. Al frente, la
  escalera de dobles (`dice_step`: `off` · `on` · `next`, que titila) con lo que paga cada escalón y su probabilidad.
  Dadito va detrás: la baranda le tapa las patas.
- **Dados en 3D, píxel a píxel** (`art/sprites/cube.ts`): `npm run art` gira un cubo de verdad y pinta cada píxel con la
  cara que le toca. De ahí salen `die_you` (marfil) y `die_house` (rojo), de 94×94: `face` (los 6 números, quietos) y
  `roll` (12 dibujos girando). Nada se rota en el juego. Son grandes, así que llevan **aristas redondeadas** que toman la
  luz (`drawBigDie`) y puntos hundidos; el 1 es un **gato**: negro en los tuyos, dorado en los de la casa. Los del puesto de
  la sala, de 13 px, usan la versión simple (`drawDie`).
- **Sonidos de los Dados**: `dice_roll` (tracatraca de madera), `dice_land` (toc, más suave en cada rebote), `dice_step`
  (escalón ganado, más agudo en cada doble) y `dice_risk` (redoble al arriesgar). El quinto doble usa `slots_jackpot`.
- **Mesa de Ruleta** (`bg_roulette_table`, 516×284, casi toda la pantalla; medidas en
  `art/backgrounds/rouletteLayout.ts`): la misma baranda y fieltro que los Dados (`feltTable` en `pieces.ts`), el cuenco
  de la rueda (aro de oro con **orejas de gato**, pista de laca oscura y 8 destellos), el marcador de la derecha, también
  con orejas, y el tapete (0 a 36 en 3×12 con casillas de 34×20, las columnas "2 a 1", docenas, Par / Rojo / Negro /
  Impar, y un gato bordado en cada esquina libre). Los números y las palabras del tapete los escribe el juego, así se
  traducen. Alrededor de la rueda, los **rayos del foco** (déco, en verde claro); debajo, su **base de madera** (se ve el
  canto, como un cilindro) y su sombra; a la izquierda, la sombra de la gata echada y de sus fichas. A la izquierda de la
  mesa, la barra de la apuesta. El rojo, el negro y el verde de las casillas
  son información: no se tocan ni se tapan con brillos.
- **La Gata Ruleta de crupier** (`roulette_dealer`, 190×158, `art/sprites/rouletteDealer.ts`): la misma gata del Catdex,
  **grande y echada sobre el paño**, con una pata en el aro de la rueda (nunca sobre la pista de la bola). Se dibuja por
  partes con volumen: cada parte dice hacia dónde mira la piel (`tube` para patas, cola y lomo; `dome` para la cabeza) y
  la luz la sombrea sola. El contorno es oscuro hacia afuera y un pliegue gris claro sobre su propio cuerpo; donde una
  parte nace de otra (hombro, cola, pechera) no lleva contorno. Cada cuadro es una pose. Animaciones: `idle` (respira),
  `blink`, `twitch` (la oreja negra), `look`, `throw` (zarpazo a la rueda), `watch_up` · `watch_mid` · `watch_down` (sigue
  la bola), `happy` (ojos ^ ^ y la patita en alto, como el gato de la suerte) y `smug` (párpados a media asta y arrastra
  fichas). La **cola** es otro sprite (`roulette_dealer_tail`, 84×46) y se mece siempre, más rápido si está cazando la bola
  o contenta. La ventana elige cuál según la mesa (`src/minigames/rouletteDecor.ts`).
- **Las pilas de la casa** (`roulette_pile`, 19×13): fichas grandes de canto entre las patas de la gata, una pila por valor,
  en los colores de las del tapete, cada 4 px para que se vean las muescas de cada una, y corridas hasta 1 px.
- **La caja de la casa** (`roulette_tray`, 64×18, y sus fichas `roulette_stack`, 11×7): solo la usa la mesa de Blackjack.
- **Brillo y luz**: `roulette_glint` (52×52) es el reflejo fijo arriba a la izquierda de la rueda (no gira con ella, así
  parece pulida; brilla solo en los aros de oro, para no tapar colores) y `roulette_spot`, el paño
  entre los rayos, que destella cuando cae la bola (se calcula sobre la mesa dibujada: solo pinta fieltro). El polvito del foco son píxeles
  sueltos `cream` y `gold_4` que suben despacio.
- **La rueda, píxel a píxel** (`bg_roulette_wheel`, hoja de 1240×992 con **74 fotogramas** de 124×124): `npm run art`
  pinta cada píxel según su ángulo (casillas rojas, negras y el 0 verde, separadores y aro dorados, cono de
  marquetería de 16 gajos, 4 rayos con perilla y una medalla de gato en el centro). Cada fotograma gira medio bolsillo, así que la rueda frena con la casilla justa arriba
  sin rotar nada en el juego. La bola (`roulette_ball`, 7×7) va suelta, en posiciones enteras.
- **Fichas de la Ruleta** (`roulette_chip`, 13×13, con canto de cuatro muescas y una cabeza de gato): una por valor, de la más chica a la más
  grande, `c0` blanca y celeste · `c1` roja · `c2` violeta · `c3` negra y dorada; y `gold`, la dorada de la casa. En el
  tapete se apilan de a 2 px (se ven las últimas 3); la ficha tapa el número, como en una mesa de verdad, y en las
  casillas anchas va a la derecha para que se siga leyendo.
- **Puesto de la Ruleta** (`station_roulette`): la Gata Ruleta detrás de una mesa baja con una ruedita en perspectiva
  que gira en 2 fotogramas y un mini tapete. Las bombitas de las dos mesas grandes salen de `bulbsAround`
  (`art/backgrounds/bulbPath.ts`).
- **El cero verde del Árbol**: ficha `vip_node` · `zero` (verde con muescas de oro), su insignia `vip_suit` · `zero` y el
  ícono `vip_roulette_table` (una ruedita vista desde arriba con el 0 arriba).
- **Sonidos de la Ruleta**: `roulette_throw` (la bola sale: zumbido y tic), `roulette_roll` (la bola rodando, se repite
  más lento y grave mientras frena), `roulette_bounce` (tic seco en cada rebote) y `roulette_land` (cla-clac al quedar en
  la casilla). En los rebotes suena el corazón de siempre.
- **Mesa de Blackjack en primera persona** (`bg_blackjack_table`, 516×284, medidas en
  `art/backgrounds/blackjackLayout.ts`; boceto del dueño): como sentado a la mesa, con el Crupier enfrente. El salón es un
  rincón de la **Sala VIP** y usa sus mismas piezas: papel tapiz de abanicos, cenefa y cortinas (`deco.ts`), columnas con
  capitel de gato y dos **neones** de cabeza de gato con pica y corazón (`neonCat`, de `lounge.ts`). Detrás del Crupier, un
  **arco déco** con rayos morados y tubo rosa, para que el pelaje negro se despegue. Abajo, la mesa de media luna vista
  desde tu silla (`BLACKJACK_FELT`: la recta de la casa y el arco de tu lado; `insideTable` dice qué píxel cae en el
  tapete), con la baranda de terciopelo y sus tachas de cabeza de gato, el **zapato** a tu derecha y la **bandeja de las
  usadas** a tu izquierda (de madera, como la caja de fichas), la luz del foco en escalones limpios y el **círculo** de la
  apuesta, con orejas. Las dos frases del tapete las escribe el juego con `curvedText` sobre una cinta de paño oscuro con dos líneas doradas que suben a
  los costados. El marco es el de las otras mesas (`feltTable`); las bombitas corren por él (`blackjackBulbs`).
- **Las cartas de la casa** (`card`, 23×31: la carta de 22×30 y su sombra de 1 px, `art/sprites/cards.ts`): `c0`…`c51` en el
  orden del core (palo × 13 + figura). Arriba a la izquierda, la figura y el palo chicos; abajo a la derecha, el palo dado
  vuelta (la figura dada vuelta, a este tamaño, se confundía: un 9 parecía un 6); en el medio, el palo grande con su brillo.
  El As lleva un aro dorado. **J, Q y K son retratos de gatos**: un gatito gris con boina y pluma, una gata blanca con
  tiara y un gato naranja con corona. El dorso: terciopelo rojo con rayos déco, filete dorado y una cabeza de gato de oro.
- **Tus cartas son más grandes** (`card_big`, 29×41, `art/sprites/cardsBig.ts`): las tienes enfrente, y del mismo tamaño
  que las de la casa parecían más chicas. Están dibujadas de nuevo, no estiradas: la figura en 6×8 con trazo doble y su
  palo al lado (es lo que se ve cuando se pisan), el palo grande con carita de gato, el As en un aro con orejas y retratos
  con volumen en J, Q y K. Salen chicas del zapato y crecen a mitad del vuelo.
- **Darla vuelta sin rotar nada**: `back` → `f0` (el dorso angosto) → `f1` (de canto) → `f2` (el frente angosto, en
  blanco) → la carta. El vuelo desde el zapato y los cuadros de la vuelta salen de `src/fx/cardFlight.ts` (con su test).
- **El Crupier de mesa** (`blackjack_dealer`, 200×164, `art/sprites/blackjackDealer.ts`): el gato esmoquin del Catdex
  grande, sentado frente a ti: visera verde translúcida con filete de oro, ligas doradas en las mangas, chaleco con una carta
  en el bolsillo, moño de satén y neón celeste y rosa en el pelaje. Se dibuja con volumen, igual que la Gata Ruleta: las
  herramientas (`tube`, `dome`, `triangle`, `paint`, `part` y `bowTie`) están en **`art/sprites/sculpt.ts`**, para cualquier
  gato grande. Una **pose** dice dónde van el codo y la pata de cada brazo y qué cara pone; cada
  cuadro es una pose. De la fila `table` para abajo lo tapa la mesa y solo asoman los brazos: va **delante** de su caja de
  fichas, así apoya las patas encima. Animaciones: `idle` (respira), `blink`, `twitch`, `look`, `shuffle` (las dos
  mitades del mazo se intercalan entre las patas), `deal` (la pata al zapato y la carta por el paño), `flip`, `peek`,
  `tip` (se toca la visera), `pay`, `smirk` (párpados a media asta, la sonrisita y arrastra tus fichas), `cheer` (el
  Blackjack es suyo: saltitos con las patas arriba y la visera por el aire, y aplaude), `angry` (es tuyo: ojos como platos,
  orejas de avioncito, dientes, venita y vapor, y golpea la mesa), `sulk` (ofendido, de brazos cruzados) y `watch_down`. Los
  tiempos de los golpes y los saltitos están en `blackjackLayout.ts` (`DEALER_TANTRUM`, `DEALER_PARTY`), así el temblor, las
  fichas que saltan y los sonidos (`dealer_angry`, `table_thump`, `dealer_party`) caen justo.
  La ventana elige cuál (`src/minigames/blackjackDecor.ts`).
  La caja de la casa y sus pilas (`roulette_tray` y `roulette_stack`) están en `art/sprites/roulette.ts`. Tus fichas y las
  del círculo son las grandes de la Ruleta (`roulette_pile`).
- **Puesto del Blackjack** (`station_blackjack`, 144×64): una mesa de media luna delante del nicho, con el frente curvo de
  terciopelo, bombitas en la moldura, cartas chiquitas, el zapato y unas fichas. No trae gato: lo atiende el mismo Crupier de
  la sala, que queda parado detrás.
- **Sonidos del Blackjack**: `card_deal` ("fwip" de papel por el paño), `card_flip` (chasquido de cartulina) y
  `card_shuffle` (brrrt de cartas intercaladas). Las fichas suenan con `chip_drop`; el suspenso, con el corazón.
- El atlas mide **2048×2188** (198 sprites).

## 15. Rediseño "art déco felino con neón" (vigente)
El dueño lo aprobó el 2026-12-22 ("ahora se siente mucho más vivo"). Capturas: `docs/capturas/prueba-estilo-*.png`.
La idea: **un casino de los años 20 hecho por gatos, iluminado con neón.** El resumen para dibujar, con la lista de
revisión, está en la skill `.claude/skills/estilo-gamble-cats`.

**Luz**
- Dos luces: la general, de arriba-izquierda, y la de los **neones** (rosa del nicho y del cartel, celeste del pez).
- El neón **tiñe lo que toca**: `relight()` corre cada color a su versión iluminada según una rampa (`PINK_LIGHT`,
  `CYAN_LIGHT`, `GREEN_LIGHT` en `art/backgrounds/light.ts`). Escalones limpios, con una franja **angosta** de
  tramado entre uno y otro. El tramado general quedó atrás: ensuciaba. `neon()` y `neonWord()` dibujan los tubos.
- Las sombras **cambian de tono** (crema → malva, rojo → violeta, oro → marrón): es lo que más vida le dio.

**Volumen** (`art/sprites/volume.ts`)
- `volume()` sombrea una forma como si fuera una pelota, con 4 tonos por material: `light` · `base` · `shade` ·
  `deep`. Reemplaza a las franjas de `shade` en todo lo redondo.
- `rimLight()`: el filo de neón, celeste a la izquierda y rosa a la derecha, solo donde el borde es empinado.
- `softOutline()`: contorno `line_warm` del lado de la luz y tinta del otro.

**Formas**
- Vocabulario déco: abanicos, rayos, rombos, molduras escalonadas, columnas acanaladas. Todo con gatos adentro:
  capiteles con carita, máquinas con orejas, medallones con huellita, el nicho con forma de cabeza de gato.
- Una **huellita** son 3 deditos sueltos y una almohadilla. Con ojos y boca posibles, se lee como carita: rehacer.
- Las telas usan `foldTone()` (`art/backgrounds/deco.ts`): pliegues anchos y angostos alternados, no un patrón parejo.

**Gatos** (`art/sprites/cats/deco.ts`)
- Piezas compartidas del estilo: `litHead`/`litIcon` (cabeza con volumen a partir de orejas y mechones), `FUR`
  (rampas de pelaje), `finish` (contorno + filo de neón), ojos (`eyeGlossy`, `eyeIris`, dormido, contento),
  `furBlob` (pelota de pelo), `tube` (colas y bigotes que se afinan) y `stripes` (atigrado).
- Cada gato cambia la **silueta**, no solo el accesorio: la cabeza cuadrada de Dadito, el cojín de Siestas, el
  bigote de Don Bigotes. `parts.ts` es la cabeza vieja de la silueta desconocida: no usarlo.

**Movimiento**
- Idle de 7–12 frames con **una acción propia** por gato, además de respirar y parpadear.
- Lo repetido (máquinas, luces) arranca en frames distintos para que no parpadee todo junto.

**Interfaz**
- `ui_panel`: filo de luz, oro y un filete oscuro (`gold_0`) que hunde el fondo, con un cuarto de abanico en cada
  esquina. La barra de Mamá es un tubo de neón: brillo que corre arriba, panza en sombra abajo.

**Objetos e íconos** (`art/sprites/objectKit.ts`)
- Íconos de 16×16: se dibuja el relleno con los tonos ya puestos, píxel por píxel, y `finishIcon` pone el contorno
  con peso. El filo de neón queda para lo que va sobre la escena (los accesorios de Mamá); en un ícono ensucia.
- **A 5–6 px una huellita se lee como carita triste o sonriente**: en monedas, tapas y medallas va una cabeza de
  gato (`catMark`), con ojos si entra. Huellitas, de 7 px para arriba.
- Compartidas: `chipFace` (ficha con canto, muescas y gato), `spinFrames` (giro de monedas y fichas),
  `MONEY_BAG` (saco con orejas) y `catEgg` (huevos con orejitas, en 2 tamaños y 4 colores).
- Cada parte se contornea una sola vez y después se apila: pasar `finishIcon` dos veces deja el borde doble.

**Árbol Cósmico y galaxia** (`art/backgrounds/sky.ts`, `vipSalon.ts`, `galaxy.ts`)
- Un **cielo nocturno déco**: `drawRays` pinta un halo cortado en rayos con los tonos de `SKY` (tinta → noche → ciruela).
  Los escalones son limpios, con una franja angosta de tramado (`skyTone`).
- Piezas compartidas: `constellation` (cuatro gatos hechos de estrellas, uno por palo), `moonCat` (la luna con su gato
  dormido), `planetCat` (el planeta con orejas y anillo), `cloudBank` (nubes en abanico) y `drawStars`. Lo que va detrás
  de los nodos es tenue: mandan las fichas y sus precios.
- **Ruleta**: aro de oro con bombitas y un tubo de neón rosa (`bg_vip_rim`); casillas con cabecitas de gato y cono con
  rayos que giran (`bg_vip_spin`).
- **Ramas** (`VipScene.ts`, `RIBBON_NEON`): abiertas, un tubo de neón del color del palo; cerradas, una línea fina con
  estrellitas, como una constelación.
- **Nodos** (`vipTree.ts`): fichas con volumen, canto y el centro hundido; las bloqueadas, del color de la noche. Comprada:
  aro de neón celeste. Al máximo: aro de oro con brillantes. La cerradura del candado es un gato.
- **Los 24 íconos** están juntos en `art/sprites/vipIcons.ts`, por rama, con los tonos puestos a mano y `finishIcon`.

## 16. Historia: el Crupier guía, el Barón, la intro y el final (Hito 9)
El diseño está en el GDD §12b. Todo en el estilo vigente (§15).
- **El Crupier guía** *(hecho)*: es el mismo gato de la mesa de Blackjack. Las partes que comparten (cabeza, moño, chaleco, brazos)
  están en `art/sprites/crupier.ts`; las poses de guía, en `crupierGuide.ts`: 7 cuerpos (hablar, señalar a la derecha, a la
  izquierda y arriba, preocuparse, festejar, tocarse la visera) × 4 caras (quieta, dos bocas y parpadeo), de 200×162. De cuerpo
  entero el torso va más angosto que la cabeza (72 px contra 83), como en el boceto; en la mesa es más ancho porque se apoya. Van en su
  propia hoja (`bg_crupier_guide`) porque el atlas ya mide 3528 px de alto y muchas placas de video no pasan de 4096.
- **El cuadro** *(hecho)*: `art/sprites/guideUi.ts`, marco de oro con una gema roja en cada esquina, placa con el nombre y flechita.
- **El foco** *(hecho)*: `src/ui/spotlight.ts`. Un velo de `ink` al 60% con un borde de 5 px a media luz, como un reflector: elipse
  para Mamá, los huevos y la puerta; rectángulo de puntas redondeadas para los botones. Con "Reducir efectos" no viaja ni late.
- **Su voz** *(hecho)*: `guide_talk`, un "mip" suave cada 3 letras, con pausas en los signos. La boca sigue al texto.
- **El Barón Zarpas** *(hecho)*: persa gris plata, enorme. Se reconoce por la silueta, hasta como una sombra (página 5 de la intro):
  melena de persa en mechones curvos, bigote enroscado de aristócrata y el cuello alto de la capa abierto como dos pétalos. Traje
  morado con rombos bordados, medallón con cara de gato, bastón y garras de oro. Nada de sombrero ni monóculo, que son de El
  Magnate. En lo demás es un gato como los otros: ojos redondos (el párpado caído le da la cara de malo), bigotes finos, nariz rosa
  y filo de neón. Está en `art/sprites/baron.ts`: 4
  humores (tranquilo, risa, enojo, nervios) × 4 caras (quieta, dos bocas y parpadeo), de 236×240, en su hoja `bg_baron`. Al
  hablar se sacude de risa o tiembla. Su voz es la del Crupier, una octava más grave; entra con `baron_enter`.
- **Para que un personaje grande no parezca de otro juego**: `neonEdge()` en los bordes empinados, `furEdge()` entre la luz y la
  sombra del pelo (los dos en `art/sprites/sculpt.ts`), ojos redondos con pupila grande y brillo, bigotes de 1 px, mechones con
  `tube()` en vez de triángulos y ninguna zona grande lisa. Compararlo siempre al lado del Crupier.
- **La salida** *(hecho)*: `art/sprites/exitDoor.ts` y sus medidas en `exitLayout.ts`. Portón de hierro violeta con remaches, frío al
  lado del oro y el terciopelo de la Sala VIP, y el cartel verde de salida de emergencia. Cinco cadenas con un candado con cara de
  gato: el que sigue brilla, los demás están apagados. Se rompen de arriba hacia abajo (`lock_break`).
- **La intro** *(hecha)*: es la única parte del juego que no es pixel art. Dibujo animado con contorno de tinta y sombras
  pintadas, en primera persona; el marco, el texto y el botón SALTAR siguen en pixel art.
  - **Las ilustraciones las hace Gemini** a partir de los personajes del juego (los prompts y los originales están en `bocetos/`, solo en
    la compu del dueño). De cada escena hay una principal y variantes con **un solo cambio** (sin tus brazos, ojos cerrados, puerta
    abierta). Las cartas, los rodillos y el contrato se piden en blanco: los números y las letras los pone el juego.
  - **`npm run intro`** (`tools/build-intro.ts`, una receta por página en `tools/intro/`) alinea las variantes, recorta la diferencia y
    guarda cada pieza en `public/assets/intro/*.webp`, con su lugar en `src/scenes/intro/layers.json`. Donde la diferencia no alcanza
    (un traje negro sobre un fondo negro), la silueta va marcada a mano en `tools/intro/outlines.ts`.
  - Se muestran como HTML sobre el canvas (`src/scenes/intro/stage.ts`): adentro del juego se verían a 640×360 y perderían el detalle.
  - **Para que vaya a 60 cuadros por segundo** a pantalla completa en una placa integrada (medido página por página):
    - las sombras van pintadas en la pieza, y las luces grandes (`Stage.light`) se pintan ocho veces más chicas y se agrandan;
    - un solo lienzo por página para todo lo que flota (`Air`), con monedas y fichas ya dibujadas que solo se estampan;
    - nada de recortar la ilustración con una forma: los adornos del marco y SALTAR se copian encima;
    - lo que está tapado o transparente se esconde (`fade`), y lo que aparece de golpe ya está dibujado de antes.
  - **Sus sonidos**: `purr` (el salón), `applause`, `baron_chuckle`, `quill` (la firma), `candle_out`, `lock_close` y `light_on`; los
    demás son los del juego.
- **El final** *(hecho)*: el mismo dibujo animado, el mismo código (`StoryScene`) y las mismas reglas. Lo propio:
  - Las escenas parten de las de la intro (la mesa, el salón, el casino, la calle) con el mismo encuadre: así se piden a Gemini como
    un cambio, y las piezas que no cambiaron se comparten sin guardarlas dos veces (`ENDING_BORROWS` en `tools/intro/ending.ts`).
  - **Para que alguien camine** se piden dos imágenes: con él y sin él. La de atrás queda entera y la figura se recorta con su silueta.
  - La noche se vuelve día encimando las dos calles, que calzan línea por línea. Ya de día, la de noche se esconde.
  - **La cerradura y la llave de frente** no están en ninguna imagen: son dibujos propios (`tools/intro/lock.ts`), con el oro y el contorno
    de los candados. La chapa lleva el centro de terciopelo rojo, porque dorado sobre dorado no se leía. Una llave se mete **de punta**: el
    tallo se acorta y desaparece en el agujero, y al girar rota la cabeza. De costado parecía que atravesaba la puerta.
  - "Fin" (o "The End") lo dibuja la receta con una letra de libro viejo, dorada con borde rojo.
  - Sonido nuevo: `birds`, los pajaritos de la mañana. Los demás son del juego y de la intro. La música llega en el PR 6.
  - En pixel art: el Barón del Catdex (`art/sprites/cats/baron.ts`, friega un vaso) y la salida abierta (`exitDoor.ts`, estado `open`).
- Los originales miden 2688×1512; las piezas, 1792×1008. Lo importante va lejos de los bordes, y la esquina de arriba a la
    derecha, vacía para SALTAR.
- **El menú** *(hecho)*: `src/scenes/MenuScene.ts` usa la misma fachada que la primera página (`intro/facade.ts`), a pantalla completa y sin
  marco. Los botones son los de siempre, en pixel art: como la ilustración tapa el juego, `FrontCopy` (`intro/stage.ts`) copia encima, en
  cada cuadro, los pedazos donde hay botones o ventanas. No llevan transparencia: lo que se copia es un rectángulo entero.
