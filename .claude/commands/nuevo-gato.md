---
description: Añade un gato nuevo al juego a partir de una descripción
argument-hint: <rareza> <nombre> — <descripción de cómo se ve y qué tiene de loco>
---

Quiero añadir un gato nuevo a Gamble Cats: $ARGUMENTS

Sigue estos pasos (sin tocar la lógica del core):
1. Si falta la rareza, el nombre en inglés o la descripción graciosa, propón opciones y pregúntame.
2. Crea `src/data/cats/<id>.ts` y regístralo en `src/data/cats/index.ts`.
3. Añade nombre y descripción en `src/i18n/es.json` y `src/i18n/en.json` (descripción corta y con humor).
4. Dibuja el sprite en `art/sprites/cats/<id>.ts` siguiendo la skill `estilo-gamble-cats` (`docs/ARTE_Y_SONIDO.md`
   §15): 48×48 con idle de 7–12 frames (respiración, parpadeo y una acción propia) y su ícono 24×24. Solo colores de la paleta. Cumple el checklist de buen sprite.
5. `npm run art`, `npm run test`, `npm run snap`. Mira la captura de la galería y corrige lo que se vea mal.
6. Añade la fila del gato a la tabla de gatos de `docs/GDD.md` §4.
7. Muéstrame la captura y un resumen. Haz commit en una rama `art/gato-<id>` con mensaje `art: añadir gato <nombre>`.
