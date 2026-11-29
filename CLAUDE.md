# CLAUDE.md — Gamble Cats

Este archivo es la memoria permanente del proyecto. Léelo completo al inicio de cada sesión.
Documentos de referencia (léelos cuando la tarea los toque):
- `docs/GDD.md` — diseño del juego: mecánicas, números, contenido. **Es la fuente de verdad del diseño.**
- `docs/ARTE_Y_SONIDO.md` — dirección de arte, paleta, pipeline de sprites, sonido.
- `docs/ROADMAP.md` — hitos en orden, con su "Definición de terminado".

## Qué es
Gamble Cats: juego clicker incremental 2D en pixel art, ambientado en un casino. Un solo escenario:
una mamá gata en el centro; cada click llena una barra; al llenarse caen huevos; al abrirlos sale un
gatito con rareza (común → cósmico) que da dinero. Dinero → tienda de mejoras. Colección de gatos →
fichas → Renacer → Tienda VIP permanente. Minijuegos de casino (tragamonedas, dados, ruleta, blackjack,
rasca y gana). Prioridad absoluta: **sensación** (juice): animaciones, partículas, sonidos, números que crecen.

## Sobre el dueño del proyecto
- Sabe programar pero **nunca ha hecho videojuegos**. Explica brevemente los conceptos de gamedev nuevos
  (escenas, game loop, tweens, atlas, etc.) la primera vez que aparezcan, en 1–3 frases.
- Habla español. **Conversación, documentación y comentarios en español. Código (identificadores) en inglés.**
- Usa Windows 10/11. Terminal: PowerShell o Git Bash. Ten en cuenta rutas y comandos de Windows.
- Claude Code (tú) hace también los dibujos y animaciones siguiendo `docs/ARTE_Y_SONIDO.md`.

## Stack (decidido, no cambiar sin preguntar)
- **TypeScript** (strict) + **Phaser 4** + **Vite**. Proyecto creado con `npm create @phaserjs/game@latest`
  (plantilla web bundler → Vite → TypeScript). Si Phaser 4 diera un bloqueo serio, proponer Phaser 3.90 y preguntar.
- **break_eternity.js** (`Decimal`) para dinero y cualquier valor que pueda crecer sin límite.
- **Vitest** para tests de la lógica. **ESLint + Prettier**.
- **Playwright** (solo Chromium) para capturas de pantalla automáticas: así puedes *ver* tu propio trabajo.
- **pngjs** (o similar) en los scripts de `tools/` para generar PNG de sprites.
- **jsfxr** para generar efectos de sonido retro.
- Sin backend, sin cuentas, sin anuncios, sin compras con dinero real. Guardado en `localStorage`.
- Plataforma: navegador primero (GitHub Pages / itch.io). Escritorio (Steam) en un hito posterior.

## Comandos (mantener esta sección actualizada si cambian)
- `npm run dev` — servidor local con recarga en caliente.
- `npm run build` — build de producción en `dist/`.
- `npm run typecheck` · `npm run lint` · `npm run test` — deben pasar antes de cada commit.
- `npm run art` — regenera sprites/atlas desde `art/` hacia `public/assets/generated/`.
- `npm run sfx` — regenera efectos de sonido desde `tools/sfx-presets.ts`.
- `npm run snap` — capturas con Playwright en `screenshots/` (juego + galería de sprites).
- `npm run sim` — simulador de balance; imprime tiempos a cada hito de progreso.

## Arquitectura
```
src/
  main.ts                 # configuración de Phaser (640x360, pixelArt, escala FIT)
  core/                   # LÓGICA PURA, sin importar Phaser. 100% testeable.
    state.ts              # tipo GameState + estado inicial
    economy.ts            # fórmulas: costos, recompensas, clicks requeridos
    rng.ts                # PRNG con semilla (mulberry32/sfc32). TODA la aleatoriedad pasa por aquí
    rarity.ts             # tirada de rareza + variantes, aplicando suerte
    upgrades.ts           # compra y efectos de mejoras
    rebirth.ts            # cálculo de fichas y reset
    minigames/            # reglas puras de cada minijuego (pagos, probabilidades)
    save.ts               # serializar, versionar, migrar, exportar/importar
    events.ts             # bus de eventos tipado (core → presentación)
    format.ts             # formato de números (1.23K, 4.5M, 7.8aa..., científica)
    tick.ts               # avance del tiempo (auto-clicks, combos, buffs, cooldowns)
  data/                   # CONTENIDO como datos: rarezas, gatos, mejoras, VIP, eventos, logros
    cats/                 # un archivo por gato (datos), índice en cats/index.ts
  scenes/                 # Boot, Preload, CasinoScene (el escenario), UIScene (HUD superpuesto)
  ui/                     # componentes reutilizables: Button, Panel(9-slice), ScrollList, Tooltip, Modal, Toast, Tabs
  fx/                     # juice: floatingText, particles, screenShake, rollingCounter, revealSequence, flash
  minigames/              # presentación de cada minijuego (modal sobre el mismo escenario)
  audio/                  # gestor de sonido (variación de tono, límites de voces, volumen)
  i18n/                   # es.json, en.json, t('clave', {vars})
art/
  palette.ts              # la paleta oficial (ver ARTE_Y_SONIDO.md). Ningún color fuera de ella
  sprites/                # sprites definidos como texto (DSL), un archivo por grupo
  png/                    # PNG dibujados a mano (Aseprite/LibreSprite) que se incluyen en el atlas
tools/                    # build-sprites.ts, build-sfx.ts, sim.ts, snap.ts, gallery.html
tests/                    # tests de Vitest (espejo de src/core)
public/assets/generated/  # salida de `npm run art` y `npm run sfx` (SÍ se commitea)
```

