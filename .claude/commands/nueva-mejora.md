---
description: Añade una mejora nueva a la Tienda o a la Tienda VIP
argument-hint: <tienda|vip> <idea de la mejora>
---

Quiero añadir esta mejora: $ARGUMENTS

1. Propón: id, nombre es/en, efecto por nivel, costo base, crecimiento y máximo. Explica cómo encaja con
   las mejoras existentes (`docs/GDD.md` §5 o §7.4) y si rompe el ritmo. Espera mi OK.
2. Impleméntala como dato en `src/data/` (si el efecto es un tipo nuevo, añade el tipo al core con tests).
3. Ícono 16×16 en `art/sprites/icons/`, textos en `i18n`.
4. `npm run test`, `npm run sim` (reporta antes/después del ritmo), `npm run snap`.
5. Actualiza la tabla del GDD. Commit en rama `feat/mejora-<id>`.
