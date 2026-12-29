# Gamble Cats — Roadmap

Un hito a la vez. Cada hito = una o varias ramas `feat/mX-...` → PR → merge en `main` → tag `v0.X.0`.
Al final de cada hito el juego debe **abrir y funcionar** en `npm run dev` y en GitHub Pages.
Marca las casillas a medida que avances (Claude Code las actualiza).

---

## Hito 0 — Entorno y esqueleto  `v0.0.0`
- [x] Verificar herramientas en Windows: `git`, `node` (LTS), `npm`, `gh` (autenticado). Instalar con
      `winget` lo que falte **pidiendo permiso antes**. *(Node 26 LTS y gh 2.106 instalados con winget.)*
- [x] Crear proyecto con `npm create @phaserjs/game@latest` (Vite + TypeScript) en la carpeta actual,
      conservando los archivos del kit (`CLAUDE.md`, `docs/`, `.claude/`). *(Misma plantilla clonada directo:
      el CLI solo es interactivo. Ver registro de decisiones del GDD.)*
- [x] Si el repositorio de Phaser trae la carpeta `skills/` para agentes de IA, copiar las relevantes a
      `.claude/skills/phaser/` (y anotarlo en CLAUDE.md). *(21 skills en `.claude/skills/phaser-<tema>/`.)*
- [x] TypeScript strict, ESLint, Prettier, Vitest, Playwright (Chromium), estructura de carpetas de CLAUDE.md.
- [x] Config de Phaser: 640×360, pixelArt, roundPixels, escala FIT, fondo `night_1`.
- [x] Escena de prueba: paleta completa en cuadritos + texto de prueba + un rectángulo que reacciona al click.
- [x] `npm run snap` funcionando (captura el juego).
- [x] `git init`, `.gitignore`, `gh repo create gamble-cats --public --source=. --push` (preguntar público/privado).
- [x] GitHub Actions: CI (typecheck, lint, test, build) y deploy a GitHub Pages desde `main` (con `base` correcto en Vite).
- [x] README en español: qué es, cómo correrlo, enlace a la versión jugable.
**Terminado cuando:** el dueño abre el link de GitHub Pages y ve la escena de prueba.

## Hito 1 — Pipeline de arte y aprobación de estilo  `v0.1.0`
- [x] `art/palette.ts`, `art/sprites/dsl.ts`, `tools/build-sprites.ts` (validación + PNG + atlas + siluetas).
- [x] `tools/gallery.html` + captura en `npm run snap`.
- [x] Fuente pixel con español verificado. *(Fuente bitmap propia `gc_small`.)*
- [x] Primeros borradores: Mamá (idle + click), huevo común, huevo legendario, 3 gatos (Michi Pan, Crupier, Rey del Póker), una moneda.
      *(Extra: cojín de Mamá, íconos del Catdex con silueta, panel dorado 9-slice.)*
- [x] Fondo del casino v1 (puede ser simple). *(Con luces de tragamonedas animadas.)*
- [x] **Parar y mostrar capturas al dueño.** Iterar hasta que apruebe el estilo. Anotar en ARTE_Y_SONIDO.md lo aprendido.
      *(Aprobado el 2026-12-02 tras una iteración: Mamá 96×96, huevos 24×30, menús desplegables en vez de
      paneles fijos, vista frontal elegida y cenital guardada. Ver ARTE_Y_SONIDO.md §8.)*
**Terminado cuando:** el dueño dice "este es el estilo".

## Hito 2 — Bucle principal  `v0.2.0`
- [x] `core/state`, `core/rng`, `core/economy`, `core/rarity`, `core/format`, `core/events` con tests.
      *(Más `core/game.ts`: las acciones click a Mamá y tocar huevo. Nivel de Mamá ya funciona.)*
- [x] Click a Mamá → barra → caída de huevo con rebote → click → revelación simple → dinero.
      *(Huevos de 1–3 toques con grietas que caen al azar por el fieltro, hasta 100 a la vez; la tarjeta
      espera el click; los 24 gatos en datos, 21 con silueta "?" hasta el Hito 4.)*