### Reglas de arquitectura
1. **`src/core` nunca importa Phaser.** La presentación escucha eventos del core (`egg:dropped`,
   `cat:revealed`, `money:changed`, `upgrade:bought`...) y anima. La lógica no espera animaciones.
2. **El contenido es data-driven.** Añadir un gato, mejora o logro = añadir un objeto en `src/data/` +
   textos en `i18n/` + sprite en `art/`. Cero cambios en la lógica. Usa `/nuevo-gato` y `/nueva-mejora`.
3. **Todos los números de balance viven en `src/data/` o `src/core/economy.ts`** (constantes con nombre),
   nunca "números mágicos" en escenas.
4. **Dinero siempre `Decimal`.** Contadores (clicks, huevos, cantidad de gatos) pueden ser `number`.
5. **Todo texto visible pasa por `t()`**. Nada de strings visibles hardcodeados. Ambos idiomas siempre completos.
6. **Aleatoriedad solo vía `core/rng.ts`**, con semilla inyectable en tests.
7. **Guardado nunca debe perderse**: guardar cada 15 s, al cambiar de pestaña (`visibilitychange`) y al
   cerrar; mantener copia de respaldo del guardado anterior; campo `version` + migraciones; exportar/importar
   como texto base64. Un guardado corrupto no debe romper el juego (cargar respaldo y avisar).
8. Juego **solo de clicks activos**: no hay progreso offline. Al volver tras estar fuera no se calcula nada.
   El auto-click (mejora) solo corre mientras la pestaña está abierta y visible.
9. Rendimiento: pools de objetos para partículas y textos flotantes; limitar a ~200 partículas y
   ~40 textos flotantes simultáneos; 60 FPS en un portátil normal.

## Pixel art en Phaser (no negociable)
- Resolución base **640×360**, `pixelArt: true`, `roundPixels: true`, escala `FIT` centrada. El CSS del canvas con
  `image-rendering: pixelated`.
- Posiciones de sprites en enteros. Nada de rotaciones o escalas que rompan los píxeles salvo efectos
  breves de "juice" (squash & stretch, pops), que se permiten.
- Fuente pixel con soporte completo para español (á é í ó ú ü ñ ¡ ¿). Verificarlo con una captura.

## Cómo trabajar
- **Un hito del ROADMAP a la vez.** Antes de empezar un hito: lee su sección, propón un plan corto
  (lista de pasos y archivos) y espera mi OK. Al terminar: corre checks, `npm run snap`, mira las capturas
  tú mismo, y muéstrame qué cambió y cómo probarlo.
- Si algo del GDD no está claro o choca con otra parte, **pregunta** antes de inventar. Si decides algo
  menor, anótalo en `docs/GDD.md` (sección "Registro de decisiones").
- Después de cambios visuales, **siempre** genera capturas (`npm run snap`) y revísalas antes de decir que está listo.
- Cuando cambies números de balance, corre `npm run sim` y reporta el antes/después.
- No instales dependencias nuevas sin decir para qué. Prefiere pocas dependencias.
- Tests obligatorios para todo `src/core` (economía, rarezas con semilla, guardado/migración, renacer, pagos de minijuegos).

## Git y GitHub
- Repo: `gamble-cats` en la cuenta de GitHub del dueño, creado con `gh repo create`.
- `main` siempre jugable y desplegada en GitHub Pages por GitHub Actions.
- Una rama por tarea: `feat/m2-barra-progreso`, `fix/guardado-corrupto`, `art/gatos-epicos`, `chore/ci`.
- Commits pequeños con Conventional Commits y descripción en español:
  `feat: añadir caída de huevos con rebote`, `fix: ...`, `art: ...`, `balance: ...`, `docs: ...`, `chore: ...`.
- Antes de cada commit: `npm run typecheck && npm run lint && npm run test`.
- Al cerrar un hito: abrir PR con `gh pr create` (resumen, capturas, cómo probar). **El dueño revisa y hace
  merge**; si me lo pide explícitamente, puedes hacer merge tú. Luego tag `v0.<hito>.0`.
- Nunca commitear `node_modules/`, `dist/`, `screenshots/`, ni archivos `.env`. Nunca `git push --force` a `main`.
- CI (`.github/workflows/ci.yml`): typecheck, lint, test, build en cada PR. Deploy a Pages al hacer merge en `main`.

## Diseño responsable (importante)
Los minijuegos usan solo **dinero del juego**. Nunca dinero real, nunca compras, nunca cajas de botín pagadas.
Mostrar las probabilidades reales en el juego (Catdex y cada mesa). Opción "Reducir efectos" (sin destellos
ni temblores) para fotosensibilidad. El enganche viene del juice y la progresión, no de engañar al jugador.
