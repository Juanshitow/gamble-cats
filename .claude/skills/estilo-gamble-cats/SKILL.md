---
name: estilo-gamble-cats
description: "Úsala SIEMPRE antes de dibujar, redibujar o retocar cualquier sprite, ícono, fondo o panel de Gamble Cats (gatos, huevos, mesas, Sala VIP, Árbol Cósmico, interfaz). Trae las reglas del estilo aprobado (art déco felino con neón), qué funciones usar para la luz y el volumen, y la lista de revisión. Triggers: dibujar, sprite, gato nuevo, redibujar, arte, ícono, fondo, rediseño, art/."
---

# Estilo "art déco felino con neón"

Aprobado por el dueño el 2026-12-22. La guía completa está en `docs/ARTE_Y_SONIDO.md` §15; el "antes y
después" en `docs/capturas/prueba-estilo-*.png`. Ejemplos ya hechos, para copiarles el método:
`art/sprites/mom.ts`, `art/sprites/cats/{michi_pan,crupier,rey_poker}.ts`, `art/sprites/eggs.ts`,
`art/backgrounds/casino.ts`, `art/sprites/lounge.ts` (la puerta).

## Las 5 reglas
1. **Volumen, no franjas.** Una forma redonda se sombrea con `volume()` (`art/sprites/volume.ts`): luz de
   arriba-izquierda, 4 tonos, bordes curvos y limpios. `shade()` queda para piezas chicas y planas.
2. **La sombra cambia de tono**, no solo se oscurece: crema → `fur_cream_1` → `fur_cream_0`; naranja →
   `fur_orange_0`; negro con luz `fur_black_1`; rojo → `velvet_0`; oro → `gold_0`; morado → `plum_*`.
3. **El neón tiñe lo que toca.** En sprites, `rimLight()`: celeste a la izquierda, rosa (o el color que
   corresponda) a la derecha. En fondos, `relight()` y `neon()` (`art/backgrounds/light.ts`): escalones limpios
   con una franja angosta de tramado, nunca un tramado general.
4. **Contorno con peso**: `softOutline()` → `line_warm` del lado de la luz, `ink` abajo y a la derecha.
5. **Todo es de gatos.** Orejas, huellitas, bigotes y pescados, metidos en formas déco (abanicos, rombos,
   rayos, molduras escalonadas). Una huellita = 3 deditos sueltos + almohadilla; si se lee como carita, está mal.

## Gatos (48×48 + ícono 24×24)
- Una idea que se lee desde la silueta, y **una acción propia** en el idle (7–12 frames): el Crupier baraja, a
  Michi Pan le chorrea la mantequilla, al Rey le brilla la corona. Más la respiración (1 px) y el parpadeo (~140 ms).
- Ojos grandes: brillo blanco arriba-izquierda, pupila grande y centrada. Párpado recto = cara de sobrado.
- El ícono es **la cabeza redibujada**, no el sprite achicado: ojos de 3–4 px, el accesorio y el filo de neón.
- No cambiar ids, tamaños ni nombres de animación: el juego, el Catdex y las variantes dependen de ellos.
- Los pedidos especiales (Gaticornio, Ramis) siguen **fieles al boceto del dueño**: solo reciben luz y volumen.

## Objetos e íconos (16×16 y chicos)
- Piezas en `art/sprites/objectKit.ts`: `finishIcon` (contorno), `catMark`, `chipFace`, `spinFrames`, `catEgg`,
  `MONEY_BAG`. Ejemplos: `art/sprites/shop.ts` y `events.ts`.
- Tonos puestos a mano (luz arriba-izquierda). Sin filo de neón, salvo lo que va sobre la escena.
- **Huellitas solo de 7 px para arriba**; más chicas parecen caritas. Ahí va una cabeza de gato (`catMark`).
- Contornear cada parte una sola vez y después apilar. Mirarlo sobre su fondo real: el panel oscuro, no solo el fieltro.
- Lo que el jugador tiene que ver pasar (Ficha Dorada) necesita la cara clara; la sombra, solo en el canto.

## Flujo
1. Dibujar y mirar con `npm run peek -- 6 cat_<id> cat_<id>_icon` (1 segundo, sin regenerar el atlas;
   `cat_<id>:idle:*` muestra todos los frames; `bg:<fondo> x y w h` recorta un fondo).
2. Corregir mirando, no imaginando. Comparar al lado de uno ya hecho: `npm run peek -- 5 cat_nuevo cat_crupier`.
3. `npm run art`, checks y `npm run snap` de las secciones que lo muestren. Mirar las capturas a tamaño real.

## Lista de revisión
- [ ] ¿Se reconoce a 1×, por la silueta?
- [ ] ¿La luz viene de arriba-izquierda y la sombra cambia de tono?
- [ ] ¿Filo de neón solo donde el borde es empinado, sin línea dentada?
- [ ] ¿Patas y brazos **cortos y gorditos**, saliendo del hombro (la capa va detrás del cuerpo)? Una pata en alto llega
      al cachete, no a la oreja.
- [ ] ¿Tiene su acción propia? ¿El idle no distrae de Mamá?
- [ ] Sin píxeles sueltos, sin tramado general, sin colores fuera de `art/palette.ts`.
- [ ] ¿Se lee sobre el fondo donde aparece (fieltro, `night_2` del Catdex, tarjeta)?