- [x] HUD: dinero con contador rodante, barra con clicks n/N.
- [x] `core/save`: autosave, respaldo, versión, migraciones, export/import (con tests).
      *(Export/import sin botón hasta Ajustes, Hito 9. Guardado corrupto → respaldo + aviso.)*
- [x] i18n básico (es/en) con selector temporal.
**Terminado cuando:** se puede jugar el bucle, recargar la página y seguir donde estaba.

## Hito 3 — Juice, primera pasada  `v0.3.0`
- [x] Squash & stretch, textos flotantes, partículas, brillo de barra, monedas volando al contador.
- [x] Gestor de audio + `npm run sfx` con los primeros 12 sonidos.
- [x] Ajuste "Reducir efectos".
**Terminado cuando:** clickear 30 segundos se siente adictivo (lo juzga el dueño).

## Hito 4 — Rarezas, gatos y Catdex  `v0.4.0`
- [x] 7 rarezas con pesos y suerte; variantes dorado/holo.
      *(Variantes generadas por `npm run art` a partir del idle; re-balance de pesos en el Hito 5.)*
- [x] Los 24 gatos del GDD (sprites + textos es/en), huevos de las 7 rarezas.
      *(Más 5 gatos de bocetos del dueño: 29 en total.)*
- [x] Secuencias de revelación escaladas (GDD §9.2), banner "¡NUEVO!".
- [x] Catdex con siluetas, conteos, sellos de variantes, tabla de probabilidades actual.
- [x] Comando `/nuevo-gato` probado.
      *(Con los 5 gatos reales del dueño en vez de uno de prueba que luego se borra.)*
**Terminado cuando:** sacar un Legendario da piel de gallina.

## Hito 5 — Tienda y economía  `v0.5.0`
- [x] Las 10 mejoras + 3 habilidades del GDD, x1/x10/MAX, tooltips, mejoras pagables brillan.
      *(10 mejoras: Toque de Midas reemplaza a Canasta Grande, Imán de Fichas pasa al Hito 6 y entra la
      Patita Barredora, pedido del dueño, junto con la revelación rápida: tarjeta solo para lo nuevo o raro.)*
- [x] Críticos, combo con medidor que arde, auto-patita, nivel de Mamá con celebraciones.
      *(Con un accesorio nuevo de Mamá cada 5 niveles.)*
- [x] `npm run sim` (jugador simulado que compra la mejor relación costo/beneficio) y ajuste al ritmo del GDD §11.
      *(Rebalanceado después de la revelación rápida: barra ×1.4, dinero de Mamá ×1.2, Hora Feliz $1,5K.)*
**Terminado cuando:** el sim cumple el ritmo objetivo y el dueño quiere "una mejora más".

## Hito 6 — Eventos  `v0.6.0`
- [x] Ficha Dorada con sus premios, Frenesí, Click Furioso, Rueda de la Fortuna gratis, Visita del Crupier.
      *(Más el Imán de Fichas en la Tienda. La Rueda no gira: la recorre una luz. Rebalance por los
      eventos: barra ×1.6, Hora Feliz $5K.)*
- [x] Popups de hitos y logros (GDD §12).
      *(Con la pestaña Logros en el Catdex. Guardado v4.)*
**Terminado cuando:** aparece una Ficha Dorada y el dueño corre a clickearla.

## Hito 7 — Renacer y Tienda VIP  `v0.7.0`
- [x] Mesa de Canje en vivo (lotes, bono de set), cálculo de fichas con tests.
- [x] Reset correcto (qué se pierde / qué se conserva) con tests.
- [x] Animación de renacimiento + Tienda VIP con todas sus mejoras (las de las mesas pasan al Hito 8).
- [x] Re-balance con el sim incluyendo 3 renaceres (25,4 → 16,7 → 10,3 min).
- [x] Salón VIP en forma de árbol (segundo PR, boceto del dueño): ruleta cósmica detrás de Mamá, 4 ramas por
  palo con 17 nodos y las mesas del Hito 8 en las puntas; sim: 25,4 → 15,5 → 12,7 min.
