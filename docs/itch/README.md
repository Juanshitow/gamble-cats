# La página de itch.io

Todo lo que hay que copiar en el formulario de itch.io para publicar Gamble Cats. La portada, las capturas y los GIF se
regeneran con `npm run promo`; los textos se cambian acá. Los nombres de los campos pueden variar un poco en el formulario.

## Los campos, en el orden del formulario

| Campo (en inglés, como sale)       | Qué poner                                                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title                              | `Gamble Cats`                                                                                                                                               |
| Project URL                        | `gamble-cats`                                                                                                                                               |
| Short description or tagline       | `Click a cat, hatch the luck, pay your debt. An incremental clicker in a casino run by cats.`                                                               |
| Classification                     | Games                                                                                                                                                       |
| Kind of project                    | HTML                                                                                                                                                        |
| Release status                     | Released                                                                                                                                                    |
| Pricing                            | «No payments» (gratis). Si más adelante quieres recibir donaciones, «$0 or donate»: ahí itch.io te pide un trámite de impuestos                             |
| Uploads                            | El ZIP que deja `npm run itch` en `release/`, con la casilla «This file will be played in the browser»                                                      |
| Embed options                      | «Embed in page», 1280 × 720. Marca «Fullscreen button». Deja sin marcar el inicio automático y las barras de desplazamiento                                 |
| Mobile friendly                    | No: está hecho para jugar con mouse en una pantalla ancha                                                                                                   |
| Details → Description              | El texto de abajo: primero en inglés, después en español                                                                                                    |
| Genre                              | Simulation                                                                                                                                                  |
| Tags                               | `Clicker`, `Incremental`, `Pixel Art`, `Cats`, `Cute`, `Collectathon`, `Singleplayer`, `Short`                                                              |
| AI generation disclosure           | Yes. Marca código, gráficos y sonido: las ilustraciones se hicieron con Gemini, y el código, el pixel art y la música con Claude                            |
| Languages                          | English, Spanish                                                                                                                                            |
| Accessibility                      | «One button» (alcanza con el mouse). No marques las que no probamos                                                                                         |
| Cover image                        | `cover.png`                                                                                                                                                 |
| Screenshots                        | Las cinco de `en/`, en orden. Las de `es/` son para redes o para una página en español                                                                      |
| Community                          | Comments                                                                                                                                                    |
| Visibility & access                | **Draft** hasta terminar de probar. La fecha de publicación no se puede cambiar después                                                                     |

Los GIF van dentro de la descripción, donde dice `[menu.gif]` y así: en el editor, el botón de imagen los sube.

## Paso a paso

1. En el proyecto, `npm run itch`. Compila el juego y deja `release/gamble-cats-1.0.0.zip`.
2. En itch.io, crea la cuenta y ve a «Create new project». Llena los campos con la tabla de arriba y guarda como **Draft**: solo la ves tú.
3. Abre la página y toca «Run game». Mira que se oiga, que la pantalla completa funcione y que al recargar diga Continuar.
4. **Prueba que una actualización no borra partidas**: juega un poco, sube el mismo ZIP otra vez, borra el anterior, marca la
   casilla del navegador en el nuevo y recarga. Tiene que seguir diciendo Continuar.
5. Si todo está bien, cambia «Visibility & access» a **Public**. itch.io puede tardar unos días en mostrarlo en su buscador.

## Qué se probó antes de subirlo

El ZIP, dentro de una página de prueba con el mismo marco que usa itch.io (otro sitio, los mismos permisos), en Chromium:

- **Tamaño**: a 1280 × 720 cada píxel del juego mide 2 justos y se ve nítido. El botón de pantalla completa de itch.io no tapa nada.
- **Pantalla completa** y volver, **sonido** desde «Run game», y la rueda del mouse, que no mueve la página.
- **Guardado**: sigue ahí aunque el juego se suba de nuevo con otra dirección. Todos los juegos web de itch.io comparten el
  mismo espacio del navegador; si está lleno o bloqueado, el juego avisa y propone Guardar copia, que ahí también funciona.

Falta probarlo en itch.io de verdad, y en Safari y Firefox.

## Descripción en inglés

> **One rainy night, a neon sign promises you luck. You push the door. You don't notice it only opens inward.**

[menu.gif]

