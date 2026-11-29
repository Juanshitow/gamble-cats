# Gamble Cats — Arte y Sonido

> Claude Code dibuja, anima y sonoriza el juego. Este documento es la guía de estilo y el pipeline.
> Regla de oro: **el dueño aprueba el estilo en el Hito 1 antes de producir en cantidad.**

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
| Mamá gata | 64×64 | idle 4, click (squash) 3, feliz 6, subir nivel 8 |
| Gato en tarjeta de revelación | 48×48 | idle 4 (respiración/parpadeo), reacción 4 |
| Gato en Catdex (ícono) | 24×24 | 1 (+ silueta generada automáticamente) |
| Huevo | 16×20 | idle 2 (brillo), temblor 3, grieta 3 etapas, estallido 4 |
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

Rareza Cósmica: ciclo animado por `rare_*` + `white`.

## 4. Pipeline de sprites (cómo dibuja Claude Code)
Los sprites se escriben como **texto** (cada carácter = un color de la paleta) en `art/sprites/*.ts`.
Ventajas: control píxel a píxel, diffs legibles en Git, fácil de iterar por instrucciones.

```ts
// art/sprites/cats/michi_pan.ts
import { defineSprite } from '../dsl';
export default defineSprite({
  id: 'cat_michi_pan',
  size: [48, 48],
  legend: { '.': null, 'k': 'ink', 'o': 'fur_orange_2', 'O': 'fur_orange_1', 'w': 'white', 'p': 'pink' },
  animations: {
    idle: { fps: 4, loop: true, frames: [ /* filas de 48 caracteres × 48 */ ] },
  },
});
```
- `npm run art` → `tools/build-sprites.ts` valida (tamaños, caracteres de la leyenda, colores en paleta),
  genera PNG + atlas JSON de Phaser en `public/assets/generated/`, y genera silueta automática para el Catdex.
- Se permiten transformaciones en el DSL para ahorrar trabajo: `mirror`, `shift(dx,dy)`, `recolor(map)`
  (p. ej. variante dorada o crear el frame de parpadeo cambiando solo los ojos), `overlay` (accesorios).
- PNG dibujados a mano en `art/png/` (Aseprite o LibreSprite) entran al mismo atlas.
- **Galería**: `tools/gallery.html` muestra todos los sprites y animaciones a 1×, 4× y 8× sobre fondo oscuro.
  `npm run snap` la captura. Claude Code **mira las capturas** antes de dar por bueno un sprite.

### Checklist de un buen sprite
- [ ] Silueta clara a 1×.  [ ] Contorno de 1 px continuo, sin "dobles" (pixeles en escalera limpios).
- [ ] Sin píxeles huérfanos.  [ ] Brillo en los ojos.  [ ] Máx. 3 tonos por material.
- [ ] La animación idle es sutil (respiración 1 px, parpadeo cada ~3 s, cola).

## 5. Huevos por rareza
Misma forma, distinto cascarón: Común manchas grises · Poco común lunares verdes · Especial rayas cian ·
Épico zigzag morado con brillo · Legendario dorado con gema · Mítico rosa neón con aura pulsante ·
Cósmico negro estrellado con colores ciclando. Más rareza = más brillo/aura animada.

## 6. Tipografía
Fuente pixel con licencia libre (OFL o similar) y **soporte para á é í ó ú ü ñ ¡ ¿**. Verificar con una
captura de una frase de prueba: "¡Ñandú pidió más jugo! ¿Qué? — 1.234.567". Si ninguna sirve, Claude Code
crea una fuente bitmap propia con el mismo pipeline DSL. Guardar la licencia en `public/assets/fonts/LICENSE`.

## 7. Sonido
### 7.1 Efectos (jsfxr)
Presets en `tools/sfx-presets.ts` → `npm run sfx` genera `.wav` en `public/assets/generated/sfx/`.
Lista inicial: `click_pop`, `crit`, `combo_up`, `bar_full`, `egg_drop`, `egg_bounce`, `egg_crack_1..3`,
`reveal_common` … `reveal_cosmic` (cada uno más largo y brillante), `coin`, `coins_many`, `buy`,
`cant_afford`, `level_up`, `chip_appear`, `chip_collect`, `ability_ready`, `slot_spin`, `slot_stop`,
`dice_roll`, `card_flip`, `roulette_tick`, `win_small`, `win_big`, `lose`, `rebirth`.

Reglas del gestor de audio: variación de tono aleatoria ±8% en sonidos repetidos; el tono del pop sube
con el combo; máximo 4 instancias simultáneas del mismo sonido; volumen maestro/música/SFX.

### 7.2 Música
Opción A (por defecto para arrancar): loop chiptune lounge/jazz generado por código con Web Audio
(bajo caminante + acordes de 7ª + batería suave), intensidad que sube con Frenesí/Hora Feliz.
Opción B (más adelante): música licenciada o encargada; documentar la licencia en `public/assets/music/LICENSE`.
La música nunca debe tapar los SFX; arranca después del primer click (política de autoplay del navegador).