**Terminado cuando:** el segundo renacer se siente notablemente más rápido.

## Hito 8 — Casino  `v0.8.0`
Uno por PR, en este orden: Rasca y Gana → Sala VIP → Tragamonedas → Dados → Ruleta → Blackjack.
Cada mesa: lógica pura con test de RTP por simulación (semilla fija), su mueble en la Sala VIP al desbloquearla,
ventana con juice propio y su nodo en el Salón VIP.
- [x] Base común: apuesta, espera proporcional, jugada gratis del Crupier y ventana (GDD §8).
- [x] Rasca y Gana, Bolsillos Profundos y Crupier Amigo (este se compra después de los Dados).
- [x] Sala VIP (boceto del dueño): la puerta en el escenario, la sala con telón, el puesto grande del Rasca y
  Gana y las otras 4 mesas tapadas con su candado.
- [x] Tragamonedas: rodillos con tiras reales, palanca, suspenso, jackpot con su logro y Maneki arriba de la máquina.
- [x] Dados (Doble o Nada): Dadito es la casa, escalera de dobles hasta ×64, último dado con suspenso y su logro.
- [x] Ruleta europea (el cero verde del Árbol Cósmico, al tener 2 mesas): la Gata Ruleta tira la bola, la cámara se
  acerca en los rebotes y su logro "Pleno". Después, a pedido del dueño: fichas repartidas por todo el tapete (con
  columnas), la mesa casi a pantalla completa y las probabilidades en un desplegable.
- [x] Blackjack: una mano contra el Crupier (pedir, plantarse, doblar; la casa se planta en 17 y espía con As o 10),
  cartas con figuras de gato que se dan vuelta, en primera persona, y suspenso solo cuando importa; 98,91%.
**Terminado cuando:** los 5 minijuegos funcionan y sus RTP coinciden con el GDD ±0.5%.

## Rediseño de arte — "art déco felino con neón"  `v0.8.5`
Pedido del dueño antes del pulido: un pixel art más prolijo, completo y propio. Reglas en
`docs/ARTE_Y_SONIDO.md` §15 y en la skill `estilo-gamble-cats`. Un PR por fase; el juego queda jugable en todas.
- [x] Prueba de estilo (escenario, Mamá y 3 gatos). *(Aprobada el 2026-12-22.)*
- [x] Fase 1 — pantalla principal: huevos, puerta VIP y su cartel, paneles, barra e íconos de los 3 gatos.
- [x] Fase 2 — los otros 26 gatos (sprite + ícono), por lotes de rareza.
- [x] Fase 3 — objetos e íconos: Tienda, habilidades, Patita, ruleta de premios, fichas, botones y accesorios de Mamá.
- [x] Fase 4 — Sala VIP y mesas (el Blackjack solo necesita ajustes) y Árbol Cósmico. El velo de
  cuadritos detrás de las ventanas pasa a ser liso, al 60 %.
**Terminado cuando:** no queda nada del dibujo anterior a la vista y el dueño lo aprueba jugando.

## Ritmo y dinamismo  `v0.8.6`
Pedido del dueño después de jugar un rato, antes del pulido: que el juego sea más dinámico y que avance el que juega, no
el que espera. Es un demo: importan las reglas (que aguanten contenido nuevo), no afinar minutos. Un PR por parte.
- [x] Ritmo y recompensa por jugar: subir de nivel nunca empobrece y regala huevos, el dinero sale de abrir huevos
  (gato nuevo ×3 y un huevo gordo ×5 cada 10), eventos más chicos que solo avanzan jugando, y el multiplicador se pega al
  huevo cuando cae. El sim mide de dónde sale el dinero.
- [x] Pausa del tiempo: durante la revelación, la tarjeta y la Rueda se congela todo el reloj (también la Patita y el
  Abrelatas: si no, trabajarían gratis con el buff).
- [x] Sala VIP con el primer renacer: el Rasca y Gana de regalo, una mesa por renacer si vas directo, la jugada gratis más
  chica, y el botón de Renacer visible desde el inicio con su progreso y un aviso al activarse.
