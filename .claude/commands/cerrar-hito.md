---
description: Verifica y cierra el hito actual del roadmap (checks, capturas, PR, tag)
---

Vamos a cerrar el hito actual de `docs/ROADMAP.md`.

1. Revisa cada casilla del hito: ¿está hecha de verdad? Lista lo que falte y pregúntame si lo dejamos para después.
2. Corre `npm run typecheck && npm run lint && npm run test && npm run build` y `npm run snap`. Todo debe pasar.
3. Revisa las capturas. Marca las casillas completadas en el ROADMAP.
4. Actualiza CLAUDE.md si cambiaron comandos o estructura, y el registro de decisiones del GDD.
5. Abre el PR con `gh pr create`: resumen en español, capturas, cómo probarlo, qué quedó pendiente.
6. Dime que lo revise. Cuando yo haga merge (o te autorice a hacerlo), crea el tag `v0.<hito>.0` y haz push del tag.
7. Sugiéreme ejecutar `/clear` antes de empezar el siguiente hito.
