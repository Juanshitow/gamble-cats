# CLAUDE.md — Gamble Cats

Este archivo es la memoria permanente del proyecto. Léelo completo al inicio de cada sesión.
Documentos de referencia (léelos cuando la tarea los toque):
- `docs/GDD.md` — diseño del juego: mecánicas, números, contenido. **Es la fuente de verdad del diseño.**
- `docs/ARTE_Y_SONIDO.md` — dirección de arte, paleta, pipeline de sprites, sonido.
- `docs/ROADMAP.md` — hitos en orden, con su "Definición de terminado".
- `CHANGELOG.md` — qué cambió en cada versión, contado para jugadores: sin nombres de archivos ni palabras técnicas, y sin contar el final.

## Qué es
Gamble Cats: juego clicker incremental 2D en pixel art, ambientado en un casino. Un solo escenario:
una mamá gata en el centro; cada click llena una barra; al llenarse caen huevos; al abrirlos sale un
gatito con rareza (común → cósmico) que da dinero. Dinero → tienda de mejoras. Colección de gatos →
fichas → Renacer → Árbol Cósmico (mejoras permanentes). Minijuegos de casino (tragamonedas, dados, ruleta, blackjack,
rasca y gana). Desde el Hito 9 tiene historia: estás encerrado en el casino hasta pagarle una deuda a su dueño (GDD §12b).
Prioridad absoluta: **sensación** (juice): animaciones, partículas, sonidos, números que crecen.

## Sobre el dueño del proyecto
- Sabe programar pero **nunca ha hecho videojuegos**. Explica brevemente los conceptos de gamedev nuevos
  (escenas, game loop, tweens, atlas, etc.) la primera vez que aparezcan, en 1–3 frases.
- Habla español. **Conversación, documentación y comentarios en español. Código (identificadores) en inglés.**
- Usa Windows 10/11. Terminal: PowerShell o Git Bash. Ten en cuenta rutas y comandos de Windows.
- Claude Code (tú) hace también los dibujos y animaciones siguiendo `docs/ARTE_Y_SONIDO.md`. Estilo vigente: "art déco
  felino con neón" (§15). Antes de dibujar cualquier cosa, usa la skill `estilo-gamble-cats`.

## Stack (decidido, no cambiar sin preguntar)
- **TypeScript** (strict) + **Phaser 4** + **Vite**. Proyecto basado en la plantilla oficial
  `phaserjs/template-vite-ts` (la misma que instala `npm create @phaserjs/game@latest` → Vite → TypeScript).
  Si Phaser 4 diera un bloqueo serio, proponer Phaser 3.90 y preguntar.
- Versiones (Hito 0): Node 26 LTS, Phaser 4.2.1, Vite 8, TypeScript **6.0** (no 7: typescript-eslint aún no
  lo soporta), Vitest 5, ESLint 10. Los scripts de `tools/*.ts` corren con `node` directo (type stripping), sin tsx.
- **Skills de Phaser**: `.claude/skills/phaser-*/` es la documentación oficial de Phaser 4 para agentes
  (MIT, copiada de `phaserjs/phaser@02d8931`, licencia en `.claude/skills/PHASER-LICENSE.md`). Consúltalas antes
  de escribir código de Phaser: muchos ejemplos de internet son de Phaser 3 (ver `phaser-v3-to-v4-migration`).
- **break_eternity.js** (`Decimal`) para dinero y cualquier valor que pueda crecer sin límite.
- **Vitest** para tests de la lógica. **ESLint + Prettier**.
- **Playwright** (solo Chromium) para capturas de pantalla automáticas: así puedes *ver* tu propio trabajo.
- **pngjs** (o similar) en los scripts de `tools/` para generar PNG de sprites.
- **jsfxr** para generar efectos de sonido retro.
- Sin backend, sin cuentas, sin anuncios, sin compras con dinero real. Guardado en `localStorage`. (En la `v1.1.0` habrá una
  copia opcional en la nube, sin cuentas: ver el ROADMAP.)
- Plataforma: navegador primero (GitHub Pages / itch.io). Escritorio (Steam) en un hito posterior.