You lost a hand against the owner of the casino, and now you owe him more than you ever had. Five locks hold the door. The
only one on your side is Mom, a calico cat who lays lucky eggs.

**How it plays**

Click Mom, fill the bar, catch the egg, open it. A kitten comes out, from Common to Cosmic, and it pays. Spend it in the
Shop, make every click count for more, and do it all again, louder.

[eggs.gif]

- **29 cats to collect**, and one more you have to earn. Seven rarities, golden and holographic variants, and every cat with
  its own silly habit.
- **Five casino tables**: Scratch & Win, Slot Machine, Double or Nothing, Roulette and Blackjack.
- **Rebirth** and spend your chips in the Cosmic Tree, for upgrades you keep forever.
- **A story with an ending**, in two to three hours: pay the Baron's five notes and find out what's behind the door.
- An original swing soundtrack that speeds up when you do.

[legendary.gif]

**The tables**

Put your chips on a number and lean in to watch the ball drop. Double on eleven and see if the Dealer sweats. Or pull the
lever and hope for sevens.

[roulette.gif]

[blackjack.gif]

[slots.gif]

**It's all pretend money.** No purchases, no ads, no accounts, nothing to win or lose outside the game. The real odds of
every egg and every table are shown in the game.

[shadow.gif]

**Good to know**

- Mouse only. English and Spanish: switch in the main menu.
- There are bright flashes and screen shake. Settings → **Reduce effects** turns them off.
- Your game saves by itself in this browser. To move it to another computer, or to bring it from the GitHub version (they
  don't share saves), use Settings → **Save a copy** and **Load a copy**.
- On Safari, the browser may forget your game when you close it. Save a copy before you leave.

**How it was made**

By one person, with a lot of help from AI: Claude wrote the code and drew the pixel art, the sounds and the music;
Gemini painted the illustrations of the intro and the ending. The idea, the cats and the decisions are mine, and I
played it over and over until it felt right. Found a bug? Tell me in the comments.

## Descripción en español

> **Una noche de lluvia, un neón te promete suerte. Empujas la puerta. No ves que solo abre hacia adentro.**

Perdiste una mano contra el dueño del casino, y ahora le debes más de lo que tuviste nunca. Cinco candados cierran la
puerta. La única de tu lado es Mamá, una gata calicó que pone huevos de la suerte.

**Cómo se juega**

Haz click en Mamá, llena la barra, atrapa el huevo y ábrelo. Sale un gatito, de Común a Cósmico, y te paga. Gástalo en la
Tienda, haz que cada click valga más, y otra vez, con más ruido.

- **29 gatos para coleccionar**, y uno más que hay que ganarse. Siete rarezas, variantes doradas y holográficas, y cada gato
  con su manía.
- **Cinco mesas de casino**: Rasca y Gana, Tragamonedas, Doble o Nada, Ruleta y Blackjack.
- **Renace** y gasta tus fichas en el Árbol Cósmico, en mejoras que se quedan para siempre.
- **Una historia con final**, en dos o tres horas: paga los cinco pagarés del Barón y mira qué hay detrás de la puerta.
- Música swing original, que se acelera contigo.

**Las mesas**

Pon tus fichas en un número y acércate a ver caer la bola. Dobla con once y mira si el Crupier suda. O baja la palanca y
pide sietes.

**Todo el dinero es de mentira.** No hay compras, ni anuncios, ni cuentas, ni nada que ganar o perder fuera del juego. Las
probabilidades reales de cada huevo y de cada mesa se ven en el juego.

**Bueno saberlo**

- Se juega solo con el mouse, en español o inglés: se cambia en el menú principal.
- Hay destellos fuertes y temblores de pantalla. En Ajustes, **Reducir efectos** los apaga.
- La partida se guarda sola en este navegador. Para llevarla a otro computador, o traerla de la versión de GitHub (no
  comparten partida), usa **Guardar copia** y **Cargar copia**, en Ajustes.
- En Safari, el navegador puede olvidar tu partida al cerrarlo. Guarda una copia antes de irte.

**Cómo se hizo**

Lo hizo una persona, con mucha ayuda de la IA: Claude escribió el código y dibujó el pixel art, los sonidos y la música;
Gemini pintó las ilustraciones de la intro y del final. La idea, los gatos y las decisiones son mías, y lo jugué una y otra
vez hasta que se sintió bien. ¿Encontraste un error? Cuéntame en los comentarios.
