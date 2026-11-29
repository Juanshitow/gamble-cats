---
description: Corre el simulador de balance y compara con el ritmo objetivo
argument-hint: [cambio de balance a probar]
---

Corre `npm run sim` y compara los tiempos con la tabla de ritmo objetivo de `docs/GDD.md` §11. $ARGUMENTS

Muéstrame una tabla: momento · objetivo · resultado actual · ✅/❌.
Si hay ❌, propón máximo 3 cambios de números (en `src/data/` o `src/core/economy.ts`), explica por qué,
simula cada uno y muestra el resultado. No apliques nada sin mi OK. Si aplico, commit `balance: ...` y
actualiza los números en el GDD.