## Comandos (mantener esta sección actualizada si cambian)
- Primera vez: `npm install` y `npx playwright install --only-shell chromium` (Chromium sin ventana para `snap`).
- `npm run dev` — servidor local con recarga en caliente (http://localhost:8080). Abre en el menú; con `?nointro` en la dirección
  (http://localhost:8080/?nointro) va directo al casino, con la intro por vista.
  **Barra de desarrollo** (tecla º o la pestañita DEV): comandos como `dinero +1M`, `fichas 500`, `nivel 30`, `deuda 3`,
  `mesas`, `tutorial`, `gratis`, `reiniciar`, y botones para cada acción de depuración (`src/debug/devBar.ts` y
  `devCommands.ts`). Solo existe en desarrollo: el build no la trae, y Playwright no la ve salvo con `?devbar`.
- `npm run build` — build de producción en `dist/` · `npm run preview` — sirve ese build.
- `npm run typecheck` · `npm run lint` · `npm run test` — deben pasar antes de cada commit.
  `lint` = ESLint + `prettier --check`; `npm run format` arregla el formato.
- `npm run snap` — (`-- --only=casino,juice` corre solo esas secciones; son independientes y se pueden correr
  varias a la vez en procesos separados, de a dos: base, menu, tutorial, intro, deuda, final, tienda, eventos, renacer, casino, rasca, tragamonedas, dados, ruleta, blackjack, juice, ajustes, secuencias, galeria)
  capturas con Playwright en `screenshots/`: el tutorial del Crupier jugado de verdad en los dos idiomas (sección tutorial: láminas
  `guia-inicio`, `guia-visitas`, `en-guia-*` y `guia-tira`; comprueba que lo oscuro no se toca, que el reloj se congela y que SALTAR
  cierra solo una lección; en las demás secciones se da por visto con `skipGuide()`), la pantalla de carga
  y cómo pasa al menú (`game-carga`), el bucle completo a 1× y 2× (clicks,
  huevo, tarjeta; comprueba que la tarjeta espera el click), recarga (y comprueba que se guardó), partida
  de muestra con huevos de cada rareza, canasta llena (100 huevos), inglés, guardado corrupto, el juice
  (`juice-tira.png` y `juice-huevo.png`: tiras de fotogramas; monedas, subida de nivel, Reducir
  efectos), las secuencias de revelación por rareza (`secuencia-*.png`), el Catdex (`game-catdex*.png`:
  grilla, desplazada, fichas, probabilidades, inglés), la Tienda (`game-tienda*.png`: cajón, tooltip, x10,
  habilidades, inglés) y su juice (`game-regalo`, `game-accesorio`, `game-combo`, `game-hora-feliz`, `game-lluvia`,
  `game-habilidades`), la Patita Barredora y la columna de últimos gatos (`game-barrido`, `game-columna`),
  el menú (sección menu, en los dos idiomas y con Reducir efectos: `menu-nuevo`, `menu-continuar`, `menu-ajustes*`, `menu-partida-nueva`,
  `menu-manana`, `menu-tira-intro` y `menu-*entrar` (las transiciones); comprueba que el tiempo se congela, que Continuar sigue con la
  misma partida, que se puede cargar una copia ahí mismo y que la partida nueva empieza de cero),
  la intro (sección intro: las ocho páginas jugadas click a click en los dos idiomas y con Reducir efectos: `intro-paginas`,
  `en-intro-paginas` e `intro-reducido-paginas` (cómo termina cada momento), `intro-tira` (lo que se mueve) e `*-final` (se convierte en el
  juego); `intro-partida-nueva`: sale sola una sola vez; las demás secciones abren el juego con `?nointro`, directo en el casino),
  la deuda (sección deuda, en los dos idiomas: `game-deuda*`: presentación, puerta, ventana, abono, alcanza, rendija, pagada, renacer (la
  casilla), puerta-lista, tras-renacer, reducido; `game-candado-tira`; `game-baron`: las escenas de los pagarés 2 a 5; `game-en-*`; comprueba
  lo abonado, las fichas y que renacer no pierde nada), el final (sección final: las seis páginas en los dos idiomas y con
  Reducir efectos: `fin-paginas`, `en-fin-paginas`, `fin-reducido-paginas`, `fin-tira` y `*-final`; `game-final-puerta` y
  `game-final-despues`: la salida antes y después, el Barón en el Catdex y los botones de Ajustes; `game-en-final-*`), los eventos (`game-crupier`, `game-rueda*`, `game-ficha*`, `game-frenesi*`, `game-huevo-gordo*`, `game-pausa-*` (comprueba que la tarjeta y la Rueda congelan los buffs), `game-logro*`,
  `game-catdex-logros`, `game-en-rueda`), el renacer (`game-renacer*`: candado, aviso, botón, canje, confirmación, Árbol
  tras renacer; `renacer-tira.png`: la animación; `game-en-renacer*`), el Árbol Cósmico (`game-salon*`: árbol, nodo,
  compras, bloqueado; `salon-tira.png`: la transición; `game-en-salon`), la Sala VIP (sección casino: `game-puerta-cerrada`,
  `game-puerta-espera` (cerrada hasta ver el Árbol), `puerta-tira.png`: se abre tras el primer renacer; `game-salon-regalo-cerrado` y
  `game-salon-mesa`: el regalo en el Árbol; `sala-tira.png`: el telón y la tela que vuela; `game-sala*`: lista, espera, gratis;
  `game-casino*`: las luces de la puerta; `game-en-sala`), el Rasca y Gana (sección rasca: `game-rasca*`: ventana, raspando, resultado, premio;
  `rasca-tira.png`; `game-casino-crupier`; `game-en-rasca`), la Tragamonedas (sección tragamonedas: `game-tragamonedas*`: ventana,
  nada, suspenso, campanas, jackpot; `tragamonedas-tira.png` y `tragamonedas-jackpot-tira.png`; `game-sala-tragamonedas*`;
  `game-salon-tragamonedas`; `game-en-tragamonedas`), los Dados (sección dados: `game-dados*`: ventana, cobrar o arriesgar,
  suspenso, máximo, siete, empate; `dados-tira.png` y `dados-maximo-tira.png`; `game-sala-dados*`; `game-salon-dados`;
  `game-en-dados*`), la Ruleta (sección ruleta: `game-salon-ruleta*`: cerrada, a la venta, comprada; `game-sala-ruleta`;
  `game-ruleta*`: ventana, fichas, probabilidades, cerca (la cámara acercada), resultado, pleno, cero, perdida, reducido;
  `ruleta-tira.png`; `game-en-ruleta*`), el Blackjack (sección blackjack: `game-salon-blackjack*`; `game-sala-blackjack`;
  `game-blackjack*`: ventana, fichas, probabilidades, mano, resultado, decide, doblar, doblado, natural, pasaste, empate,
  casa-blackjack, suspenso, casa-se-pasa, reducido; `blackjack-tira.png`, `blackjack-natural-tira.png` y `blackjack-casa-tira.png`; `game-en-blackjack*`), los
  ajustes y las estadísticas (sección ajustes: `game-ajustes*`: cajón, notación científica; `game-copia*`: guardar una copia, con otra
  ventana, cargada; `game-cargar*`: vacía, inválida, confirmar; `game-borrar*` y `game-borrada`; `game-catdex-estadisticas`; `game-en-ajustes`,
  `game-en-copia`, `game-en-cargar*`, `game-en-borrar*`; comprueba que la copia llega al portapapeles, que un texto roto no toca nada y
  que un doble click no borra) y la galería (`gallery-1.png`, `-2`…). También comprueba qué canción suena en cada momento
  (`window.__gc.music()`: el casino, el Frenesí, el Barón, la intro y el final). Falla si hay errores en consola o si no cargó algún sonido;
  si se traba, deja `error-N.png` con cada página abierta y escribe en qué estaba su partida.
  Las escenas publican puntos clickeables con `registerSnapPoint` y, solo en desarrollo, acciones como `window.__gc.actions.showcase()`,
  `skipGuide()` (tutorial visto), `abilitiesVisit()`, `rebirthVisit()` o `debtVisit()` (al Crupier le toca explicar las habilidades, Renacer o la deuda),
  `debtDemo()` (segundo pagaré por la mitad), `endingDemo()` (toda la deuda pagada y el final sin ver), `ending(n)` (el final desde esa página), `fundNote()` (dinero justo para terminar el pagaré), `payNote()` (lo paga),
  `shopDemo()` (Tienda comprada), `readyAbilities()`, `spawnChip()`, `summonDealer()`, `dealerTable()` (el Crupier con una jugada gratis), `freeSpin()`, `eventBuffs()`, `fatEgg()` (el próximo huevo es el gordo),
  `readyRebirth()` (inventario para ~160 fichas), `almostRebirth()` (lo mismo sin rehacer las escenas: el próximo gato avisa), `richChips()` (+5000 fichas), `casinoDemo()` (Rasca y Gana comprado),
  `freePlay()`, `tableWaiting()` o `luckyCard()` (tarjeta con tres 7), `slotsDemo()` (las dos mesas compradas), `slotsFree()`,
  `slotsJackpot()`, `slotsTension()` o `slotsLose()` (tiradas a medias: se retoman al abrir la Tragamonedas),
  `diceDemo()` (Dados comprados), `diceFree()`, `diceWin()` o `diceHot()` (ganada y sin cobrar: con 0 y con 4 dobles),
  `diceJackpot()` (quinto doble), `diceLose()` (7 a 7) o `diceTie()` (empate y otra vez), `rouletteReady()` (dos mesas: el
  cero verde a la venta), `rouletteDemo()` (Ruleta comprada), `rouletteFree()`, y tiradas a medias con fichas repartidas:
  `rouletteNumber()` (pleno al 17 con el rojo y su docena), `rouletteWin()` (rojo y una columna, sale el 32),
  `rouletteLose()` (rojo y la primera docena, sale el 15) o `rouletteZero()` (una docena, el negro y el 26: sale el 0),
  `blackjackReady()` (la rama ♠ comprada hasta el Combo Eterno), `blackjackDemo()` (Blackjack comprado), `blackjackFree()`, y
  manos a medias: `blackjackDecide()` (12 contra un 6), `blackjackDouble()` (11 contra un 7), o ya jugadas, que la ventana
  muestra: `blackjackNatural()`, `blackjackBust()`, `blackjackHouseBust()` (la casa pide con 16 y se pasa), `blackjackPush()` o
  `blackjackHouseNatural()`
  (`src/debug/snapHooks.ts`, `src/debug/showcase.ts`).
- `npm run art` — valida el arte de `art/` y regenera atlas, animaciones, siluetas, fondos y fuentes en
  `public/assets/generated/`. Si hay errores no escribe nada. Galería: http://localhost:8080/tools/gallery.html
  (con `npm run dev` corriendo). Arriba de todo, los sonidos con botón ▶ para escucharlos.
- `npm run intro` (`-- street hall` para algunas páginas) — separa en capas las ilustraciones de la intro y del final (`bocetos/gemini/`, fuera de git)
  con las recetas de `tools/intro/` y las escribe en `public/assets/intro/` y `src/scenes/intro/layers.json`. Solo hace falta si cambia una
  ilustración. Para verla: `intro` o `final` en la barra de desarrollo, o `intro 5` para empezar por la quinta página.
- `npm run peek -- <escala> <id[:anim[:frame]]>…` — vista previa rápida de sprites ampliados en `screenshots/peek.png`, sin
  regenerar el atlas (`anim:*` = todos sus frames; `bg:<fondo> x y w h` recorta un fondo). Para mirar mientras se dibuja.
- `npm run sfx` — regenera los efectos de sonido desde `tools/sfx-presets.ts`: el paquete comprimido que baja el juego
  (`sfx/pack.bin`) y los `.wav` de respaldo. Se escuchan en la galería, comprimidos y originales.
- `npm run music` (`-- lounge chase` para algunas) — toca la partitura de `tools/music/` y la guarda comprimida en
  `public/assets/generated/music/` (tarda unos 15 s). Con `--wav` deja una copia para escuchar en `bocetos/musica/`. También están en la galería.
- `npm run promo` (`-- cover menu shots` para algunas partes) — el material de la página de itch.io, en `docs/itch/`: portada, capturas
  en los dos idiomas y GIF (tarda unos 3 min). Filma el juego de verdad con el reloj parado, así cada cuadro cae justo. Los textos y cómo
  llenar el formulario están en `docs/itch/README.md`.
- `npm run itch` — compila y arma `release/gamble-cats-<versión>.zip`, listo para subir a itch.io (la versión sale de `package.json`).
  Antes revisa los límites de itch.io. Cómo publicarlo y qué probar: `docs/itch/README.md`.
- `npm run sim` — simulador de balance: 20 partidas de 60 min de jugadores simulados (4,5 clicks/s) que compran lo que
  más rinde; imprime la mediana (y p10–p90) de cada hito de progreso del GDD §11, de dónde sale el dinero de cada partida
  (jugar, habilidades, eventos, casino), la espera más larga sin poder comprar y si cumple el objetivo. Juega 3
  renaceres comprando en el Árbol Cósmico; `--rebirths=N` cambia cuántos (0 = sin renacer), `--detail` muestra qué compró,
  `--casino=0.25` juega al Rasca y Gana apostando el 25%. También imprime cuándo se paga cada pagaré de la deuda; para ver los cinco:
  `--minutes=200 --rebirths=5 --seeds=12`. Usa la mitad de los núcleos (`tools/lib/sim-worker.ts`).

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
    debt.ts               # la deuda con el Barón: cuánto falta y qué pasa al abonar
    minigames/            # reglas puras de cada minijuego (pagos, probabilidades)
    save.ts               # serializar, versionar, migrar, exportar/importar
    events.ts             # bus de eventos tipado (core → presentación)
    format.ts             # formato de números (1.23K, 4.5M, 7.8aa..., científica)
    tick.ts               # avance del tiempo (auto-clicks, combos, buffs, cooldowns)
    tutorial.ts           # qué lección del Crupier toca y cuándo termina cada paso
    game.ts               # acciones del jugador (click a Mamá, tocar huevo): cambian el estado y emiten eventos
  data/                   # CONTENIDO como datos: rarezas, gatos, mejoras, VIP, eventos, logros
    cats/                 # un archivo por gato (datos), índice en cats/index.ts
  session.ts              # une core y navegador: carga el guardado, crea el GameCore, autosave, idioma
  scenes/                 # Boot, Preload, MenuScene (la fachada de la intro como menú), CasinoScene (el escenario), UIScene (HUD + tarjeta, superpuesta), GuideScene (el
                          #   tutorial, encima de todas; guideLink.ts: qué puede iluminar y cuándo puede hablar), StoryScene (el marco y el texto de la intro y del final) con
                          #   IntroScene + intro/ y EndingScene + ending/ (una página por archivo; intro/stage.ts pone las
                          #   ilustraciones como HTML sobre el canvas)
  debug/                  # snapHooks (window.__gc para `npm run snap`), showcase (partida de muestra)
  ui/                     # componentes reutilizables: Button, Panel(9-slice), Dialog, ScrollList, Tooltip, Toast, Tabs
                          #   y textField.ts: HTML, porque en el canvas no se puede pegar texto; loadingScreen.ts: la carga (index.html)
  fx/                     # juice: floatingText, particles, screenShake, rollingCounter, revealSequence, flash
  minigames/              # presentación: la Sala VIP (lounge.ts) y la ventana de cada minijuego
  audio/                  # sfx.ts: efectos (variación de tono, límites de voces, volumen); sfxPack.ts: todos en un
                          #   archivo; music.ts: qué canción suena y los cambios sobre el pulso (las medidas, en data/music.ts)
  i18n/                   # es.json, en.json, t('clave', {vars})
art/
  palette.ts              # la paleta oficial (ver ARTE_Y_SONIDO.md). Ningún color fuera de ella
  index.ts                # registro: todo lo que `npm run art` genera (sprites, fondos, fuentes)
  assetKeys.ts            # nombres/rutas de lo generado; los comparten tools/ y las escenas
  sprites/dsl.ts          # el DSL: leyenda estándar, transformaciones y validación
  sprites/canvas.ts       # PixelCanvas: lienzo con primitivas para dibujos grandes (fondos)
  sprites/volume.ts       # volumen y luz de los sprites: volume, rimLight (filo de neón), softOutline
  sprites/objectKit.ts    # objetos e íconos: finishIcon (contorno), catMark, chipFace, spinFrames, catEgg
  sprites/                # sprites como texto, un archivo por grupo (mom, eggs, items, ui, cats/...)
  backgrounds/            # fondos (casino.ts frontal, casinoTop.ts cenital, pieces.ts compartidas) y su
                          #   layout compartido con el juego (casinoLayout.ts); light.ts (luz de neón), deco.ts
                          #   (telas, columnas, papel tapiz, máquinas) y sky.ts (cielo del Árbol y la galaxia)
  fonts/                  # fuente bitmap propia gc_small (DSL de letras)
  png/                    # PNG dibujados a mano (Aseprite/LibreSprite) que se incluyen en el atlas
tools/                    # build-sprites.ts, build-intro.ts, peek.ts, build-sfx.ts, build-music.ts (+ music/), build-promo.ts, build-itch.ts, sim.ts, snap.ts, gallery.html (+ lib/, y
                          #   intro/: cómo se separa en capas cada página de la intro)
tests/                    # tests de Vitest (espejo de src/core)
public/assets/generated/  # salida de `npm run art`, `npm run sfx` y `npm run music` (SÍ se commitea)
```

### Reglas de arquitectura
(ESLint hace cumplir la #1 y la #6: falla si `src/core` importa `phaser` o si alguien usa `Math.random`.)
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
- Antes de cada tag, la versión tiene su parte en `CHANGELOG.md`, con la fecha.
- Nunca commitear `node_modules/`, `dist/`, `screenshots/`, ni archivos `.env`. Nunca `git push --force` a `main`.
- CI (`.github/workflows/ci.yml`): typecheck, lint, test, build en cada PR. Deploy a Pages al hacer merge en `main`.

## Diseño responsable (importante)
Los minijuegos usan solo **dinero del juego**. Nunca dinero real, nunca compras, nunca cajas de botín pagadas.
Mostrar las probabilidades reales en el juego (Catdex y cada mesa). Opción "Reducir efectos" (sin destellos
ni temblores) para fotosensibilidad. El enganche viene del juice y la progresión, no de engañar al jugador.