**Terminado cuando:** el dueño lo juega y siente que avanza él.

## Hito 9 — Historia y pulido  `v0.9.0`
Pedido del dueño (2026-12-26): que haya un propósito final más allá de subir todo al máximo. La historia, la deuda y el
tutorial están en el GDD §12b; cómo se dibujan, en `ARTE_Y_SONIDO.md` §16. Un PR por parte, en este orden:
- [x] **PR 1 · Ajustes y estadísticas**: guardar una copia de la partida como texto y volver a cargarla (el core ya lo hace:
  `exportSave` / `importSave`), borrar la partida con doble confirmación, notación corta o científica, y una pestaña de
  Estadísticas en el Catdex junto a Logros, con tiempo jugado. No depende de la historia.
- [x] **PR 2 · Tutorial con el Crupier**: en grande, con diálogos y el foco sobre lo que explica. Reemplaza las pistas de texto.
  Cuatro momentos al inicio y una visita cuando aparece cada cosa nueva; se guarda qué ya explicó.
- [x] **PR 3 · La deuda y el Barón**: los 5 pagarés, los candados de la salida, el abono antes de renacer y el diseño del
  villano. Con `npm run sim`.
- [x] **PR 4 · La intro**: 8 páginas en primera persona, en dibujos animados (imágenes de Gemini separadas en capas), que avanzan
  de a un momento por click. Sale sola en una partida nueva, se puede saltar, y volver a ver desde Ajustes.
- [x] **PR 5 · El final**: 6 páginas como las de la intro, que se abren desde la salida con toda la deuda pagada: la última oferta del
  Barón, la trampa al descubierto y la salida. Después se sigue jugando, con la puerta abierta y el Barón en el Catdex.
- [x] **PR 6 · Música y cierre**: cuatro canciones propias (salón, persecución, el Barón y la mañana) con su volumen, pantalla de
  carga con Mamá dormida, ícono, tarjeta para compartir, imágenes ocho veces más livianas, 60 FPS medidos en todo el juego y
  textos es/en revisados.

Los 21 logros del GDD §12 ya están hechos; no se suman más en este hito.
**Terminado cuando:** alguien que nunca lo jugó entiende qué hacer y por qué, y puede llegar al final.

## Menú principal
Pedido del dueño (2026-12-28), para apenas cerrara el Hito 9: una pantalla de inicio antes de entrar al casino.
- [x] Menú principal: la fachada de la intro (de mañana, si ya terminaste la historia), con Continuar o Jugar, Partida nueva, Ajustes y el
  idioma; se entra por la puerta, y se vuelve desde Ajustes.

## Hito 10 — Lanzamiento web  `v1.0.0`
- [x] Carga más rápida: los sonidos van juntos y comprimidos, y el menú no los espera.
- [x] Material de la página: portada, capturas, GIFs y descripción es/en (`docs/itch/`).
- [x] El juego en un ZIP listo para subir (`npm run itch`), probado en un marco como el de itch.io.
- [ ] Página en itch.io.
- [x] Registro de cambios (`CHANGELOG.md`).

## Después de la 1.0 — Guardado en la nube  `v1.1.0`
- [ ] Copia automática en una base de datos (Supabase). El navegador sigue siendo el guardado principal: si la nube falla, se juega igual.
- [ ] Sin cuentas ni correos: un código de partida para seguir en otro equipo. Opcional.
- [ ] Decidir qué partida vale si se jugó en dos equipos a la vez.

## Hito 11 — Escritorio (después)
- [ ] Empaquetar para Windows (Electron o Tauri — evaluar y proponer), guardado en archivo local.
- [ ] Investigar Steamworks (logros de Steam) y requisitos de publicación.

---

## Backlog de ideas (no comprometidas)
Gatos cada vez más locos (el dueño los irá pidiendo) · skins para Mamá · temporadas/eventos de fechas ·
segundo prestigio "Dueño del Casino" · decoraciones del casino compradas con fichas · modo pantalla vertical para móvil.
