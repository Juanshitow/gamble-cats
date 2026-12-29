# 🐱🎰 Gamble Cats

Clicker incremental en **pixel art** ambientado en un casino. Una mamá gata pone huevos de la suerte:
cada click llena la barra, cada huevo es una tirada y cada gatito es un premio. Colecciona gatos de
siete rarezas (de Común a Cósmico), mejora tu casino, renace para ganar fichas VIP y prueba suerte en
los minijuegos… con dinero del juego, nunca dinero real.

**▶ Jugar en el navegador:** https://juanshitow.github.io/gamble-cats/

> Estado: **Hito 10** (lanzamiento web). El juego se juega entero, en español o inglés: una intro, una deuda que
> pagar, 30 gatos, renaceres, cinco mesas de casino, música propia y un final. La partida se guarda sola.
> Qué cambió en cada versión: [`CHANGELOG.md`](CHANGELOG.md). El plan completo está en [`docs/ROADMAP.md`](docs/ROADMAP.md) y el diseño en [`docs/GDD.md`](docs/GDD.md).

## Cómo correrlo en tu computador

Necesitas [Node.js](https://nodejs.org/) 24 o superior (recomendado: 26 LTS).

```bash
npm install
npm run dev          # abre http://localhost:8080 con recarga en caliente
```

| Comando             | Qué hace                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Servidor local con recarga en caliente                                                                   |
| `npm run build`     | Build de producción en `dist/`                                                                           |
| `npm run preview`   | Sirve el build de producción                                                                             |
| `npm run typecheck` | Revisa los tipos de TypeScript                                                                           |
| `npm run lint`      | ESLint + formato con Prettier (`npm run format` lo arregla)                                              |
| `npm run test`      | Tests de la lógica con Vitest                                                                            |
| `npm run itch`      | Compila y arma en `release/` el ZIP para itch.io                                                         |
| `npm run snap`      | Capturas automáticas en `screenshots/` (requiere `npx playwright install --only-shell chromium` una vez) |

## Tecnología

TypeScript · [Phaser 4](https://phaser.io/) · Vite · Vitest · Playwright · ESLint + Prettier.
Despliegue automático a GitHub Pages con GitHub Actions en cada merge a `main`.

## Diseño responsable

Los minijuegos usan solo dinero del juego: sin compras, sin cajas de botín pagadas, sin anuncios.
Las probabilidades reales se muestran dentro del juego, y hay una opción para reducir destellos y
temblores.
