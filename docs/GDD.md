# Gamble Cats — Documento de Diseño (GDD)

> Fuente de verdad del diseño. Todos los números son **valores iniciales de balance**: viven en
> `src/data/` y `src/core/economy.ts` y se ajustan con `npm run sim`. Si cambias algo, actualiza este documento.

---

## 1. Visión en una frase
Un clicker incremental en pixel art donde una mamá gata en un casino pone huevos de la suerte: cada
huevo es una tirada, cada gatito es un premio, y los números crecen cada vez más rápido y más locos.

**Pilares**
1. **Cada click se siente bien.** Respuesta visual + sonora inmediata en < 50 ms.
2. **Cada huevo es una apuesta.** La revelación crea suspenso; las rarezas altas son un evento.
3. **Los números explotan.** De $1 a cuatrillones; siempre hay una mejora a punto de alcanzarse.
4. **Coleccionar gatos tiernos.** El Catdex es el motivo para volver; el contenido crece sin tocar la lógica.

**Referencias** (para el tono, no para copiar): Cookie Clicker (eventos dorados, frenesí), Egg, Inc.
(huevos + prestigio con moneda especial), Clicker Heroes (clicks + auto-clicks), Balatro y Luck Be a
Landlord (casino + pixel art + juice exagerado), Neko Atsume (gatos coleccionables tiernos).

---

## 2. Bucle principal

```
CLICK a Mamá ──► barra de progreso +X ──► barra llena ──► caen N huevos (rareza ya decidida, se ve en el cascarón)
     ▲                                                              │
     │                                                       CLICK al huevo (1–3 toques según rareza)
     │                                                              ▼
 TIENDA ◄── $$$ dinero ◄── gatito revelado (tarjeta con nombre, rareza, descripción, $ ganado)
     │                                                              │
     │                                                  se suma al inventario y al Catdex
     ▼                                                              ▼
 mejoras más caras ──────────────────────────────►  lotes de gatos ──► FICHAS ──► RENACER ──► TIENDA VIP (permanente)
```

### 2.1 Clicks y barra
- Cada click a Mamá suma `poderDeClick` (base **1**) a la barra.
- `clicksRequeridos = ceil(10 × 1.6^nivelMamá × 0.93^nivelBarraExpres)`, mínimo **1**. (Era 1.08, después 1.3 y 1.4 con la revelación rápida, cuando la barra pasó a marcar el ritmo; subió a 1.6 con los eventos del Hito 6, que dan dinero y huevos extra.)
- **Clickear a Mamá no da dinero** (2026-12-26): saca huevos, y cada uno acerca el próximo **huevo gordo** (§2.4).
- **Click crítico**: probabilidad `critChance` (base 0%) → suma ×10 y efecto especial "¡CRÍTICO!".
- **Racha (combo)**: cada click en < 0.6 s del anterior sube el combo (+1). Multiplicador de combo
  `1 + min(combo, comboMax) × 0.02` aplicado al progreso. Se pierde si pasan 1.5 s sin clickear.
  `comboMax` base 0 (se desbloquea con la mejora "Racha Gatuna"). El medidor de combo se ve y "arde" cuando está alto.
- **Auto-patita**: clicks automáticos (mejora "Patita Mecánica"). Hacen crítico con la **mitad** de la probabilidad y no usan ni mueven el combo (decidido 2026-12-15). Solo corren con la pestaña abierta: el reloj del juego avanza de a pasos de hasta 0,25 s, así que volver a la pestaña no calcula nada de lo que pasó afuera.

### 2.2 Huevos
- Al llenarse la barra caen `huevosPorBarra` (base **1**) huevos desde arriba con rebote al piso, cada
  uno en un **lugar al azar del fieltro** (sin tapar a Mamá ni la barra, separados mientras haya espacio).
- La **rareza se tira al caer** y el cascarón la muestra (color/brillo/aura). Esto genera anticipación.
- Capacidad del piso: `capacidadCanasta` (base **100**: un tope muy alto, casi nunca se alcanza; decidido
  2026-12-05). Si está lleno, la barra se queda llena brillando
  ("¡Abre tus huevos!") y los clicks a Mamá siguen sumando combo pero no progreso. Al abrir un huevo,
  el que estaba esperando cae enseguida. Si caben menos huevos que `huevosPorBarra`, caen los que caben.
- Al caer se decide **todo** lo que trae el huevo (rareza, gato y variante) y se guarda con la partida.
- Toques para abrir: Común/Poco común/Especial **1**, Épico/Legendario **2**, Mítico/Cósmico **3**
  (cada toque: grieta, temblor, sonido más agudo).

### 2.3 Revelación
Tarjeta emergente con: sprite animado del gato, nombre, rareza (color + etiqueta), descripción
corta graciosa, variante (si aplica), y **"+$X"** volando al contador. Si es **nuevo** en el Catdex:
banner "¡NUEVO!" y sonido especial. Rarezas altas tienen secuencia de revelación más larga (ver §9).
La tarjeta **se queda abierta hasta que haces click** (decidido 2026-12-05); los clicks de los primeros
0,35 s no la cierran, para no cerrarla sin verla si venías clickeando rápido.

**Revelación rápida** (decidido 2026-12-15, pedido del dueño): la tarjeta sale **solo cuando vale la pena
mirarla**: el gato es **nuevo** en el Catdex, es la **primera vez** que sale su versión dorada u holo, o la
rareza es **Legendario o más** (esas siempre tienen tarjeta y secuencia). Los repetidos de Común a Épico
no paran el juego:
- El huevo se rompe en su lugar del piso (el Épico, con su confeti y su temblor, sin subir al centro).
- Las monedas vuelan **desde el huevo** al contador (pocas: como mucho 3).
- El gato entra en la **columna de últimos gatos**, a la izquierda debajo del Catdex: ícono, nombre del
  color de su rareza, sello dorado/holo y "+$X". Cada entrada dura 4 s; caben 5 (la más nueva arriba) y
  si el mismo gato sale seguido se agrupa ("×3") y suma su dinero.
- Se guarda en el Catdex igual que antes. Si sube Mamá de nivel y no hay tarjeta, se celebra al instante.

### 2.4 Dinero por gato
```
dinero = valorBase[rareza] × multVariante × multMamá × multDinero × multÁlbum × multVIP × multEventos
multMamá   = 1.6^nivelMamá
multÁlbum  = 1 + 0.01 × especiesDescubiertasAlgunaVez
```

- **El multiplicador de los buffs se le pega al huevo cuando cae** (2026-12-24): un huevo que cae durante un Frenesí vale
  ×5 se abra cuando se abra, y uno guardado de antes vale lo normal aunque lo abras en pleno Frenesí. Se ve: aura dorada y
  "×5" encima. Antes contaba al abrir, y convenía guardar hasta 100 huevos y esperar.
- **Todo el dinero de jugar sale de abrir huevos** (2026-12-26). Dos premios van dentro del huevo:
  - **Gato nuevo: ×3** la primera vez que sale en la vida (el Catdex sobrevive al renacer). La cinta de la tarjeta dice "¡NUEVO! ×3".
  - **Huevo gordo: ×5**. Mamá pone uno cada **10 huevos de la barra** (también los que llena la Patita y los de Nido Extra;
    los de regalo, de eventos y de Lluvia no cuentan). Su rareza se sortea como la de cualquiera. Junto a la barra se ve la
    cuenta ("7/10"). Empieza de 0 al renacer. Se multiplica con los buffs: gordo en un Frenesí = ×25.

### 2.5 Nivel de Mamá (el motor de los números locos)
- Cada huevo abierto da 1 XP. Subir de nivel cuesta `ceil(5 × 1.3^nivel)` XP (era 1.4: ahora Mamá sube más seguido).
- Al subir: dinero ×1.6 (multiplicativo, acumulado) y la barra pide 60% más clicks. **Regla: subir de nivel nunca empobrece**;
  el dinero crece al menos lo que crece la barra (un test lo vigila). Era ×1.2: cada nivel dejaba un 25% menos por click.
- Mamá suelta **2 huevos de regalo** mientras festeja (caen aunque la canasta esté llena).
- Celebración: Mamá se pone un accesorio nuevo cada 5 niveles (Nv. 5 flor de trébol → 10 gorrito de fiesta →
  15 fedora → 20 sombrero de copa → 25 tiara → 30 corona; cada uno reemplaza al anterior), fanfarria, confeti.
- En las fórmulas el nivel empieza en **0**; al jugador se le muestra desde **1** ("Mamá Nv. 1").

---

## 3. Rarezas

| # | id | ES | EN | Peso | Prob. | Valor base | Color (paleta) | Toques |
|---|----|----|----|-----:|------:|-----------:|----------------|:-----:|
| 0 | common | Común | Common | 6000 | 60.7% | $1 | `rare_common` gris perla | 1 |
| 1 | uncommon | Poco común | Uncommon | 2800 | 28.3% | $2 | `rare_uncommon` verde neón | 1 |
| 2 | special | Especial | Special | 1000 | 10.1% | $5 | `rare_special` cian | 1 |
| 3 | epic | Épico | Epic | 80 | 0.81% (1 de 124) | $50 | `rare_epic` morado | 2 |
| 4 | legendary | Legendario | Legendary | 8 | 0.081% (1 de 1.236) | $400 | `rare_legendary` oro | 2 |
| 5 | mythic | Mítico | Mythic | 0.5 | 0.005% (1 de 19.777) | $5,000 | `rare_mythic` rosa neón | 3 |
| 6 | cosmic | Cósmico | Cosmic | 0.03 | 0.0003% (1 de 329.618) | $50,000 | arcoíris animado | 3 |

- **Cósmico** está bloqueado hasta comprar "Telescopio" en el Árbol Cósmico (su peso es 0 antes).
- **Suerte**: `peso'[i] = peso[i] × (1 + 0.03 × nivelSuerte)^i` (era 0.05). Las rarezas altas suben más rápido.
  Mostrar en el Catdex la tabla de probabilidades **actual** (con la suerte aplicada).
> **Re-balance aplicado (Hito 5, 2026-12-15, con `npm run sim`).** Dirección acordada el 2026-11-29:
> conservar la sensación de lotería pero que **sin suerte cada rareza aporte menos dinero esperado que la
> anterior** (Común 22,8% · Poco común 21,3% · Especial 19,0% · Épico 15,2% · Legendario 12,2% · Mítico 9,5%;
> un test lo vigila). Los raros siguen siendo premios gordos: un Mítico vale lo que ~2.000 huevos promedio.
> La suerte sube de a poco con el Trébol (y en el Hito 7 con el VIP); en el late game el Mítico pasa a ser
> la rareza que más dinero da. Antes el Mítico era el 78% del dinero de los primeros 30 min.

- **Variantes** (se tiran aparte, cualquier rareza):
  - Normal.
  - **Dorado** — prob. 1/64 — ×5 dinero — brillo dorado que recorre el sprite.
  - **Holográfico** — prob. 1/1024 — ×50 dinero — paleta arcoíris ciclando.
  - Las variantes se registran en el Catdex (sello de "visto en dorado/holo").

---

## 4. Gatos (29: 24 iniciales + 5 del dueño)
Formato de datos por gato: `id`, `rarity`, `nameKey`, `descKey`, `sprite`, `animations`, `tags` (opcional).
Estilo: chibi, cabeza grande, ojos enormes con brillo, tiernos. Temática de casino/suerte con humor.
El dueño añadirá gatos cada vez más locos después (comando `/nuevo-gato`).

| Rareza | id | Nombre ES | Nombre EN | Idea visual / descripción |
|---|---|---|---|---|---|
| Común | michi_pan | Michi Pan | Loaf Cat | Gato en forma de pan. "Horneado a la perfección. No apto para tostadora." |
| Común | bolita | Bolita | Fluffball | Esfera de pelo con ojitos. "Rueda más de lo que camina." |
| Común | siestas | Siestas | Napper | Siempre dormido, burbuja "zzz". "Ha dormido 20 horas hoy. Récord personal." |
| Común | calcetines | Calcetines | Socks | Negro con patitas blancas. "Nunca pierde un calcetín. Los tiene puestos." |
| Común | basurin | Basurín | Trashy | Bola de pelo enmarañado con olor y moscas (boceto del dueño). "Vive en el basurero del casino. Ahí encontró tres boletos premiados." |
| Poco común | fichita | Fichita | Chipper | Abraza una ficha de póker. "No la suelta. Es su ficha favorita." |
| Poco común | dadito | Dadito | Dicey | Manchas como puntos de dado. "Hoy le salió un 6. Mañana, quién sabe." |
| Poco común | bigotes | Don Bigotes | Sir Whiskers | Bigote gigante enrollado. "Su bigote tiene su propio seguro." |
| Poco común | ovillo | Ovillo | Yarnball | Enredado en lana roja. "Iba a tejer una bufanda. Ahora ES la bufanda." |
| Especial | crupier | Crupier | Dealer | Chaleco, moño y visera verde. "Reparte cartas y ronroneos." |
| Especial | trebol | Trébol | Clover | Trébol de 4 hojas en la cabeza. "La suerte le crece en la cabeza. Literalmente." |
| Especial | maneki | Maneki | Maneki | Gato de la fortuna saludando con la pata. "Saluda tan rápido que genera viento." |
| Especial | herradura | Herradura | Horseshoe | Sostiene una herradura dorada. "Nadie sabe de dónde la sacó. Ni el caballo." |
| Especial | gatasma | Gatasma | Purrgeist | Fantasma de sábana con orejas y cola, destellos cian (boceto del dueño). "Se apostó las siete vidas. Sigue jugando." (EN: "nine lives") |
| Épico | as_de_gatos | As de Gatos | Ace of Cats | Gato dentro de una carta de póker. "Siempre gana la mano. Tiene cuatro." |
| Épico | tragamonedas | Tragamonedas | Slot Cat | Su cuerpo es una máquina; ojos son rodillos. "Tira de su cola para jugar." |
| Épico | magnate | El Magnate | The Tycoon | Sombrero de copa y monóculo. "Compró el casino. Dos veces. El Barón se lo ganó las dos." |
| Épico | dj_miau | DJ Miau | DJ Meow | Audífonos, luces de neón. "Pone la música del casino a las 3 a.m." |
| Legendario | rey_poker | Rey del Póker | Poker King | Corona, capa de terciopelo, cetro-ficha. "Nunca ha perdido. Nadie se atreve a ganarle." |
| Legendario | ruleta | Gata Ruleta | Roulette Cat | Gira como ruleta; ojos rojo/negro. "Si la acaricias, gira." |
| Legendario | jackpot | Jackpot | Jackpot | Lluvia de monedas a su alrededor. "Donde pisa, suena una campanita." |
| Legendario | gato_noel | Gato Noel | Santa Claws | Gorro, barba, bastón de caramelo y luces (boceto del dueño). "Trae regalos a los gatos que se portaron bien. Este año, a ninguno." |
| Mítico | schrodinger | Gato de Schrödinger | Schrödinger's Cat | En una caja, mitad translúcido. "Está y no está en tu colección." |
| Mítico | fenix | Fénix Gatuno | Phoenix Cat | Gato de fuego con alas. "Renace cada vez que tú renaces." |
| Mítico | luna | Michi Lunar | Moon Cat | Gato-luna creciente flotando. "Solo sale en noches de jackpot." |
| Mítico | gaticornio | Gaticornio | Caticorn | Cuerno dorado y melena de pétalos pastel (pedido especial, fiel al boceto). "Concede un deseo al día. Siempre pide atún." |
| Cósmico | infinito | El Gato Infinito | The Infinite Cat | Galaxia dentro de su silueta. "Contiene todos los gatos. Incluso a ti." |
| Cósmico | big_bang | Big Miau | Big Meow | Explosión estelar con forma de gato. "Así empezó todo. Con un miau." |
| Cósmico | ramis | Ramis | Ramis | Maine Coon chibi con lentes y el libro de las probabilidades flotando (pedido especial, fiel al boceto). "Leyó el libro de las probabilidades. Ya sabe qué huevo sigue." |

---

## 5. Tienda (mejoras de la partida actual)
Costo del nivel `n` (desde 0): `costo = base × crecimiento^n`. Botones **x1 / x10 / MAX**.
Las mejoras que puedes pagar brillan y rebotan suavemente. Tooltip con valor actual → siguiente.

| id | ES | EN | Efecto por nivel | Base | Crec. | Máx |
|---|---|---|---|---:|---:|---:|
| strong_paws | Patitas Fuertes | Strong Paws | +1 progreso por click | $8 | 2.0 | ∞ |
| express_bar | Barra Exprés | Express Bar | clicks requeridos ×0.93 | $50 | 2.2 | 15 |
| golden_milk | Leche de Oro | Golden Milk | dinero ×1.25 | $100 | 1.9 | ∞ |
| midas_touch | Toque de Midas | Midas Touch | prob. de dorado ×1.15 (1/64 → ~1/16 al máximo) | $500 | 2.0 | 10 |
| chip_magnet | Imán de Fichas | Chip Magnet | Fichas Doradas ×1.1 más seguido (cada ~120 s → ~46 s al máximo) | $5K | 2.2 | 10 |
| extra_nest | Nido Extra | Extra Nest | +1 huevo por barra | $5,000 | 10 | 9 |
| crit_swipe | Zarpazo Crítico | Critical Swipe | +2% prob. crítico (×10) | $300 | 2.6 | 25 |
| four_leaf | Trébol de 4 Hojas | Four-Leaf Clover | +1 nivel de suerte | $500 | 1.8 | 50 |
| cat_streak | Racha Gatuna | Cat Streak | +10 al combo máximo | $1,000 | 3.0 | 10 |
| robo_paw | Patita Mecánica | Robo Paw | +1 click automático cada 4 s (0,25/s) | $10,000 | 2.6 | 20 |
| sweeping_paw | Patita Barredora | Sweeping Paw | los huevos se abren **pasando el mouse**: Nv. 1 Común, Nv. 2 + Poco común, Nv. 3 + Especial | $1,000 | 10 | 3 |

- **Patita Barredora** (decidido 2026-12-15): del Épico para arriba siempre hace falta clickear. Con el dedo
  también vale arrastrar sobre los huevos. Es de la Tienda normal (no VIP) porque el tedio de abrir huevos
  está en la primera partida, porque la VIP ya tiene el Abrelatas (§7.4) y porque da una meta a mitad de
  partida. $1K, $10K y $100K: con el ritmo del sim se pueden pagar hacia los minutos 12, 25 y 40. El
  jugador simulado (que solo mira cuánto rinde) los compra a los 19, 30 y 48 min.
- **Toque de Midas** reemplaza a "Canasta Grande" (+3 capacidad), que dejó de servir con la canasta de 100
  (decidido 2026-12-15).
- **Imán de Fichas** (`chip_magnet`: Ficha Dorada 10% más seguido, $5,000, crec. 2.2, máx 10) pasa al
  **Hito 6**, junto con la Ficha Dorada: sin ella no hace nada.
- Balance del Hito 5: las mejoras de click (Patitas, Barra Exprés, Zarpazo, Racha, Nido, Patita Mecánica)
  encarecen rápido para que no vuelvan trivial la barra (Patitas, Zarpazo y Nido, todavía más desde el 2026-12-24: con más
  dinero por nivel, si no, cada click daba un huevo); la Leche de Oro crece ×1.9 (con ×1.45 amplificaba
  todos los demás multiplicadores y el dinero explotaba).

### 5.1 Habilidades activas (se compran una vez, luego se usan con cooldown)
| id | ES | EN | Efecto | Precio | Cooldown |
|---|---|---|---|---:|---:|
| happy_hour | Hora Feliz | Happy Hour | Huevos que caen ×5 por 30 s | $5K | 5 min |
| egg_rain | Lluvia de Huevos | Egg Rain | Caen 10 huevos ya mismo (ignora capacidad) | $25K | 8 min |
| all_on_red | Todo al Rojo | All on Red | El próximo huevo es mínimo Épico | $100K | 15 min |

Tienen botón grande con cooldown circular; al estar listas laten y hacen "ding".

---

## 6. Eventos aleatorios (durante la partida)
- **Ficha Dorada**: aparece flotando en un lugar aleatorio cada 60–180 s, dura 10 s. Click →
  premio aleatorio (pesos): Frenesí (dinero ×5, 20 s) 35% · Botín (dinero = 3 min de ingresos estimados, mín $50) 30% ·
  Click Furioso (poder de click ×20, 10 s) 20% · Lluvia de huevos (5) 10% · **Giro gratis en la Rueda de la Fortuna** 5%.
- **Rueda de la Fortuna** (desde la partida 1, gratis, sin apuesta): rueda con 8 premios (dinero, huevos,
  buffs, un huevo Legendario garantizado en la casilla más pequeña). Es el primer contacto con el casino.
- **Visita del Crupier** (cada 5–8 min): un gato crupier cruza el escenario y ofrece un giro en la Rueda o, si ya
  tienes mesas, la mitad de las veces una jugada **gratis** en una de ellas al azar.

*(Hito 6, números concretos — viven en `src/data/events.ts`)*
- **Los eventos acompañan, no reemplazan** (2026-12-24): llenar la barra y abrir huevos tiene que dar al menos el 55% del dinero de
  la primera partida, y los eventos, como mucho el 25%. Lo mide `npm run sim`. Con los tamaños de antes (Botín de 15 min,
  Frenesí ×7 por 30 s, Click Furioso ×77) era 16% y 73%.
- **Solo avanzan mientras juegas**: la espera de la Ficha y del Crupier se detiene si pasan 5 s sin clickear a Mamá, abrir
  un huevo, comprar ni usar una habilidad. Quedarse mirando no trae premios.
- **Pausa del tiempo** (2026-12-26): el reloj del juego se congela desde que empieza una revelación con tarjeta hasta que la
  cobras, y mientras la Rueda está abierta. Se congela **todo**: buffs, combo, esperas de habilidades y mesas, Patita
  Mecánica, Abrelatas, Ficha Dorada y Crupier. Si solo se frenara el buff, dejar una tarjeta abierta los haría trabajar gratis
  con el multiplicador. La Tienda, el Catdex, la Sala VIP y sus mesas **no** pausan; los repetidos sin tarjeta, tampoco.
- **Buffs**: Frenesí (dinero ×5, 20 s), Click Furioso (clicks ×20, 10 s) y Hora Feliz **se multiplican
  entre sí** (Hora Feliz + Frenesí = ×25). Los de dinero valen para los huevos que **caen** mientras duran (§2.4). Si sale el mismo buff otra vez, vuelve a empezar su tiempo.
  Cada uno tiene su cartel con cuenta regresiva arriba del escenario.
- **Botín**: el ingreso estimado = lo ganado en los últimos 5 min de juego (mínimo 1 min medido),
  llevado a los minutos del premio; nunca menos de $50. Se mide **sin lo que multiplicaron los buffs**: un Botín después de
  un Frenesí no se multiplica dos veces. Ese ingreso se guarda: al recargar la página se parte
  del último conocido.
- **Rueda de la Fortuna**: cada casilla ocupa en la rueda **lo mismo que su probabilidad** (lo que ves es
  lo que hay), y la tabla está al lado.

  | Casilla | Premio | Prob. |
  |---|---|---:|
  | Botín chico | 1 min de ingresos | 22% |
  | 3 huevos | caen 3 huevos | 18% |
  | Frenesí | dinero ×5, 20 s | 14% |
  | Huevo Épico | un huevo Épico o mejor | 10% |
  | Botín grande | 3 min de ingresos | 12% |
  | Click Furioso | clicks ×20, 10 s | 10% |
  | 10 huevos | caen 10 huevos | 10% |
  | Huevo Legendario | un huevo Legendario o mejor | 4% |

  No se cierra sin girar (es gratis, no hay nada que perder). Lo que salió se guarda antes de la
  animación: recargar la página a mitad del giro no cambia el premio.
- **Crupier**: cruza por la baranda detrás de Mamá en 12 s con un globo que dice qué regala. Sin mesas, siempre un giro en
  la Rueda. Con mesas, cara o cruz: un giro, o una jugada en una de ellas al azar ("¡Rasca y Gana gratis!", §8). Antes, tener
  una mesa terminaba con los giros; como la primera llega con el primer renacer, la Rueda casi desaparecía.

---

## 7. Colección, Fichas y Renacer

### 7.1 Catdex
- Grilla de todos los gatos: siluetas "?" para no descubiertos (con pista de rareza), cantidad en el
  inventario actual, sellos de variante vista, y tabla de probabilidades actual.
- "Descubierto alguna vez" es **permanente** (sobrevive al renacer) y da el bono de Álbum (§2.4).
- *(Hito 4)* Botón 📖 a la izquierda (debajo de "Mamá Nv.") con el contador `descubiertos/total`;
  abre un cajón con pestañas:
  - **Gatos**: por rareza (encabezado con `n/total`), 7 por fila. Click en un gato → su ficha: el gato
    en grande, nombre, rareza, descripción, copias y un selector para verlo en dorado u holo (solo las
    variantes que ya viste). Sin descubrir: silueta con "?" y solo la rareza como pista.
  - **Probabilidades**: por rareza, la probabilidad, cuántos gatos tiene y la de cada gato, con la
    suerte actual (las mismas opciones que usa el huevo); el Cósmico figura bloqueado (—) hasta el
    Telescopio. Debajo, las variantes: dorado 1/64 ×5 (sube con Toque de Midas), holo 1/1024 ×50.
  - **Logros** *(Hito 6)*: §12.
  - **Estadísticas** *(Hito 9)*: lo que hiciste desde el primer click, contando todos los renaceres: tiempo jugado, clicks,
    críticos, mejor combo, huevos, dinero, renaceres, fichas y los récords de la Sala VIP. Se actualizan mientras las miras. El
    tiempo jugado corre con el juego a la vista, también con una tarjeta abierta; con la pestaña oculta, no.

### 7.2 Lotes → Fichas
Las **Fichas** (Lucky Chips) son la moneda del renacimiento. Se calculan de tu inventario de gatos:
cada `N` copias de **una misma especie** forman un **lote**.

| Rareza | Copias por lote | Fichas por lote |
|---|---:|---:|
| Común | 10 | 1 |
| Poco común | 8 | 2 |
| Especial | 6 | 4 |
| Épico | 4 | 8 |
| Legendario | 2 | 20 |
| Mítico | 1 | 50 |
| Cósmico | 1 | 200 |

- **Bono de set**: tener ≥1 de **cada** especie de una rareza en el inventario → +25% fichas de esa rareza.
- **Mesa de Canje**: pantalla que muestra en vivo cuántas fichas darías si renaces ahora, por especie,
  con barras de "faltan 3 para el próximo lote". Esto hace que coleccionar tenga objetivo constante.
  Desde el Hito 7 es la pestaña **Canje** del cajón de Renacer: por rareza, especies `n/total` y el sello
  "¡set +25%!"; por especie, ícono (silueta si nunca la viste), copias, barra al próximo lote y sus fichas.
- Solo cuentan los gatos del inventario: **los huevos sin abrir no** (la confirmación avisa).

### 7.3 Renacer
- Requisito: que el canje dé **≥ 150 fichas** (era 5: con ~25 huevos por minuto los lotes se juntan rápido y a los
  20 min ya hay ~130 fichas; balance del Hito 5). El botón "RENACER" brilla cuando se puede.
  Los precios del Árbol Cósmico (§7.4) se re-balancearon en el Hito 7 para esta escala de fichas.
- Confirmación con resumen: "Pierdes: dinero, mejoras, habilidades, nivel de Mamá y los gatos del
  inventario. Conservas: fichas, Árbol Cósmico, Catdex, logros y estadísticas." (+ aviso de huevos sin abrir).
  También se conservan los giros gratis de la Rueda sin usar.
- Animación de renacimiento (escena propia, encima de todo): la pantalla se funde en oro con un tramado
  (25/50/75/100%, sin transparencias), Mamá brilla con rayos y llueven fichas, aparece "+N fichas", el oro se
  retira y las fichas vuelan de Mamá al contador (cada una hace "clac", cada vez más agudo).
  El renacer de verdad (core + guardado) ocurre con la pantalla dorada: recargar en medio no pierde nada.
  Con "Reducir efectos": fundido más lento, menos fichas, sin saltos.
- Luego se abre el Árbol Cósmico y empieza la partida nueva (con el Capital Inicial, si lo tienes).
- **El primer renacer abre la Sala VIP** (2026-12-26): regala el Rasca y Gana y una jugada gratis en él. La confirmación y el
  aviso lo anuncian. La puerta espera cerrada a que veas el Árbol: al volver al escenario se abre, baja el cartel "¡REGALO!"
  y la primera vez que entras vuela la tela de la mesa.

### 7.4 Árbol Cósmico (permanente, se paga con fichas)
Antes "Tienda VIP" y "Salón VIP". Son (rediseño del Hito 7, sobre el boceto del dueño) cuatro ramas, una por palo,
que salen del aro de una ruleta cósmica que gira detrás de Mamá. Un nodo se puede comprar cuando su padre
tiene al menos un nivel (las raíces, siempre). Cerca de la punta de cada rama hay una **mesa del casino**
(§8); desde el Hito 8 están todas (antes, las que faltaban aparecían con candado y "Próximamente").

| Rama | id | ES | EN | Padre | Efecto | Costo base | Crec. | Máx |
|---|---|---|---|---|---|---:|---:|---:|
| ♦ dinero | feline_legacy | Herencia Felina | Feline Legacy | – | dinero ×1.5 por nivel | 60 | 2.0 | ∞ |
| ♦ | seed_money | Capital Inicial | Seed Money | feline_legacy | empezar con $ = 100 × 10^nivel | 20 | 2.5 | 10 |
| ♦ | better_rate | Mejor Tasa | Better Rate | feline_legacy | −1 copia por lote (mín. 1) | 100 | 3.0 | 5 |
| ♦ | high_roller | Gran Apostador | High Roller | better_rate | dinero ×2 por nivel | 300 | 3.0 | 5 |
| ♦ | slots_table | Tragamonedas | Slot Machine | seed_money | abre la Tragamonedas (§8) | 70 | – | 1 |
| ♦ | deep_pockets | Bolsillos Profundos | Deep Pockets | high_roller | +50% al tope de las apuestas por nivel | 120 | 2.0 | 4 |
| ♠ clicks | veteran_mom | Mamá Veterana | Veteran Mom | – | la barra pide 10% menos clicks por nivel (×0,9ⁿ) | 40 | 2.2 | 10 |
| ♠ | feline_strength | Fuerza Felina | Feline Strength | veteran_mom | +1 de fuerza de click por nivel | 50 | 2.0 | 10 |
| ♠ | sharp_claw | Garra Afilada | Sharp Claw | veteran_mom | +2% de crítico por nivel | 40 | 1.8 | 10 |
| ♠ | inherited_paw | Patita Heredada | Inherited Paw | feline_strength | +0,5 clicks automáticos/s por nivel | 80 | 2.2 | 8 |
| ♠ | eternal_combo | Combo Eterno | Eternal Combo | sharp_claw | combo máximo +10 por nivel | 30 | 2.5 | 5 |
| ♠ | blackjack_table | Blackjack | Blackjack | eternal_combo | abre el Blackjack (§8) | 40 | – | 1 |
| ♥ huevos | generous_nest | Nido Generoso | Generous Nest | – | +20% de chance de un huevo de más por barra | 50 | 2.2 | 5 |
| ♥ | golden_glow | Brillo Dorado | Golden Glow | generous_nest | dorados ×1,25 más seguido por nivel | 40 | 2.0 | 10 |
| ♥ | auto_opener | Abrelatas | Can Opener | generous_nest | los huevos hasta Épico se abren solos tras 3 s | 150 | – | 1 |
| ♥ | inherited_sweep | Escoba Heredada | Inherited Broom | auto_opener | Patita Barredora desde el inicio: +1 rareza por nivel | 60 | 4.0 | 3 |
| ♥ | scratch_table | Rasca y Gana | Scratch Card | – | abre la mesa de Rasca y Gana (§8) | regalo | – | 1 |
| ♣ suerte | born_lucky | Suerte de Nacimiento | Born Lucky | – | +2 niveles de suerte por nivel | 40 | 2.0 | 20 |
| ♣ | golden_lure | Señuelo Dorado | Golden Lure | born_lucky | Ficha Dorada ×1,15 más seguido por nivel | 40 | 2.0 | 10 |
| ♣ | regular_client | Cliente Habitual | Regular | born_lucky | Crupier ×1,15 más seguido por nivel | 50 | 2.2 | 8 |
| ♣ | telescope | Telescopio | Telescope | golden_lure | desbloquea rareza Cósmica | 400 | – | 1 |
| ♣ | dice_table | Dados | Dice | regular_client | abre los Dados (§8) | 60 | – | 1 |
| ♣ | friendly_dealer | Crupier Amigo | Friendly Dealer | dice_table | propina: +2% sobre lo que pagan las mesas, por nivel | 120 | 2.0 | 5 |
| 0 | roulette_table | Ruleta | Roulette | 2 mesas | abre la Ruleta (§8) | 150 | – | 1 |

Precios del Hito 7 (escala de 150+ fichas por renacer; validados con `npm run sim`, §11). Notas:
- Los efectos de las ramas ♠ ♥ ♣ se **suman a la Tienda de la partida** (fuerza de click, crítico, combo,
  Patita Mecánica y Barredora, Toque de Midas, Imán de Fichas) con los mismos topes.
- **Nido Generoso**: la parte decimal de los huevos por barra es la probabilidad de un huevo de más
  (nivel 2 = 1,4 huevos por barra en promedio).
- **Capital Inicial** comprado a mitad de partida da la diferencia en el acto (de $1K a $10K: +$9K).
- **Abrelatas**: Legendario o más esperan tu click, porque esa revelación es el premio.
- **Mamá Veterana** era "empezar con Mamá nivel +2": era una trampa, porque cada nivel de Mamá sube la
  barra ×1,6 (pedía más clicks por huevo).
- Las mesas se activan en el **Hito 8**, una por PR junto con su minijuego. La **Ruleta** es el cero verde en lo
  alto del aro de la ruleta gigante (donde va el 0 de una de verdad): no tiene rama ni cinta y lleva candado hasta
  tener **2 mesas** cualesquiera; la ventanita dice cuántas tienes.
- **Rasca y Gana** no se compra: es el regalo del primer renacer (§7.3). En el Árbol se ve en la punta de ♥, después de
  Brillo Dorado, con candado y "Regalo de tu primer renacer" hasta que llega.
- **Una mesa por renacer, si vas directo** (2026-12-26): el camino entero hasta cada mesa cuesta 150, lo mínimo que da un
  renacer. Un test lo comprueba.
  - **Tragamonedas**: Herencia Felina 60 + Capital Inicial 20 + la mesa 70.
  - **Dados**: Suerte de Nacimiento 40 + Cliente Habitual 50 + la mesa 60. Detrás queda **Crupier Amigo**.
  - **Blackjack**: Mamá Veterana 40 + Garra Afilada 40 + Combo Eterno 30 + la mesa 40.
  - **Ruleta**: 150, sin camino. Pide 2 mesas y el regalo cuenta: con una comprada ya se puede.
  Las cinco son 600 fichas (4 renaceres). Antes eran 950 (7), contando los 150 del camino al Rasca y Gana.

---

## 8. Minijuegos de casino
Reglas comunes:
- Se apuesta **dinero del juego**: botones 10% / 25% / 50% / TODO. El tope es
  `apuestaMáx = ingresos de 10 min × (1 + 0,5 × Bolsillos Profundos)` (mínimo $100) y las fracciones son de
  `mín(dinero, tope)`; si manda el tope, el último botón dice "MÁX". Nunca se apuestan fichas ni gatos. Lo que
  se gana en el casino no sube el tope (solo cuentan los ingresos del juego).
- Retorno teórico (RTP) base **97%**. **Crupier Amigo** es una *propina*: +2% por nivel sobre lo que paga la
  mesa (hasta ~107%), sin tocar las probabilidades. La ventana muestra siempre la tabla de pagos con las
  probabilidades reales y el retorno a la larga.
- **Espera por mesa, proporcional a la apuesta**: 30 s por cada minuto de ingresos apostado (mínimo 10 s; la
  apuesta máxima sin Bolsillos espera 5 min). Con una espera fija convenía apostar siempre el máximo y el
  casino reemplazaba al clicker. Cada botón muestra la espera que dejaría.
- **Jugada gratis** (Crupier, §6): la casa pone 3 min de ingresos (eran 10), sin Bolsillos. No hace esperar, se puede
  usar con la mesa cerrada y sobrevive al renacer.
- El resultado se decide y se guarda **al apostar**; la animación solo lo muestra. Cerrar la ventana a mitad de
  la jugada la cobra igual, y si recargas la página, la jugada sigue donde estaba.
- Las mesas están en la **Sala VIP** (boceto del dueño), detrás de una puerta a la derecha de Mamá:
  - **La puerta**: un arco dorado con cortinas y el cartel "SALA VIP". Está cerrada y con el cartel apagado
    hasta el primer renacer, que regala el Rasca y Gana; al volver del Árbol Cósmico el cartel parpadea, se prende y se corren las
    cortinas. Sus **5 luces** son las 5 mesas: prendida = lista, reloj = esperando, apagada = no es tuya; titila
    (y salta "¡GRATIS!") si hay una jugada regalada. Click cerrada: dice cómo abrirla.
  - **La sala**: pantalla completa, con un telón que se cierra y se abre al entrar y al salir. De izquierda a
    derecha: Rasca y Gana, Ruleta, Blackjack (en el centro, con el Crupier), Dados y Tragamonedas. Se ven el
    dinero y "Volver" (o Esc).
  - **Cada mesa**: lista, con su foco, las bombitas corriendo y su gato atendiendo; esperando, con las luces
    apagadas, el gato de descanso y un reloj arriba; si no es tuya, tapada con una tela, con candado y su
    precio en fichas (click = Árbol Cósmico) o "Próximamente". Al comprarla, la tela vuela cuando entras.
    Click = jugar, en una ventana sobre la sala.
  - Mientras estás adentro el juego sigue (Patita, huevos, esperas) y el combo se enfría, pero la **Ficha
    Dorada y el Crupier esperan** a que salgas: ni llegan ni se van.
- Lógica pura en `src/core/minigames/`, con tests que verifican el RTP exacto y por simulación (10M de sorteos
  con semilla: con 1M, el premio de ×50 solo ya mueve el resultado más de ±0,5%).

| Minijuego | Reglas resumidas | Juice clave |
|---|---|---|
| **Rasca y Gana** | Tarjeta 3×3; rascas arrastrando/clickeando; 3 símbolos iguales = premio según símbolo. | Partículas de "raspado", revelación casilla a casilla |
| **Tragamonedas** | 3 rodillos y una línea: pescado, ovillo, huella, campana, 7 dorado, Mamá (comodín). Pagos por tabla. | Rodillos con desaceleración, luces que corren, lluvia de monedas en jackpot |
| **Dados (Doble o Nada)** | Tira 2d6 vs el crupier. Si ganas puedes cobrar o arriesgar todo por el doble (hasta 5 veces). | Dados con rebote, corazón y sonidos que suben con cada doble (la música llega en el Hito 9) |
| **Ruleta** | Europea (0–36). Fichas repartidas por el tapete: Rojo/Negro 1:1, Par/Impar 1:1, Docena 2:1, Columna 2:1, Número 35:1. | Bola que gira y rebota, cámara que se acerca, la casa se lleva las fichas |
| **Blackjack** | Una mano contra la casa: Pedir / Plantarse / Doblar. La casa se planta en 17. Blackjack paga 3 a 2. | Cartas que salen del zapato y se dan vuelta, el Crupier con cara de póquer |

**Rasca y Gana** (hecho, PR 1 del Hito 8). Tres símbolos iguales pagan (nunca hay dos tríos en una tarjeta):

| Símbolo | Pescado | Ovillo | Huella | Campana | 7 | Mamá | Nada |
|---|---:|---:|---:|---:|---:|---:|---:|
| Paga | ×1 | ×2 | ×3 | ×7 | ×20 | ×50 | – |
| Probabilidad | 19% | 11% | 5% | 2% | 0,6% | 0,3% | 62,1% |

La lámina se raspa de verdad, arrastrando la moneda o a clicks; con casi la mitad de la casilla limpia, salta
el símbolo. Al aparecer el tercero igual se abre el resto y se cobra; "RASPAR TODO" lo hace por ti. Con dos
campanas, sietes o Mamás a la vista suena el corazón. Las tarjetas sin premio se arman al azar, sin "casi
aciertos" a propósito (diseño responsable). Recuperar la apuesta (×1) no se festeja como un premio.

**Tragamonedas** (hecho, PR 3 del Hito 8). Paga la línea del medio, en cualquier orden; Mamá vale por cualquiera:

| Línea | 2 pescados | 3 pescados | 3 ovillos | 3 huellas | 3 campanas | 3 sietes | 3 Mamás | Nada |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Paga | ×1 | ×2 | ×3 | ×5 | ×12 | ×50 | ×100 | – |
| Probabilidad | 23,85% | 4,4% | 4,1% | 2,15% | 1,15% | 0,35% | 0,1% | 63,9% |

Cada rodillo es una tira fija de 20 símbolos (`SLOTS_REELS`) y todas las paradas valen igual: las probabilidades salen
de contar las 8.000 combinaciones (97% justo) y lo que se ve girar es la tira de verdad, sin "casi aciertos" armados.
Premia casi tan seguido como el Rasca y Gana, con premios mayores más grandes. **Jackpot** = tres 7 o tres Mamás
(0,45%, una de cada 220): da el logro "¡Jackpot!". Los rodillos frenan de izquierda a derecha (unos 2 s); si los dos primeros
van para campana o mejor, el último frena de a poco con el corazón. Un click en la máquina los frena ya: no cambia el
resultado, y la ventana lo dice.

**Dados, Doble o Nada** (hecho, PR 4 del Hito 8). La casa (Dadito) tira dos dados y después tiras tú; gana la suma
mayor y paga ×2. Ahí eliges, sin apuro: **cobrar** o **arriesgar todo por el doble**, hasta 5 veces. El quinto doble
cobra solo el ×64 y da el logro "Dobles de racha".

| Llegar a | Ganar | 1 doble | 2 dobles | 3 dobles | 4 dobles | 5 dobles |
|---|---:|---:|---:|---:|---:|---:|
| Paga | ×2 | ×4 | ×8 | ×16 | ×32 | ×64 |
| Probabilidad (si siempre arriesgas) | 48,5% | 24,2% | 12,1% | 6,1% | 3% | 1,5% |

- **Empates**: en la primera tirada, 7 a 7 lo gana la casa (de ahí sale su ventaja: 96,96%) y los demás se repiten. En
  los dobles se repiten todos: cada uno es mitad y mitad exacto, así que arriesgar no cambia lo que la mesa devuelve.
- Cada tirada se decide y se guarda **al apretar el botón**: recargar no deshace un doble perdido. Cerrar la ventana con
  un premio sin cobrar lo cobra. Los botones tardan 0,45 s en responder, para que un click de más no decida por ti.
- **Suspenso solo si es de verdad**: si tu último dado decide la tirada, sale más lento, con el corazón y "¡Necesitas 5 o
  más!"; si ya está ganada o perdida, cae normal. Un click en la mesa apura los dados y avisa que el resultado no cambia.
- La propina del Crupier Amigo se suma una sola vez, al cobrar.
- La mesa ocupa casi toda la pantalla: la casa a la izquierda y tú a la derecha, con dados grandes. La apuesta va en una
  barra angosta, y cada escalón de la escalera muestra lo que paga **y su probabilidad**; el resto, en "Probabilidades".

**Ruleta europea** (hecho, PR 5 del Hito 8; con varias fichas desde el PR siguiente). La mesa ocupa casi toda la
pantalla y se juega como en un casino: se reparten **fichas** por el tapete (0 a 36 en 3×12, las columnas "2 a 1" al
final de cada fila, las tres docenas y Par / Rojo / Negro / Impar) y GIRAR cobra todo lo que hay.

- **La Gata Ruleta es la crupier**: está echada sobre el paño, a la izquierda de la rueda y con una pata apoyada en su
  aro. Mientras esperas respira, mece la cola y de vez en cuando parpadea, mueve una oreja o mira la rueda; al girar le
  da un zarpazo a la rueda, sale la bola y la sigue con la mirada. Si cobras al menos lo que pusiste, te saluda con la
  patita en alto, como el gato de la suerte; si gana la casa, sonríe pícara y arrastra las fichas.
- **La mesa tiene vida** (solo presentación, no cambia nada del juego): entre las patas de la gata, cuatro pilas de fichas
  de la casa que crecen con lo que pierdes y bajan con lo que paga; la rueda con su base de madera y un brillo fijo; el
  foco que la ilumina, con polvito flotando y un destello cuando cae la bola, y algún destello en los dorados.
  Con **Reducir efectos** no hay polvito, destellos ni fichas volando; la gata se sigue moviendo.

- **Las fichas** son tu dinero puesto en la mesa, no otra moneda: no hay que cambiar nada, y se ven con su valor en $
  para no confundirlas con las fichas del Árbol. La barra de la izquierda trae **cuatro valores redondos** (serie 1, 2, 5,
  10, 20, 50…) sacados de lo que puedes apostar (tu dinero, hasta el tope): la más grande es la mayor que entra 4 veces y
  cada una de las otras está dos lugares más abajo en la serie. Con $4,2M: $10K, $50K, $200K y $1M.
- Cada click en una casilla pone la ficha elegida (las pilas se ven una encima de otra); el **click derecho** o QUITAR
  sacan la última, BORRAR saca todas, REPETIR pone la jugada anterior y ×2 la duplica. Nada se cobra hasta GIRAR y lo
  puesto se recuerda al cerrar la ventana. Recién cobrada una tirada, GIRAR repite la misma jugada.
- Lo que hay en la mesa **no pasa del tope ni de tu dinero**, y la espera sale del total (como en las otras mesas).
- La **jugada gratis del Crupier** es la ficha dorada de la casa (vale lo de siempre): se pone donde quieras y no se paga.
  Sola gira aunque la mesa esté esperando; con fichas tuyas, esas esperan a que la mesa esté lista.
- Al cobrar, **la casa se lleva a su caja las pilas que perdieron**; sobre las que ganaron sube lo que pagó cada una y
  se van al cartel del premio, junto con lo que paga la casa de su caja.

| Apuesta | Rojo o Negro | Par o Impar | Docena | Columna | Número |
|---|---:|---:|---:|---:|---:|
| Paga | ×2 (1 a 1) | ×2 (1 a 1) | ×3 (2 a 1) | ×3 (2 a 1) | ×36 (35 a 1) |
| Probabilidad | 48,6% | 48,6% | 32,4% | 32,4% | 2,7% |

- **El 0 pierde todo menos el 0** (2,7%): de ahí sale la ventaja de la casa, igual en todas las apuestas, **97,30%** (36/37).
  Cada pila cobra por su cuenta, así que **repartir no cambia lo que devuelve** (la tabla lo dice).
- La tabla de pagos está en el desplegable **Probabilidades** (arriba a la derecha), con "No cobras nada" según lo que
  hay en el tapete. Abajo, siempre a la vista: lo que hay en la mesa, lo máximo que puede pagar (y con qué número) y la
  probabilidad de cobrar algo. Al pasar por una casilla, cuánto paga y su probabilidad.
- Las apuestas entre números (caballo, calle, cuadro, línea) quedan para más adelante.
- El número sale **al apostar** y se guarda: recargar a mitad del giro lo vuelve a girar y cae igual. Cerrar la ventana
  cobra lo que haya.
- La bola corre al revés por la pista unos 2,6 s, cae, rebota de 2 a 4 veces (sorteado **sin mirar tu apuesta**: no hay
  "casi aciertos" armados) y la rueda frena con su casilla arriba (unos 5 s en total). En los rebotes la cámara se acerca
  al doble y suena el corazón; con **Reducir efectos** no se mueve y la bola rebota solo 2 veces. Un click en la mesa apura
  el giro, y la ventana dice que el resultado no cambia.
- Acertar un **número** (con cualquier ficha, también la de la casa) da el logro "Pleno".

**Blackjack** (hecho, PR 7 del Hito 8). Una mano contra la casa, que atiende el **Crupier** (el gato esmoquin de la
Sala VIP), y se ve **en primera persona**: sentado a la mesa, con el Crupier grande enfrente, el salón detrás y la mesa
de media luna abajo (boceto del dueño). A la izquierda, la misma barra de fichas que la Ruleta.

- **Reglas**: llegar a 21 sin pasarse; las figuras valen 10 y el As 1 u 11. **Pedir**, **Plantarse** o **Doblar** (solo con
  las dos primeras cartas: pones otra vez tu apuesta, recibes una sola carta y te plantas). **La casa se planta en 17**,
  también con 17 blando. Gana el que queda más cerca de 21 sin pasarse; empatar devuelve lo apostado. Sin dividir pares,
  seguro ni rendición.
- **Baraja infinita**: cada carta sale al azar de las 52, sin acordarse de las anteriores (contar cartas no sirve).
- **La casa espía**: con un As o un 10 a la vista mira su carta tapada; si tiene Blackjack, la mano termina ahí (no llegas
  a doblar para perder el doble).
- **Una sola mano** por vez. Las fichas van al **círculo**; REPARTIR cobra lo que hay. **Doblar** cobra otra vez lo mismo,
  con tu dinero aunque pase el tope, y alarga la espera de la mesa lo que corresponde a lo puesto de más. La **jugada
  gratis del Crupier** es la ficha dorada de la casa, sola en el círculo; si doblas, la casa pone otra.
- Las cartas se deciden y se guardan **en cada jugada** (repartir, pedir, doblar, plantarse): recargar deja la mano tal
  cual. Cerrar la ventana a mitad de la mano es plantarse, y se cobra.

| Resultado | Blackjack (As y un 10) | Le ganas | Empate | Gana la casa |
|---|---:|---:|---:|---:|
| Paga | ×2,5 (3 a 2) | ×2 (doblando, ×2 sobre el doble) | ×1 (lo apostado) | – |
| Probabilidad (jugando perfecto) | 4,5% | 38,7% | 8,6% | 48,1% |

- Devuelve **98,91%** jugando perfecto (contado exacto: todas las manos posibles con la mejor jugada en cada paso), y la
  simulación de 10M de manos con semilla da lo mismo ±0,5%. Lo que pones de más al doblar no lleva la propina del Crupier
  Amigo (con 5 niveles, 109,7%).
- **Mientras decides**, abajo, siempre: la probabilidad de **pasarte si pides** y la de que **la casa se pase** con la
  carta que muestra (con un 6, 42%; con un As, 17%). La tabla de pagos está en el desplegable
  Probabilidades.
- **Suspenso honesto**: cuando juega la casa, la carta que puede pasarla (pide con 12 a 16) viene despacio, con latidos; las
  demás, a su ritmo. Si ya te pasaste, no hay suspenso. Un click en la mesa apura y la ventana dice que no cambia nada.
- **El Crupier tiene cara de póquer**: respira, baraja mientras la mesa espera, reparte deslizando las cartas, espía su
  carta tapada, se toca la visera cuando ganas y te paga de su caja, sonríe apenas cuando gana la casa y se lleva tus
  fichas. Solo un **Blackjack natural** le rompe la cara de póquer: si es **tuyo**, se enoja (se queda helado, echa vapor, golpea la
  mesa y se cruza de brazos) y sale el logro "Blackjack natural"; si es **suyo**, festeja a los saltitos y aplaude.
- Juice: "¡BLACKJACK!" con rayos y monedas, "¡TE PASASTE!", "¡LA CASA SE PASA!", el total que brilla con 21, el foco con
  polvito y destellos en los dorados. Con **Reducir efectos** no hay polvito, destellos, fichas que vuelan ni temblores; el
  Crupier se sigue moviendo.

---

## 9. Juice y estímulos (la parte más importante)

### 9.1 En cada click a Mamá
- Squash & stretch de Mamá (80 ms), partícula de corazón/estrella en el punto del click.
- Texto flotante "+1" (tamaño/color según cuánto suma), con dispersión aleatoria.
- **Contador del huevo gordo** a la izquierda de la barra: el ícono salta con cada huevo; en 9/10 late y el número se pone
  dorado. El gordo cae pesado: golpe en la mesa, polvo, estrellas, temblor de 2 px y "¡HUEVO GORDO! ×5" (como mucho un cartel
  cada 1,2 s). Mientras espera lleva aura dorada y su "×5" encima.
- Sonido "pop" con **tono aleatorio ±8%** y que sube con el combo.
- La barra se llena con easing y un brillo que la recorre.
- **Crítico** (×10): "¡CRÍTICO!" dorado sobre el click (como mucho uno cada 0,35 s, para que no se
  amontonen), zarpazo `crit`, estrellas, chispas y un temblor de 2 px.
- **Medidor de combo** debajo del "n/N" (desde el primer nivel de Racha Gatuna): barrita naranja con una
  llamita en la punta que crece con el combo y "×1,6" a la derecha; al llegar al máximo se vuelve dorada.
  Cada 10 de combo suena `combo_up` (más agudo en cada escalón) y la llama salta; al perderlo se vacía
  y la llama se apaga en humo.
- **Barrida** (Patita Barredora): cada huevo abierto pasando el mouse a menos de 0,45 s del anterior sube
  el tono de su "pop" (+5% por huevo, hasta +60%) y suelta una estrella: barrer una fila suena a escala.

### 9.2 Escalado de la revelación por rareza
| Rareza | Duración | Efectos |
|---|---|---|
| Común | 0.4 s | pop, puff de humo, tarjeta pequeña |
| Poco común | 0.6 s | + destellos verdes |
| Especial | 0.9 s | + rayos de luz detrás, temblor leve |
| Épico | 1.5 s | + oscurece el fondo, huevo tiembla y brilla, fanfarria corta, confeti morado |
| Legendario | 2.5 s | + cámara lenta, rayos dorados giratorios, lluvia de monedas, banner "¡LEGENDARIO!" |
| Mítico | 3.5 s | + pantalla en negro con latido, flash, temblor fuerte, coro, partículas rosas por toda la pantalla |
| Cósmico | 5 s | + el fondo se vuelve galaxia, todos los colores ciclan, el contador de dinero explota |

### 9.3 Siempre presentes
- **Contador de dinero que rueda** (tween de número, no salto). Si sube mucho de golpe: escala y brillo.
- Monedas que vuelan desde el gato al contador (arco + rebote en el contador).
- Luces del casino de fondo parpadeando en patrones; letrero de neón "GAMBLE CATS" con parpadeo ocasional.
- Popups de hito: "¡Primer Épico!", "¡$1 Millón!", "¡Nivel de Mamá 10!".
- Botones: hover sube 1 px, press baja y hace "click"; comprar = "ka-ching" + monedas.
- Ajuste **"Reducir efectos"**: sin flashes, sin temblores, partículas al 30%.

### 9.4 Tienda, habilidades y Mamá (Hito 5)
- Botón de la Tienda: late (y brilla dorado) mientras algo se puede pagar con el cajón cerrado. En el
  cajón, las filas pagables tienen borde dorado y dan un saltito justo cuando te alcanza.
- Comprar: `buy` ("¡ka-ching!"), el ícono hace pop y salen monedas del contador hacia la fila. No te
  alcanza: `cant_afford` y la fila tiembla.
- **Patita Mecánica** a la izquierda del cojín: aparece con un "puf" al comprarla; en cada click
  automático estira el brazo, Mamá se aplasta apenas y sale un "+N" chiquito arriba del brazo.
- **Botones de habilidades** abajo a la izquierda: mientras se recargan, un reloj tramado tapa la parte
  que falta y se ve el tiempo ("12m", "42s"); listas, laten y suena `ability_ready`. Usarla:
  `ability_use`, estrellas y chispas.
  - Hora Feliz: cartel "¡HORA FELIZ! ×5 · 0:27" arriba con cuenta regresiva, destello dorado, confeti y
    las luces de las tragamonedas corren 3× más rápido mientras dura.
  - En pausa, los carteles se mudan a un panel "EN PAUSA" abajo a la derecha, con el tiempo que les queda y dos barritas
    que parpadean; al seguir vuelven a su lugar con un salto.
  - Los huevos que caen con Hora Feliz o Frenesí llevan aura dorada y su "×5" encima hasta que los abres (también el huevo gordo).
  - Lluvia de Huevos: los 10 huevos caen escalonados (uno cada 0,11 s) y la pantalla tiembla un poco.
  - Todo al Rojo: una ficha roja late junto a la barra hasta que cae el huevo garantizado.
- **Regalo de nivel**: cuando Mamá festeja, sale "¡2 huevos de regalo!" y caen uno detrás del otro.
- **Accesorio de Mamá** (cada 5 niveles): al cerrar la tarjeta que la sube de nivel, el accesorio nuevo
  cae sobre su cabeza con rebote, estrellas y el aviso "¡Mamá estrena accesorio: …!". Sigue a la cabeza
  en cada frame (respiración, click, squash & stretch).

---

## 10. Interfaz (640×360)
**Mamá es la protagonista y el escenario usa todo el ancho** (decidido en el Hito 1). Nada de paneles
fijos a los lados: la Tienda, el Catdex y Renacer son **botones en los bordes** que despliegan
su menú (un cajón que entra deslizándose desde ese borde y se cierra con el mismo botón o con ✕);
Renacer abre el Árbol Cósmico a pantalla completa. El casino no tiene botón: se entra por la puerta de la
Sala VIP, en el escenario (§8).
La tarjeta de revelación es una **ventana emergente** sobre el escenario (fondo oscurecido con tramado).
```
┌──────────────────────────────────────────────────────────────────────────┐
│ $ 12.4M  (+3.2K/huevo)          GAMBLE CATS (neón)        ◆ 37 fichas   ⚙ │
│                                                                          │
│[📖]                     cortinas · luces · tragamonedas              [💰]│
│Catdex                                                              Tienda│
│                               ★ MAMÁ ★ (96×96)           ◆ 52/150  [♻]│
│                              (cojín sobre fieltro)                Renacer│
│              tragamonedas              puerta de la SALA VIP (§8)         │
│                         ▓▓▓▓▓▓▓▓▓▓░░░░░  34/50                           │
│                              combo x1.4 🔥                               │
│                      🥚   🥚   🥚   🥚   🥚   🥚                            │
│[🍸][☁][●] ← habilidades              toasts                              │
└──────────────────────────────────────────────────────────────────────────┘
   Botón [💰] → cajón de la Tienda desde la derecha (mejoras, x1/x10/MAX), sin tapar a Mamá.
   Botón [♻] (Hito 7: a la derecha, debajo de la Tienda) → **Árbol Cósmico** a pantalla completa (ver abajo).
   Se ve desde el principio, apagado y con candado (igual se puede entrar a mirar); a su izquierda muestra el avance
   (`52/150`). Al llegar al mínimo el candado salta, el botón late y baja el cartel "¡YA PUEDES RENACER!" (pasa adelante de los
   logros; si hay una tarjeta abierta, espera a que la cierres). El candado es solo para antes del primer renacer. El contador "◆ 37 fichas" aparece junto a ⚙ desde que tienes fichas.
   **Árbol Cósmico**: al abrirlo el casino se oscurece con un tramado y se convierte en un cielo nocturno con
   marco dorado; Mamá se queda en su cojín y detrás de ella crece una ruleta que gira (8 fotogramas
   dibujados, sin rotar el sprite). Del aro salen cuatro ramas (una por palo) y los nodos aparecen
   uno tras otro como fichas de casino: dorada ♦, violeta ♠, rosa ♥ y verde ♣; apagada y con candado si
   falta el padre. Comprados llevan aro de neón cian (de oro con brillantes al máximo) y su rama a los
   hijos se enciende en neón del color del palo. Click en un nodo → ventanita con nombre, nivel, descripción, "actual → siguiente",
   precio y Comprar. Arriba: tus fichas y ✕ (o Esc); abajo: [Canje: +N] (abre la Mesa de Canje encima)
   y [¡RENACER!] (pide confirmación). El juego sigue corriendo atrás; al renacer, el árbol se vuelve
   a abrir cuando las fichas llegan al contador.
   Los botones de habilidades (uno por habilidad comprada) van abajo a la izquierda; los huevos no caen
   ahí, ni sobre la Patita Mecánica ni sobre el combo.
   Debajo del Catdex, sobre la pared, la columna de últimos gatos (revelación rápida, §2.3).
```
**Vista del escenario: frontal** (elegida por el dueño): Mamá frente a la pared de tragamonedas, huevos
sobre el fieltro delante de ella. La vista *cenital* (mesa ovalada vista desde arriba, huevos en un anillo
alrededor de Mamá) **queda guardada para usarla después** (p. ej. si la capacidad de huevos no cabe en la
frontal, o para una mesa o modo especial): fondo en `art/backgrounds/casinoTop.ts` y layout `TOP` en
`casinoLayout.ts`. No borrarla.
- **Menú principal** *(2026-12-28)*: la fachada del casino de noche, la misma calle de la primera página de la intro (§12b), con el
  salón sonando apagado detrás de la puerta. Jugar es empujar esa puerta.
  | Quién lo abre | Qué ve | Qué pasa |
  |---|---|---|
  | Alguien nuevo | **Jugar** | El dibujo se mete en el marco y sigue la intro, en la misma calle |
  | Con partida | **Continuar**, con dinero, nivel, gatos y deuda | Llegan tus patitas, se abre la puerta y la cámara entra al casino. Otro click la apura |
  | Con el final visto | Es de mañana, los ojos duermen y la puerta quedó abierta | Entras caminando |
  - **Partida nueva** pregunta dos veces (la misma ventana de Borrar partida) y empieza por la intro. **Ajustes** es el mismo cajón del
    juego. El idioma está a la vista, arriba a la derecha.
  - Se vuelve desde el casino con **Volver al menú**, al final de Ajustes: guarda la partida y el tiempo no corre.
- Ajustes *(Hito 9)*: idioma, números (el mismo de muestra en las dos notaciones: `1,23M` o `1,23e6`), volumen de todo,
  volumen de la música y reducir efectos. Debajo, **Tu partida**:
  - **Guardar copia**: muestra la partida como texto, ya seleccionado, con un botón Copiar. Si el navegador no deja copiar, dice
    que uses Ctrl+C.
  - **Cargar copia**: pegas el texto. Si no sirve, avisa y no toca nada. Si sirve, muestra tu partida y la copia lado a lado
    (dinero, nivel, gatos, renaceres, tiempo) y recién ahí pide confirmar. La copia trae sus ajustes, pero nunca apaga
    "Reducir efectos" si aquí está encendido.
  - **Borrar partida**: pregunta dos veces, y la segunda con los botones al revés, para que un doble click no borre nada. Los
    ajustes se quedan.
- Primeros 60 s guiados por el Crupier (§12b), que reemplaza las viejas pistas "¡Haz click en Mamá!" y "¡Abre el huevo!".

---

## 11. Ritmo objetivo (validar con `npm run sim`)
**Vigente desde el 2026-12-24** (pedido del dueño: más dinámico, y que avance el que juega). El simulado ahora clickea 4,5
veces por segundo, como una persona (antes 6). Medianas de 20 partidas:

| Momento | Objetivo | Antes | Ahora |
|---|---|---:|---:|
| Primera mejora | < 30 s | 24 s | 10 s |
| Primer Épico | 3–6 min | 6,8 min | 5,7 min |
| Primera habilidad (Hora Feliz) | 3–7 min | 12,1 min | 4,7 min |
| Primer Renacer | 10–16 min | 29,9 min | 13,2 min |
| Segundo / tercer Renacer (desde el anterior) | 7–12 / 6–12 min | 17,0 / 15,8 min | 9,1 / 8,3 min |
| Primer Mítico | 30–90 min | más de 90 min | 45 min |
| Dinero de la 1.ª partida por jugar (huevos, gordos, gatos nuevos, regalos) | ≥ 55% | 16% | 63% |
| Dinero de la 1.ª partida por eventos | ≤ 25% | 73% | 23% |
| Espera más larga sin poder comprar (1.ª partida) | ≤ 1 min | 3,6 min | 0,7 min |
| Compras en la 1.ª partida | – | 70 | 115 |

Es un demo: los minutos son una guía para que nada se trabe, no una meta a afinar. Recortar solo los eventos, sin tocar el
nivel de Mamá, empeoraba todo (primer renacer a los 45 min): los dos cambios van juntos. Lo que queda flojo: desde el
minuto 10 cada huevo pide solo unos 3 clicks a Mamá (antes, entre 13 y 18), así que se pasa más tiempo abriendo. Ojo al sumar gatos: las
fichas salen de copias de una misma especie, así que con más especies por rareza el renacer se alarga y hay que ajustar los lotes.

**Con el casino** (2026-12-26, apostando el 25% en el Rasca y Gana): segundo y tercer renacer a +9,0 y +8,6 min, casi igual que sin
jugar, y la ganancia neta es 0% del dinero. Con la jugada gratis de 10 min llegaba al 4–8% desde la segunda partida.

**Historia** (con 6 clicks/s y la economía de antes; los párrafos que siguen son de esas versiones):

| Momento | Objetivo | Sim (Hito 5, con revelación rápida) | Sim (Hito 6, con eventos) | Sim (Hito 7, 3 renaceres) | Sim (Hito 7, árbol VIP) |
|---|---|---|---|---|---|
| Primer huevo | < 10 s | 1,5 s | 1,5 s | 1,5 s | 1,5 s |
| Primera mejora | < 30 s | 22 s | 22 s | 22 s | 22 s |
| Primer Épico | 3–6 min | 4,6 min | 5,8 min | 5,8 min | 5,8 min |
| Primera habilidad (Hora Feliz) | 8–12 min | 10,7 min | 10,2 min | 10,2 min | 10,2 min |
| Primer Renacer disponible | 20–30 min | 23,6 min | 25,4 min | 25,4 min | 25,4 min |
| Segundo Renacer | 15–20 min después del primero | – | – | 16,7 min (p10–p90: 14,7–20,1) | 15,5 min (12,1–19,2) |
| Tercer Renacer | igual o más rápido que el segundo | – | – | 10,3 min (8,2–13,1) | 12,7 min (9,4–15,4) |
| Primer Mítico | ~1–2 h | 1,1 h | 1,3 h | 1,6 h (1,3 h sin renacer) | 1,4 h |

Desde el Hito 7 el jugador simulado renace en cuanto puede (el canje llega a 150) y gasta las fichas en la
Árbol Cósmico en lo que más rinde por ficha (si algo no le alcanza, ahorra). En la mediana compra: tras el 1.º
renacer Herencia Felina; tras el 2.º otra Herencia, Mejor Tasa y Capital Inicial; tras el 3.º Mamá Veterana
y Suerte de Nacimiento. Con Herencia Felina a 30 fichas el segundo renacer llegaba a los 13,9 min (muy rápido);
a 60 queda en 16,7. Con 8 renaceres las partidas bajan 26 → 17 → 10 → 9 → 9 → 8 → 7 → 7 min: se aplana, no se
dispara. El Mítico llega más tarde en tiempo total porque cada renacer reinicia la suerte de la Tienda.
Con el Árbol Cósmico (requisitos de padre y 10 nodos nuevos) el simulado puntúa un nodo bloqueado junto
con su padre. En la partida 1 compra: tras el 1.º renacer Mamá Veterana, Fuerza Felina y Herencia Felina;
tras el 2.º Mejor Tasa; tras el 3.º otra Herencia. El segundo renacer baja a 15,5 min y el tercero queda en
12,7 (antes 10,3): el árbol reparte las fichas entre más nodos.

**Casino (Hito 8, Rasca y Gana).** Sin jugar en el casino, los números no cambian (25,4 → 15,5 → 12,7 min).
Con `--casino=X` el simulado compra la mesa con sus primeras fichas y apuesta esa parte de su dinero cuando
vale al menos 1 min de ingresos (5 s por jugada). Medianas de 20 partidas de 80 min:

| Jugador | 2.º renacer | 3.er renacer | Ganancia neta del casino / dinero total |
|---|---:|---:|---:|
| No juega (fichas en lo que más rinde) | 15,5 min | 12,7 min | – |
| Compra la mesa y solo usa las jugadas gratis | 20,0 min | 14,8 min | 18,5% |
| Apuesta 25% | 21,4 min | 14,7 min | 16,8% |
| Apuesta TODO | 23,1 min | 16,7 min | 5,0% |

Ir derecho a la mesa en el primer renacer es elegir diversión antes que velocidad: casi toda la diferencia son
las 150 fichas que no fueron a mejoras que rinden. Para el tercer renacer la distancia ya es de unos 2–4 min. La
ganancia neta es casi toda de las jugadas gratis del Crupier; apostar, a la larga, pierde un 3%.

La **Tragamonedas** no mueve nada de esto: los números sin casino son idénticos (25,4 → 15,5 → 12,7 min), devuelve el mismo
97% y el Crupier regala la misma cantidad de jugadas, repartidas al azar entre las mesas que tengas.

Desde el Hito 6 el jugador simulado también atiende los eventos: clickea el 90% de las Fichas Doradas
(tarda 1,5 s en reaccionar), siempre acepta al Crupier y gira la Rueda (5,5 s). Con
el balance del Hito 5, los eventos y los logros adelantaban todo: Hora Feliz a los 4,8 min, Renacer a los 12 y Mítico
a los 31. Quien ignora los eventos ahora avanza más lento que el objetivo: son parte del juego.

El simulador (`tools/lib/sim.ts`) juega con el core real: 6 clicks/s, abre cada huevo en cuanto cae (o lo
barre, 0,08 s, si la Patita Barredora alcanza su rareza), espera la revelación solo si tiene tarjeta (y tarda
0,5 s en cerrarla, 2 s si el gato es nuevo), compra lo que "se paga más rápido" y usa las habilidades apenas
están listas. Mediana de 20 partidas con semilla. Como ahora el freno es clickear, con 4 clicks/s el ritmo es
bastante más lento (Hora Feliz ~16 min, Renacer ~37 min, Mítico ~1,9 h); la Patita Mecánica lo compensa en
parte. Además mide **clicks por huevo**: clickear a Mamá es lo que marca el ritmo (10–17 clicks/huevo
hasta los 20 min, ~6 a los 30 y ~3 desde la hora), y los huevos por minuto pasan de ~25 al principio a
~100 desde la hora de juego.

---

## 12. Logros (iniciales)
Primer huevo · 100 huevos · 10K huevos · Primer Épico/Legendario/Mítico/Cósmico · Primer dorado · Primer
holográfico · Catdex 50% / 100% · $1M · $1B · $1T · Combo 50 · Primer renacer · 10 renaceres · Jackpot en
tragamonedas · Blackjack natural · Ganar 5 dobles seguidos en dados · Número exacto en la ruleta (Pleno).
Cada logro: +2% dinero permanente.

*(Hito 6)* Los +2% se **suman** (10 logros = ×1,20). Se ven en la pestaña **Logros** del Catdex: los
conseguidos con su trofeo y los que faltan en silueta con la condición; los de renacer y minijuegos dicen
"Próximamente" hasta que llegaba su mesa (con el Blackjack ya no queda ninguno). Al conseguir uno baja un cartel arriba; si se juntan más de 3 esperando, se
muestran juntos en un solo cartel ("¡10 logros nuevos!"). Mamá también avisa cada 10 niveles (cartel de hito).

---

## 12b. Historia, deuda y tutorial (Hito 9)
Pedido del dueño (2026-12-26). Ya está todo programado: el tutorial, la deuda, la intro y el final.

### La historia
Una noche entras al casino, apuestas, ganas muchísimo y lo pierdes todo en una mano de Blackjack trucada. El dueño del casino
te encierra hasta que le pagues una deuda enorme.
- **Tú**: un gato que nunca se ve. Todo se muestra en primera persona; a lo sumo, tus patitas.
- **El Barón Zarpas**: el villano y dueño del casino. Un persa enorme y elegante.
- **El Crupier** (el de la mesa de Blackjack): repartió la mano trucada porque el Barón lo obligó. Se siente culpable, y por
  eso te guía.
- **Mamá y los gatitos** también están atrapados: pagas para liberarlos a todos, no solo a ti.
- *El Magnate* (Épico) le hace un guiño: "Compró el casino. Dos veces. El Barón se lo ganó las dos."
- Propuesta: el que hace trampa es el Barón. Las mesas de la Sala VIP son limpias y muestran sus probabilidades reales (ver
  "Diseño responsable" en `CLAUDE.md`); el Crupier lo dice.

### La deuda
- **5 pagarés**, cada uno mucho más grande que el anterior. Una sola cifra no sirve: en el sim (4,5 clicks/s, 8 partidas de
  130 min con 12 renaceres) se ganan $2,3 M por minuto al minuto 10 y $558 mil M al minuto 90, así que la barra estaría en 0% casi
  todo el juego y se llenaría de golpe. Ojo: entre renaceres seguidos el ingreso casi no sube ($12–30 M por minuto del 20 al
  60), porque las partidas se acortan de 13,5 a 3,2 min; lo que lo dispara es quedarse en una partida larga.
- Cada pagaré completo **rompe un candado de la salida**, trae una escena corta del Barón y da fichas (`src/data/debt.ts`):

| Pagaré | Monto | Fichas | Se paga a los (mediana del sim) | El Barón |
|---|---|---|---|---|
| 1 | $10 M | 20 | 12 min | Tranquilo: cree que fue suerte |
| 2 | $200 M | 50 | 36 min | Se ríe |
| 3 | $10 B | 120 | 55 min | Se enoja |
| 4 | $5 T | 250 | 1,6 h | Está nervioso y ofrece un trato |
| 5 | $30 T | — (trae el final) | 2,8 h | No lo puede creer, y propone "una última mano" |

- **La salida** está a la izquierda de Mamá, enfrente de la Sala VIP. Tocarla abre la ventana de la deuda: el pagaré en curso, cuánto
  falta, qué da, y tres botones para abonar el 10%, el 50% o todo tu dinero (nunca más de lo que falta). Si te alcanza para
  terminarlo, el botón dice "¡Pagarlo!", y lo mismo salta sobre la puerta.
- Desde el tercer candado roto se ve luz por la rendija; con los cinco, la puerta queda entreabierta.
- **Al renacer**, la confirmación trae una casilla marcada: "Pagar antes $X de la deuda". Abona todo el dinero, aunque termine varios
  pagarés. El candado se rompe a la vista: espera a que vuelvas del Árbol y a que termine el estreno de la Sala VIP.
- Lo pagado **no se pierde al renacer**. Se puede abonar de a partes, y antes de renacer se ofrece abonar el dinero que sobra,
  que si no se borra.
- La deuda **nunca crece**: sin intereses ni plazos. Presiona la historia, no el juego.
- Final a las **2–3 horas** de juego, calibrado con `npm run sim` (`-- --minutes=200 --rebirths=5 --seeds=12`). El simulado ahorra para
  un pagaré cuando le faltan 5 minutos de ingresos o menos, y abona lo que le sobra antes de renacer. Pagar no lo frena: el primer
  renacer llega a los 13,4 min (antes 13,2).

### El final
Pagas el último pagaré y el Barón ofrece "una última mano, doble o nada". El Crupier destapa la trampa delante de todos y salen
todos. **Se gana por pagar, no por apostar**: no hay nada que jugar, solo mirar.

- **Cómo se llega**: con los cinco pagarés pagados, la salida dice "¡Última mano!" y su ventana tiene el botón **Ir a la mesa**. No
  salta solo: el jugador va cuando quiere.
- Se ve igual que la intro (mismo marco, un momento por click, SALTAR) y se vuelve a ver desde esa ventana o desde Ajustes.

| Página | Momentos (un click entre cada uno) |
|---|---|
| 1. La última mano | La misma mesa y las mismas cartas · el Barón sonríe: "¿Doble o nada?" · "No. Ya pagaste": tu pata le devuelve las cartas |
| 2. La trampa | La cámara va al puño del Barón, que brilla · «¡BASTA!»: el Crupier le agarra la pata · de la manga caen tres ases, uno por uno |
| 3. Todos lo ven | La cámara pasa por las caras de los invitados: nadie aplaude · el Barón se encoge · se le cae la llave |
| 4. La puerta | La llave entra y gira · la mañana inunda el casino · Mamá y los gatitos salen en fila |
| 5. La calle | Para de llover · el edificio cierra los ojos, sale el sol y el retrato del Barón se descuelga |
| 6. Todos juntos | Mamá te mira y parpadea despacio · los números de tu partida (tiempo, caricias, gatitos) · "Ya no le debes nada a nadie" y **Fin** |

- **Después se sigue jugando** con la misma partida. Quedan tres recuerdos: la puerta **abierta** con la luz de la mañana, el
  **Barón Zarpas en el Catdex** (sección "Secreto": friega vasos para pagar lo que debe; no sale de ningún huevo ni cuenta para
  completar la colección), y el botón "Ver el final" en Ajustes. El Crupier te lo cuenta en su última lección.

### La intro
Corta, se puede saltar y volver a ver desde Ajustes. Ilustraciones de **dibujo animado** (no pixel art: decisión del dueño) con
piezas en movimiento, y cada página **se da vuelta como una carta**. Los personajes y los lugares son los del juego.
- **Avanza por momentos**: un texto corto, lo que se mueve, y espera un click. La flechita de seguir sale recién cuando termina el
  movimiento; antes, un click solo completa el texto. El texto no adelanta lo que todavía no se vio (el "veintiuno" llega después
  de las cartas), y la cámara se acerca a lo que hay que mirar.
- **Sale sola** en una partida nueva (al tocar Jugar en el menú, o al borrar la partida), antes del casino, y una sola vez. A una partida ya empezada no se la
  interrumpe: tiene el botón "Ver la intro" en Ajustes, y mientras la mira el juego queda en pausa.

Las ocho páginas (los momentos en `src/data/story.ts`, los textos en `intro.*` y el movimiento en `src/scenes/intro/`):

| Página | Momentos (un click entre cada uno) |
|---|---|
| 1. La calle | Noche de lluvia y el neón del casino. Empujas la puerta y la cámara entra |
| 2. El salón | Todo brilla y los invitados caminan · la cámara va hacia dos de ellos: nadie te pregunta quién eres, solo cuánto traes |
| 3. La palanca | La bajas y los rodillos giran · **cada click frena uno**: siete · siete · ¡siete! La máquina abre los ojos y salen las monedas |
| 4. Las fichas | Te llueven y las abrazas · todos te aplauden · todo se apaga menos la puerta, que nadie mira |
| 5. La sombra | La lámpara falla y una sombra cubre la mesa · abre los ojos · sonríe: "¿Doble o nada?" |
| 6. La mano | Tienes veinte · el Crupier no te mira a los ojos · el Barón da vuelta sus cartas · veintiuno |
| 7. El contrato | Lo pierdes todo, y también lo que no tenías · tu patita firma. La vela se apaga |
| 8. Encerrado | Cinco candados se cierran · dos ojos te miran en la oscuridad · se prende una luz: es Mamá, triste hasta que te ve |

- **Al final no hay corte**: se encienden los neones, la cámara se aleja hasta mostrar todo el casino, el dibujo se sale del marco y se
  esfuma sobre el juego de verdad, que está en el mismo lugar.
- **Con "Reducir efectos"** no hay fallas de luz, temblores ni vueltas de carta, y la cámara no viaja: salta al lugar.

### El tutorial
Sobre el boceto del dueño (`bocetos/tutorial-crupier.webp`, solo en su compu): el Crupier en grande abajo a la izquierda, un cuadro
de diálogo con su nombre, SALTAR y una flechita. El fondo se oscurece y solo queda iluminado lo que explica; al terminar, todo
vuelve a la normalidad. Diálogos entretenidos, con animaciones.

Son 8 lecciones y 5 escenas del Barón (`src/data/tutorial.ts`), y cada una se ve una sola vez:

| Lección | Cuándo llega | Qué ilumina | Cuándo termina |
|---|---|---|---|
| Mamá | Al empezar | Mamá y su barra | Cae el primer huevo |
| El huevo | Se queda quieto en el fieltro | El huevo; después, tu dinero | Lo abres y cobras la tarjeta |
| La primera mejora | Te alcanza para Patitas Fuertes ($8) | El botón de la Tienda; después, la fila | La compras |
| La deuda | A los 10 huevos abiertos, después de la primera mejora | La salida | Tres frases (la segunda la dice el Barón) |
| Habilidades | Te alcanza para la más barata | El botón de la Tienda | Dos frases |
| Renacer | Ya puedes renacer | El botón de Renacer | Dos frases |
| Árbol Cósmico | La primera vez que entras | El Árbol | Dos frases |
| Sala VIP | Se abre la puerta | La puerta | Dos frases |
| Pagarés 1 a 5 | Cae su candado | La salida | Dos o tres frases: el Barón y el Crupier |

- **El Barón** habla en el mismo cuadro, con su nombre. Entra por la derecha con un pisotón y el Crupier se va mientras tanto.
- **Tú haces cada acción de verdad.** Mientras tanto, los clicks pasan solo por lo iluminado; si tocas lo oscuro, la luz late.
  Entre el huevo y la mejora el Crupier se va y te deja jugar; si el primer gatito ya te dio los $8, se va igual un momento.
- El reloj se congela mientras habla (`freezeTime`, §6). Los carteles de logros en fila le ceden el turno: termina de pasar el que está
  en pantalla, habla él y después salen los demás.
- **Espera su turno**: no aparece encima de una tarjeta, la Rueda, una mesa, un cajón ni una ventana, ni si hay un Crupier de visita o
  una Ficha Dorada en pantalla. Si algo lo interrumpe, vuelve después donde había quedado.
- **SALTAR** cierra solo lo que está explicando. Las visitas siguientes llegan igual, y cada una se puede saltar.
- El texto se escribe letra por letra. Un click lo completa y otro sigue; recién llegado no cuenta clicks por 0,6 s, para que no
  lo saltes sin querer si venías clickeando a Mamá.
- El dinero lo dan los huevos, no los clicks: por eso dice "Tócala para que suelte huevos".
- El cuadro va arriba en el paso del huevo, para no tapar el fieltro. Si el huevo cae a la izquierda, el Crupier se para a la derecha.
- **Partidas ya empezadas**: no ven el inicio, pero sí la visita de cada cosa que todavía no descubrieron.
- Con el Crupier sobran dos carteles: el primer "¡Ya puedes renacer!" y el del regalo de la Sala VIP. Si ya lo oíste, salen como siempre.

---

## 13. Fuera de alcance (por ahora)
Progreso offline, multijugador, backend, cuentas, anuncios, compras reales, segundo escenario.

---

## 14. Decisiones abiertas (preguntar al dueño cuando se llegue ahí)
- Nombre propio de la Mamá gata (propuesta: "Mamá Lucky").
- ¿Segundo nivel de prestigio (p. ej. "Dueño del Casino") más adelante?

## 15. Registro de decisiones
| Fecha | Decisión | Motivo |
|---|---|---|
| (inicio) | Phaser 4 + TS + Vite, web primero | Iteración rápida, Claude Code puede verificar visualmente con Playwright |
| (inicio) | Solo clicks activos, sin offline | Pedido del dueño |
| (inicio) | Español + inglés desde el día 1 | Pedido del dueño |
| 2026-11-29 | Repo **público** en GitHub | GitHub Pages gratis solo funciona con repos públicos. Aprobado por el dueño |
| 2026-11-29 | Rarezas: estilo lotería **balanceado** (ver nota en §3). Late game "una locura": muchos Míticos con mucha inversión | Con la tabla original el Mítico domina el ingreso y la suerte invierte las rarezas. Decisión del dueño |
| 2026-11-29 | Casino: RTP puede superar 100%, pero **cada mesa tiene cooldown** (ver §8) | Que ganar dé premios grandes sin que apostar sea la mejor granja. Decisión del dueño (opción B) |
| 2026-11-29 | Plantilla `phaserjs/template-vite-ts` clonada directo, sin su `log.js` | El CLI `npm create @phaserjs/game` solo es interactivo; es la misma plantilla. `log.js` enviaba telemetría a un servidor externo |
| 2026-11-29 | TypeScript 6.0 (no 7) · Node 26 LTS · `tools/*.ts` con `node` directo | typescript-eslint aún no soporta TS 7; Node 26 ejecuta TS sin dependencias extra |
| 2026-11-29 | Vite `base: './'` (rutas relativas) | El mismo build sirve en GitHub Pages (`/gamble-cats/`) y en itch.io |
| 2026-11-29 | Skills de Phaser en `.claude/skills/phaser-<tema>/` (21 de 28, sin física/tilemaps/curvas) | Claude Code solo descubre skills a un nivel de profundidad |
| 2026-11-29 | `roundPixels: true` explícito | En Phaser 4 viene en `false` por defecto (en v3 era `true`) |
| 2026-11-29 | Escena de prueba del Hito 0 con fuente del sistema y textos sin `t()` | Andamiaje temporal: la fuente pixel llega en el Hito 1 e i18n en el Hito 2; la escena se borra en el Hito 2 |
| 2026-11-29 | Fuente bitmap **propia** `gc_small` (5×7, dígitos de ancho fijo) en vez de descargar una | Nitidez sin suavizado, español completo bajo control, sin licencias de terceros. Elegido por el dueño |
| 2026-11-29 | `pngjs` como única dependencia nueva del pipeline de arte | Escribir el atlas y leer los PNG dibujados a mano (ya prevista en CLAUDE.md) |
| 2026-11-29 | Layout del escenario: panel izq. 0–120, escenario 120–460 (centro x=290), tienda 460–640; mesa desde y=236 | Proporciones del boceto de §10; vive en `art/backgrounds/casinoLayout.ts` y se ajusta en el Hito 2 |
| 2026-11-29 | Mamá (borrador): gata **calicó** con moño de terciopelo y medalla-ficha dorada, sentada en un cojín | Las calicó casi siempre son hembras: encaja con "mamá". Pendiente de aprobación de estilo |
| 2026-11-29 | La escena de prueba pasa a ser la **vitrina de estilo** del Hito 1 (textos aún sin `t()`) | Ver todo el arte junto en el escenario; se reemplaza por CasinoScene en el Hito 2 |
| 2026-12-02 | Mamá **96×96** (era 64) y huevos **24×30** (eran 16×20), redibujados a tamaño real | Pedido del dueño: Mamá debe verse grande y "clickeable"; huevos más visibles |
| 2026-12-02 | Sin paneles fijos: botones en los bordes que despliegan menús (cajones) y tarjeta emergente | Pedido del dueño: los paneles le quitaban espacio y protagonismo a Mamá (ver §10) |
| 2026-12-02 | Se prueban dos vistas del escenario (frontal y cenital); el dueño elige | Pedido del dueño: con la cenital los huevos rodean a Mamá y caben más |
| 2026-12-02 | **Vista frontal** elegida; la cenital se conserva (arte + layout) para usarla más adelante | Decisión del dueño |
| 2026-12-02 | Hito 2: los **24 gatos** entran en los datos con textos es/en; los 21 sin dibujo salen con una silueta "?" teñida de su rareza hasta el Hito 4. Huevos borrador para las 5 rarezas sin dibujo | Que todas las rarezas puedan salir desde ya. Aprobado por el dueño |
| 2026-12-02 | Nivel de Mamá (XP y subida) ya funciona desde el Hito 2, con solo "Mamá Nv. N" en el HUD; la celebración llega en el Hito 5 | Sin tienda, es lo único que da sensación de progreso. Aprobado por el dueño |
| 2026-12-02 | Números: 3 cifras + sufijo (K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc, luego aa…zz, luego científica), **redondeo hacia abajo**, separador decimal según idioma (`1,23K` / `1.23K`) | Nunca mostrar más dinero del que hay; aprobado por el dueño |
| 2026-12-02 | Tienda y Catdex sin botón hasta los Hitos 5 y 4; exportar/importar listos en el core pero sin botón hasta Ajustes (Hito 9); selector ES/EN temporal arriba a la derecha | No mostrar interfaz vacía. Aprobado por el dueño |
| 2026-12-02 | Rareza, gato y variante se tiran al **caer** el huevo y se guardan | Recargar la página no cambia lo que trae un huevo |
| 2026-12-02 | Barra llena con canasta llena: el progreso de más se pierde; al abrir un huevo cae el que esperaba | Respuesta inmediata al liberar lugar; sin "deuda" de huevos |
| 2026-12-02 | Bono de Álbum: cuenta las especies descubiertas **antes** del gato que sale | Regla simple y predecible |
| 2026-12-02 | Idioma inicial = el del navegador (es/en); si es otro, inglés. Se guarda con la partida | Jugadores de otros países entienden mejor inglés |
| 2026-12-02 | Nivel de Mamá mostrado desde 1 (internamente desde 0) | "Nivel 0" se ve raro; las fórmulas del GDD no cambian |
| 2026-12-02 | Pistas mínimas "¡Haz click en Mamá!" y "¡Abre el huevo!" adelantadas del tutorial del Hito 9 | Que un jugador nuevo entienda el bucle sin explicación |
| 2026-12-02 | Guardado: el respaldo es el guardado anterior **solo si se puede leer**; un guardado ilegible se conserva en `gamble-cats/save-corrupt` | Un bug nunca debe pisar el último guardado bueno |
| 2026-12-05 | Canasta de **100** huevos (era 6) | Pedido del dueño: sin límite o con uno muy alto. 100 llena el fieltro sin tapar a Mamá y sigue fluido |
| 2026-12-05 | Cada huevo cae en un **lugar al azar** del fieltro (separado de los demás mientras haya espacio); al recargar se reacomodan | Pedido del dueño: antes caían siempre en los mismos 6 lugares y en el mismo orden. La posición es solo visual: no se guarda |
| 2026-12-05 | La tarjeta de revelación **no se cierra sola**: espera el click (con 0,35 s de gracia) | Pedido del dueño: decía "click para cerrar" pero se cerraba a los 2–4 s |
| 2026-12-05 | Las monedas vuelan al contador **al cerrar la tarjeta** ("click para cobrar"); el contador suma cada moneda al llegar | El click de cerrar se vuelve el momento de cobrar. Aprobado por el dueño |
| 2026-12-05 | Ajustes en un **cajón ⚙** arriba a la derecha: idioma, volumen general y Reducir efectos. El selector ES/EN temporal se mudó ahí. Volumen música/SFX por separado, notación y el resto, en el Hito 9 | Aprobado por el dueño. Todavía no hay música: un solo volumen alcanza |
| 2026-12-05 | El tono del "pop" sube con la **racha de clicks** (clicks a menos de 0,6 s: +2,5% por click, hasta +50%) y, desde 5 clicks seguidos, salen estrellas además de corazones. Es solo presentación | §9.1 pide que suba con el combo, que llega en el Hito 5; entonces el combo real reemplaza a la racha |
| 2026-12-05 | La **subida de nivel de Mamá** ya se celebra (salto, confeti, destello, fanfarria) y se dispara al **cobrar** la tarjeta del huevo que la causó | Adelantado del Hito 5 (ver fila del 2026-12-02): sin tienda, es el mejor momento de progreso que hay |
| 2026-12-05 | Texto flotante: dorado y tamaño 2 de base; más claro si suma ≥3× el click base; naranja neón y más grande si suma ≥10× | §9.1 ("tamaño/color según cuánto suma") con umbrales simples; se revisa en el Hito 5 con críticos y combo |
| 2026-12-05 | "Reducir efectos": sin destellos ni temblores, partículas al 30% (redondeo al azar: una ráfaga de 2 a veces da 1 y a veces 0). Arranca encendido si el sistema pide menos movimiento (`prefers-reduced-motion`) | Accesibilidad (fotosensibilidad) desde la primera partida |
| 2026-12-05 | Los 12 sonidos del Hito 3 incluyen **`reveal_new`** (gato nuevo en el Catdex), que no estaba en la lista de ARTE §7.1; `crit` y `combo_up` esperan al Hito 5 y `reveal_*` por rareza al Hito 4 | El ¡NUEVO! es el mejor momento del bucle actual; crítico y combo todavía no existen |
| 2026-12-05 | Guardado **v2**: volumen y Reducir efectos se guardan con la partida (migración 1→2) | Los ajustes no deben perderse al recargar |
| 2026-12-05 | Hito 4: entran **5 gatos de bocetos del dueño** (Basurín, Gatasma, Gato Noel, Gaticornio, Ramis): 29 en total. Gaticornio y Ramis son "pedidos especiales" (fieles al boceto; Ramis pasado a chibi) | Pedido del dueño. Se agregaron con `/nuevo-gato`, que así quedó probado con gatos reales en vez de uno de prueba |
| 2026-12-05 | Los pesos de las rarezas no cambian en el Hito 4; cada gato nuevo reparte la probabilidad de su rareza (p. ej. cada Común pasa de 15% a 12%). El re-balance, con `npm run sim`, en el Hito 5 | Sin tienda ni suerte todavía no hay con qué medir el ritmo |
| 2026-12-05 | La reacción del gato al salir en la tarjeta es un **tween** (saltito), no 4 frames dibujados | Sirve igual para los 29 gatos y para los que vengan |
| 2026-12-05 | Las secuencias de revelación **no se pueden saltar**; la variante **no se ve en el huevo** (sorpresa al abrirlo) | El suspenso es parte del premio; el Legendario debe "dar piel de gallina" |
| 2026-12-05 | Variantes dorado y holo **generadas** por `npm run art` a partir del idle de cada gato (rampa dorada por luminosidad relativa; bandas de arcoíris que avanzan), no dibujadas a mano. Atlas de 2048 px de ancho | Cada gato nuevo trae sus variantes gratis (ver ARTE §11) |
| 2026-12-05 | Paleta ampliada con 3 pastel (`pastel_blue`, `pastel_lilac`, `pastel_mint`) solo para la melena del Gaticornio | Pedido especial fiel al boceto (ARTE §3) |
| 2026-12-06 | Catdex en un **cajón a la izquierda** (botón 📖 debajo de "Mamá Nv."), reutilizando el cajón de Ajustes (`ui/drawer.ts`) con pestañas (`ui/tabs.ts`); la lista se desplaza de a una línea (rueda o flechas) sin cortar filas | Mismo patrón de cajones del §10; nada de máscaras ni píxeles cortados |
| 2026-12-06 | Probabilidades del Catdex **redondeadas al más cercano** con 2 cifras (1/64 → 1,6%; 1/1024 → 0,098%); el dinero sigue redondeando hacia abajo | Mostrar las probabilidades reales, sin achicarlas ni inflarlas |
| 2026-12-15 | Hito 5: **Toque de Midas** (prob. de dorado ×1.15 por nivel) reemplaza a "Canasta Grande"; **Imán de Fichas** pasa al Hito 6 | La canasta de 100 dejó sin sentido a Canasta Grande; el Imán no hace nada sin Ficha Dorada. Decisión del dueño |
| 2026-12-15 | Los clicks automáticos hacen crítico con la **mitad** de probabilidad y no usan ni mueven el combo | Cerraba la decisión abierta de §14. Decisión del dueño |
| 2026-12-15 | Accesorios de Mamá cada 5 niveles: flor de trébol, gorrito de fiesta, fedora, sombrero de copa, tiara, corona (reemplazan al anterior) | Decisión del dueño (puede mandar bocetos para cambiarlos) |
| 2026-12-15 | **Balance del Hito 5** con `npm run sim`: rarezas (§3), suerte 0,03, Mamá (barra ×1.3, XP ×1.3, dinero ×1.3), costos de la Tienda (§5), habilidades más baratas (§5.1) y renacer desde 150 fichas (§7.3) | Con los números iniciales el dinero explotaba (40T a los 30 min), el Mítico daba el 78% del dinero y desde el minuto 10 no hacía falta clickear a Mamá. Aprobado por el dueño |
| 2026-12-15 | El combo se cuenta siempre (también sin Racha Gatuna) pero solo multiplica hasta el combo máximo; el tono del pop lo sigue | El medidor y el sonido responden desde el primer click rápido; la mejora decide cuánto suma |
| 2026-12-15 | Fichas: el bono de set (+25%) se aplica por rareza y se redondea hacia abajo | Que la Mesa de Canje (Hito 7) muestre enteros por rareza |
| 2026-12-15 | `src/core` y `src/data` importan con extensión `.ts` | Node ejecuta el core directo en `npm run sim` (sin dependencias nuevas) |
| 2026-12-15 | El **medidor de combo** aparece recién con el primer nivel de Racha Gatuna (antes el combo no multiplica nada); el tono del pop y las estrellas siguen al combo desde el primer click | Sin la mejora sería una barra que promete algo que no da; el sonido ya premia los clicks rápidos |
| 2026-12-15 | **Botones de habilidades abajo a la izquierda** con reloj de espera **tramado** (24 frames, sin transparencias) y el tiempo en minutos o, en el último minuto, segundos | Se usan con un click sin abrir la Tienda; el tramado respeta la regla de "sin alfa" |
| 2026-12-15 | **Lluvia de Huevos** escalona la caída de sus 10 huevos (0,11 s) y **Todo al Rojo** deja una ficha junto a la barra hasta que cae el huevo | Que se vean como un evento y que el jugador recuerde que tiene un Épico asegurado |
| 2026-12-15 | Los **paneles de los cajones** se dibujan por encima de los botones de los cajones | El panel de Ajustes tapa el botón de la Tienda: su ✕ abría la Tienda en vez de cerrar |
| 2026-12-15 | **Revelación rápida** (§2.3): tarjeta solo para gato nuevo, primera dorada/holo o Legendario+; los repetidos hasta Épico van a una **columna de últimos gatos** y sus monedas salen del huevo. Reemplaza la "revelación rápida" que estaba pensada para Ajustes (Hito 9) | Pedido del dueño: con muchos huevos, ver la tarjeta de un repetido una y otra vez aburría. Lo importante (lo nuevo y lo raro) sigue teniendo su momento |
| 2026-12-15 | **Patita Barredora** (`sweeping_paw`, §5) en la Tienda normal: abre huevos pasando el mouse, hasta Especial; Épico+ siempre con click | Pedido del dueño (abrir huevos era tedioso con la pantalla llena). Normal y no VIP: la VIP ya tiene el Abrelatas y el tedio aparece en la primera partida |
| 2026-12-15 | **Rebalance por la revelación rápida** (aprobado por el dueño): barra ×1.4 por nivel de Mamá (era 1.3), dinero de Mamá ×1.2 (era 1.3), Hora Feliz $1,5K (era $5K), Patita Barredora desde $1K. Los 6 objetivos del §11 vuelven a cumplirse | Sin la espera de la tarjeta el juego iba más del doble de rápido (Renacer a los 9,6 min, Mítico a los 21). Ahora el freno es clickear a Mamá, no esperar tarjetas. Las rarezas no se tocaron |
| 2026-12-18 | **Rebalance por los eventos** (opción B, aprobada por el dueño): barra ×1.6 por nivel de Mamá (era 1.4) y Hora Feliz $5K (era $1,5K). Los números de los eventos (§6) no se tocaron. Los 6 objetivos del §11 vuelven a cumplirse | Con la Ficha, el Crupier y los logros el juego iba casi el doble de rápido (Renacer a los 12 min, Mítico a los 31). Se probaron ×1.5 (Renacer 17,5 min) y ×1.55 (Mítico a los 49 min): solo ×1.6 cumple todo. Desde la media hora caen menos huevos por minuto (47 → 31); el Renacer del Hito 7 lo va a cortar antes |
| 2026-12-18 | **Rueda rediseñada** (pedido del dueño): la rueda al doble (240 px) sobre un pedestal y con rayos de luz detrás, título en una cinta, el Crupier presentando a la izquierda, las probabilidades en un **desplegable** cerrado y una tarjeta del premio al ganar | Que la rueda sea la protagonista: la tabla al lado le quitaba lugar. Las probabilidades siguen a un click y la rueda misma las muestra (cada casilla ocupa su probabilidad) |
| 2026-12-16 | Hito 6: la **Rueda no gira**: una luz recorre los 50 focos del borde (uno cada 2%) y frena en la casilla que eligió el core | Rotar pixel art rompe los píxeles (regla del proyecto). Las luces de casino además se leen mejor |
| 2026-12-16 | Hito 6 (aprobado por el dueño): 8 casillas de la Rueda (tabla en §6), Botín = 5 min de ganancias ×3 (mín. $50), buffs que se multiplican y reinician, +2% por logro sumado, logros sin hito todavía como "Próximamente" | Propuesta del plan del Hito 6 |
| 2026-12-16 | El **Crupier** no tiene fotogramas de caminar: es el gato Crupier del Catdex que cruza a saltitos | Basta para que se lea como visita; caminar se puede dibujar más adelante |
| 2026-12-16 | Los eventos usan **su propia semilla** (`eventRng`) | Así los huevos que salen no cambian por cuándo apareció una Ficha (tests con semilla estables) |
| 2026-12-16 | Ficha Dorada al **doble de tamaño** (32×32) | A 16 px se perdía entre las luces del casino |
| 2026-12-18 | Hito 7 (aprobado por el dueño): las 5 mesas, Bolsillos Profundos y Crupier Amigo pasan a la Tienda VIP del **Hito 8** | Sin minijuegos no hacen nada; entran con sus mesas |
| 2026-12-18 | **Mamá Veterana** = la barra pide 10% menos clicks por nivel (antes: empezar con Mamá +2 niveles) | Cada nivel de Mamá sube la barra ×1,6: la versión vieja empeoraba la partida |
| 2026-12-18 | **Abrelatas** abre solo hasta Épico; Legendario o más esperan el click | La revelación grande es la recompensa |
| 2026-12-18 | Precios VIP ×10–20 (tabla §7.4); Herencia Felina base 60 | Escala de 150+ fichas por renacer; segundo renacer a los 16,7 min |
| 2026-12-18 | **Capital Inicial** comprado a mitad de partida da la diferencia en el acto | Que comprarlo no se sienta perdido hasta el próximo renacer |
| 2026-12-18 | Botón **Renacer a la derecha**, debajo de la Tienda, con el avance `52/150`; aparece con la primera ficha del canje | A la izquierda está la columna de últimos gatos; así se ve el progreso sin abrir nada |
| 2026-12-18 | Los huevos sin abrir **no** cuentan para el canje (la confirmación avisa) | El canje es del inventario; abrirlos es parte del juego |
| 2026-12-18 | Al renacer se conservan los giros gratis de la Rueda sin usar | Se ganaron con un evento; perderlos se sentiría injusto |
| 2026-12-18 | La Tienda VIP pasa a ser el **Salón VIP**: un árbol de 17 nodos en 4 ramas por palo (♦ dinero, ♠ clicks, ♥ huevos, ♣ suerte) alrededor de una ruleta detrás de Mamá | Pedido del dueño con boceto: la tienda de renacer no debía parecerse a la Tienda normal |
| 2026-12-18 | ~20 nodos en vez de los ~48 del boceto; las mesas del Hito 8 son la punta de cada rama | En 640×360 más nodos no se leen; las mesas dan una meta visible a cada rama |
| 2026-12-18 | La ruleta gira con **8 fotogramas dibujados**, no rotando el sprite | Rotar rompe los píxeles (regla de pixel art) |
| 2026-12-18 | El Canje es un panel encima del Salón; el botón ♻ ya no abre un cajón | El Salón ocupa toda la pantalla; el avance `52/150` sigue junto al botón |
| 2026-12-18 | Mientras el Salón está abierto el juego sigue (como con la Tienda); Mamá ahí es decorativa | El juego es de clicks activos y no se pausa; comprar hace saltar a Mamá |
| 2026-12-18 | Neón del Salón con los colores que ya había (cian `rare_special`, rosa `rare_mythic`) | No hicieron falta colores nuevos en la paleta |
| 2026-12-18 | **Fuerza Felina** base 50 fichas (no 30) | A 30 el simulado la compraba primero y el segundo renacer bajaba de 15 min |
| 2026-12-15 | Las descripciones de los gatos ocupan **como mucho 2 líneas** en la tarjeta (un test lo comprueba); se acortaron las de Basurín y Ramis | La tercera línea pisaba el "+$X" |
| 2026-12-18 | Hito 8 (aprobado por el dueño): la **espera de cada mesa es proporcional a la apuesta** (30 s por minuto de ingresos, mín. 10 s) | Con una espera fija el casino rendía entre +70% y +210% del ingreso apostando siempre el máximo |
| 2026-12-18 | **Crupier Amigo** = propina (+2% por nivel sobre lo que paga la mesa), no cambia las probabilidades | La tabla de pagos que se muestra es siempre la verdadera |
| 2026-12-18 | Las mesas son **puestos en el escenario** que reemplazan una tragamonedas del fondo; sin botón 🎲 | El casino crece a la vista y no se suma otro botón al borde |
| 2026-12-18 | Las mesas pasan a la **Sala VIP**: una puerta en el escenario que se abre con la primera mesa y una pantalla con las 5 mesas en grande (reemplaza a los puestos del fondo). PR aparte, el 2 de 6 del Hito 8 | Pedido del dueño con boceto: detrás de Mamá las mesas casi no se notaban y el casino se sentía poco vivo |
| 2026-12-18 | La puerta está cerrada hasta la primera mesa; adentro, las que faltan se ven tapadas con su precio | Junta las dos ideas del dueño: el momento de abrir la sala y ver qué queda por conseguir |
| 2026-12-18 | El Salón VIP pasa a llamarse **Árbol Cósmico** | "Salón VIP" y "Sala VIP" se confundían |
| 2026-12-18 | Dentro de la Sala VIP la Ficha Dorada y el Crupier quedan en pausa | Aparecen en el escenario, que está tapado: se perderían sin verlos |
| 2026-12-18 | Con una mesa comprada, el **Crupier** regala una jugada en ella (10 min de ingresos); sin mesas, un giro de la Rueda | Lo que pedía el §6 desde el principio |
| 2026-12-18 | Se guardan los **ingresos por minuto** (guardado v6): al recargar, el tope de las apuestas y el Botín parten de ahí | Antes, recién recargada la página, el Botín caía a su mínimo |
| 2026-12-18 | El RTP se prueba con **10M** de sorteos, no 1M | Con 1M, el azar del premio ×50 ya pasa el ±0,5% |
| 2026-12-19 | Tragamonedas: tabla de pagos de §8, 100 fichas, jackpot = tres 7 o tres Mamás, Maneki saluda arriba de la máquina | Aprobado por el dueño en el plan del PR. Solo con tres Mamás el jackpot sería una de cada 1.000 tiradas |
| 2026-12-19 | Los rodillos son tiras reales y las probabilidades se cuentan; el click que apura avisa que no cambia el resultado | Diseño responsable: ni "casi aciertos" fabricados ni ilusión de control |
| 2026-12-19 | Guardado **v7**: la tirada sin cobrar y la cuenta de jackpots | Recargar a mitad del giro no la pierde ni la cambia |
| 2026-12-19 | Dados: 120 fichas, Dadito es la casa, escalera ×2 a ×64 y el quinto doble se cobra solo | Aprobado por el dueño en el plan del PR |
| 2026-12-19 | En los dobles se repiten **todos** los empates; el 7 a 7 de la casa vale solo en la primera tirada | Cada doble es 50/50 exacto: arriesgar no es peor ni mejor que cobrar, y la ventana lo dice |
| 2026-12-19 | El último dado se hace rogar solo cuando decide la tirada | Diseño responsable: nada de suspenso falso sobre algo ya resuelto |
| 2026-12-19 | Guardado **v8**: la partida de Dados sin terminar y la cuenta de 5 dobles | Recargar a mitad no la pierde ni da otra oportunidad |
| 2026-12-21 | Ruleta: **una apuesta por tirada** elegida en el tapete (empieza en Rojo y se recuerda); 150 fichas al tener 2 mesas; la Gata Ruleta tira la bola | Aprobado por el dueño en el plan del PR. Varias apuestas a la vez llenaban la ventana y no cambian lo que devuelve (cambió el 2026-12-22: ver abajo) |
| 2026-12-21 | Ruleta: la cámara se acerca **×2** (entero) en los rebotes; la rueda son **74 fotogramas** pre-dibujados (medio bolsillo cada uno) | Zoom entero = píxeles limpios; rotar el sprite los rompe |
| 2026-12-21 | Los rebotes de la bola se sortean sin mirar la apuesta y el número se decide al apostar | Diseño responsable: nada de "casi aciertos" fabricados |
| 2026-12-21 | Guardado **v9**: la tirada de Ruleta sin cobrar y la cuenta de plenos | Recargar a mitad del giro no la pierde ni la cambia |
| 2026-12-18 | Ruleta (PR 4) = el cero verde de la ruleta gigante del Salón, al tener 2 mesas; Dados: el empate en 7 es de la casa; Blackjack 98,9% | Aprobado por el dueño en el plan del Hito 8 |
| 2026-12-21 | **Barra de desarrollo** (tecla º): HTML encima del juego, solo con `npm run dev`, textos en español sin `t()` | Pedido del dueño para probar sin la consola. No es parte del juego: el build la borra y sus textos no viajan en los idiomas |
| 2026-12-22 | Ruleta con **varias fichas por tirada** (reemplaza "una apuesta por tirada"): 4 valores redondos según lo que puedes apostar, columnas 2 a 1, la mesa casi a pantalla completa y las probabilidades en un desplegable | Pedido del dueño: con una sola apuesta nadie juega a un número. Repartir no cambia el 97,3% |
| 2026-12-22 | Ruleta: la jugada gratis es una **ficha dorada** que se pone en el tapete; sola no espera a la mesa, y las fichas pagadas sí | Mismo valor que antes y la espera sigue saliendo de lo que pagas |
| 2026-12-22 | Ruleta **con vida**: la Gata Ruleta de crupier (dibujo propio de 56×48 con las piezas del Catdex) que reacciona a la mesa, la caja de fichas de la casa, tus fichas, el foco y la base de la rueda | Pedido del dueño con boceto: la mesa se veía simple y la gata solo giraba. Es solo presentación: ni las reglas ni el guardado cambian |
| 2026-12-22 | Guardado **v10**: la tirada de Ruleta sin cobrar guarda las pilas (`wagers`) y la ficha de la casa (`gift`) | La de v9 pasa a ser una pila sola (o la ficha de la casa, si era gratis) |
| 2026-12-22 | **Blackjack**: una mano, Pedir / Plantarse / Doblar (solo con 2 cartas), la casa se planta en 17 blando, espía con As o 10, Blackjack paga 3 a 2, sin dividir ni seguro; **baraja infinita** | Aprobado por el dueño en el plan: da 98,91% exacto (con 17 blando que pide, 98,70%; sin espiar, 98,83%) |
| 2026-12-22 | Blackjack: doblar cobra otra vez con tu dinero aunque pase el tope y alarga la espera; gratis, la casa pone la otra ficha dorada | El tope es de lo que apuestas al empezar; doblar es parte de la misma mano |
| 2026-12-22 | Blackjack: se ven siempre las probabilidades de pasarte y de que se pase la casa (la ★ que marcaba la jugada que más devuelve se sacó a pedido del dueño: no hacía falta) | Diseño responsable: los números reales, a la vista |
| 2026-12-22 | Mesa del Blackjack en el Árbol a **120 fichas** (camino ♠ de 260) | Como los Dados: la mesa del segundo renacer si ya compraste la rama |
| 2026-12-22 | Guardado **v11**: la mano de Blackjack sin cobrar y la cuenta de naturales | Recargar a mitad de la mano no la pierde ni la cambia; una mano imposible se descarta |
| 2026-12-22 | Blackjack **en primera persona** (reemplaza la mesa vista desde arriba): el Crupier grande (200×164) sentado enfrente, el salón detrás y la mesa abajo | Pedido del dueño con boceto: el Crupier se veía chico, como sentado arriba de la mesa. Es solo presentación |
| 2026-12-22 | **Rediseño de arte "art déco felino con neón"** antes del Hito 9 (`v0.8.5`, en fases, un PR cada una) | Pedido del dueño: un pixel art más prolijo, completo y propio. Va antes del pulido para no pulir dos veces lo mismo. Es solo presentación: ni reglas ni números cambian |
| 2026-12-22 | Los huevos tienen **orejitas de gato** | Los hace propios del juego y se leen mejor sobre el fieltro; la rareza sigue en el cascarón |
| 2026-12-23 | El **velo** detrás de las ventanas es liso (tinta al 60 %) en vez de cuadriculado | Elegido por el dueño con una comparación: el tramado ensuciaba el fondo y cambiaba de color al escalar. Única transparencia parcial del juego |
| 2026-12-23 | **Mesa de Dados más grande** (512×236 en vez de 244×178, dados de 52 px en vez de 24) con la apuesta en una barra angosta y las probabilidades en un desplegable y en la escalera | Pedido del dueño: se veían más los menús que el juego. Mismas reglas y números |
| 2026-12-23 | **La Gata Ruleta, echada en la mesa** y mucho más grande (190×158 en vez de 56×48), con la pata en la rueda y las fichas de la casa entre las patas. Se van la caja, tus fichas sueltas, el platito y la pista dorada | Pedido del dueño con boceto aprobado: la gata se veía rara y poco integrada, y las fichas de abajo a la izquierda, feas. Ni la rueda, ni el tapete, ni las reglas cambian |
| 2026-12-23 | Blackjack: el salón es un rincón de la **Sala VIP** (neones, columnas y un arco con rayos detrás del Crupier, sin la araña) y **tus fichas y las del círculo son las grandes** de la Ruleta (hasta 6 por pila, antes 8) | Rediseño de arte, fase 4. Las fichas chiquitas eran las que al dueño no le gustaron en la Ruleta. Ni las reglas ni los pagos cambian |
| 2026-12-23 | **Tus cartas del Blackjack, más grandes** (28×40; las de la casa siguen en 22×30) y con dibujos más detallados | Pedido del dueño: por la perspectiva se veían más chicas que las del Crupier, aunque medían igual |
| 2026-12-23 | Con un Blackjack natural **tuyo** el Crupier se enoja (antes aplaudía) y con uno **de la casa** festeja | Pedido del dueño: que cada Blackjack tenga su reacción. Los pagos no cambian |
| 2026-12-23 | El **Árbol Cósmico** es un cielo nocturno déco: rayos detrás de la ruleta, una constelación de gato por rama, luna y planeta con orejas; las ramas abiertas son **neón del color de su palo** y las cerradas, líneas de constelación | Última fase del rediseño: el tapete borgoña no decía "cósmico" y las ramas y los nodos se perdían. Precios, lugares y reglas no cambian |
| 2026-12-24 | **Subir de nivel nunca empobrece**: dinero ×1,6 por nivel (era ×1,2), igual que la barra, y Mamá regala 2 huevos. Patitas, Zarpazo y Nido encarecen más rápido (crec. 2, 2,6 y 10) | Pedido del dueño: el inicio era lento y cada nivel se sentía como un castigo. Lo era: 25% menos de dinero por click. Las mejoras de click suben de precio para que Mamá siga importando |
| 2026-12-24 | **Propina** por cada click a Mamá: 8% de un gato promedio, ×5 si es crítico | Pedido del dueño: que el juego premie clickear, no solo abrir |
| 2026-12-24 | **Eventos más chicos**: Botín de 3 min (era 15) y sin contar lo multiplicado por buffs, Frenesí ×5 por 20 s (era ×7 por 30 s), Hora Feliz ×5, Click Furioso ×20 (era ×77) | Pedido del dueño: convenía más esperar un evento que jugar. Daban el 73% del dinero de la primera partida |
| 2026-12-24 | El **multiplicador se pega al huevo cuando cae** y la espera de la Ficha y del Crupier **solo corre mientras juegas** | Con el multiplicador al abrir convenía guardar 100 huevos y esperar un Frenesí |
| 2026-12-24 | Guardado **v12**: cada huevo guarda su multiplicador | Los huevos de guardados viejos valen lo normal |
| 2026-12-26 | **Se quita la propina** (no llegó a `main`): todo el dinero de jugar sale de abrir huevos | Pedido del dueño: "que el dinero lo den los huevos, no clickear a la gata". Al inicio, los 10 clicks de una barra pagaban $1,67 y el huevo común, $1 |
| 2026-12-26 | **Gato nuevo ×3** y **huevo gordo ×5** cada 10 de la barra | Compensan la propina dentro del huevo y le dan una meta cercana a clickear, sin castigar parar para abrir (como haría una racha). Solo quitarla llevaba el primer renacer a 16 min |
| 2026-12-26 | Guardado **v13**: qué huevos son gordos y cuántos van para el próximo | Los huevos de guardados viejos son normales y la cuenta empieza en 0 |
| 2026-12-26 | **Pausa del tiempo**: con una revelación, su tarjeta o la Rueda en pantalla se congela todo el reloj del juego | Pedido del dueño: mirar un gato nuevo gastaba el Frenesí. Se congela todo y no solo el buff para que dejar la tarjeta abierta no dé ventaja |
| 2026-12-26 | **El primer renacer abre la Sala VIP** con el Rasca y Gana de regalo y una jugada gratis; el camino a cada mesa cuesta 150 fichas | Pedido del dueño: la sala se abría demasiado tarde. Así cada renacer trae una mesa nueva si vas directo |
| 2026-12-26 | Con mesas, el **Crupier** reparte mitad giros de la Rueda y mitad jugadas gratis, y la jugada gratis baja de 10 a 3 min de ingresos | Aprobado por el dueño. Con el regalo todos tienen mesa desde el primer renacer: sin esto, la Rueda casi desaparecía y el casino pagaba demasiado |
| 2026-12-26 | Botón de **Renacer** visible desde el inicio, con candado y avance, y un cartel cuando se puede | Pedido del dueño: ni él ni un amigo sabían que existía. Van las dos ideas suyas, el candado y el aviso |
| 2026-12-26 | Guardado **v14**: quien ya renació recibe el Rasca y Gana y su jugada gratis; si lo había comprado, vuelven sus 60 fichas | Que nadie pierda por haber jugado antes |
| 2026-12-26 | El juego tiene **historia y final** (§12b): atrapado en el casino hasta pagar una deuda. El Hito 9 pasa a ser "Historia y pulido", en 6 PRs | Pedido del dueño: un propósito más allá de subir todo al máximo |
| 2026-12-26 | La deuda son **5 pagarés** que no se pierden al renacer y nunca crecen; se gana por pagar, no por apostar | Aprobado por el dueño. El ingreso crece tanto que una sola cifra se pagaría de golpe al final |
| 2026-12-26 | El **Crupier** guía el tutorial en grande, con el fondo oscurecido, y las pistas de texto se reemplazan | Pedido del dueño, con boceto |
| 2026-12-26 | **Sin logros nuevos** en el Hito 9 | Los 21 del diseño ya están; los próximos llegan con más gatos y minijuegos |
| 2026-12-26 | **Copia de la partida** como texto, en un campo HTML sobre el juego; antes de cargarla se ven las dos partidas lado a lado | En el canvas no se puede seleccionar ni pegar. Ver qué se pierde evita cargar la copia equivocada |
| 2026-12-26 | Una copia trae sus ajustes, pero **no apaga "Reducir efectos"**; borrar la partida conserva los ajustes | Los ajustes son de quien juega. Una copia ajena no puede traer destellos a alguien fotosensible |
| 2026-12-26 | La segunda confirmación de **Borrar partida** va con los botones al revés | Un doble click cae en "No" |
| 2026-12-26 | Guardado **v15**: tiempo jugado. En las partidas de antes empieza en 0 | Nunca se había medido, y estimarlo sería inventarlo |
| 2026-12-26 | Tutorial en **7 lecciones** que se guardan una por una (guardado **v16**). SALTAR cierra solo la que se está explicando | Aprobado por el dueño. Quien se salta el saludo igual necesita que le expliquen Renacer una hora después |
| 2026-12-26 | Una partida ya empezada da por vistas las lecciones de lo que ya hizo, y recibe las demás | Que nadie que lleva horas tenga que oír cómo se clickea a Mamá |
| 2026-12-26 | Mientras el Crupier habla, solo se puede tocar lo iluminado | Así el paso siempre termina con la acción de verdad, sin quedarse a medias en otro menú |
| 2026-12-26 | El villano es el **Barón Zarpas**, y cada pagaré da **fichas**: 20, 50, 120 y 250; el quinto trae el final | Aprobado por el dueño. Las fichas sirven en cualquier momento de la partida y no inflan el dinero |
| 2026-12-26 | Pagarés de $10 M, $200 M, $10 B, $5 T y $30 T | Salen del simulador, para que el último caiga a las 2–3 horas |
| 2026-12-26 | La **salida** ocupa el lugar de dos tragamonedas de adorno y del pez de neón, enfrente de la Sala VIP | Una puerta para entrar más hondo y otra para irse. Está siempre a la vista: es la meta |
| 2026-12-26 | Al renacer, abonar lo que sobra viene **marcado** | Ese dinero se borra igual: lo raro sería no querer abonarlo |
| 2026-12-26 | Guardado **v17**: pagarés terminados y lo abonado al que sigue | Las partidas de antes empiezan debiendo todo |
| 2026-12-26 | El Barón, **redibujado** con los ojos, los bigotes, el pelo y el filo de neón de los demás gatos | El dueño notó que parecía de otro estilo de arte. Se quedan el cuello alto, el bigote enroscado, el traje morado y las garras de oro |
| 2026-12-27 | La intro va en **dibujos animados**, no en pixel art: imágenes fijas hechas con Gemini, separadas en capas y animadas en el juego | Pedido del dueño. El video entero le gustaba pero no se podía corregir ni repetir el estilo; con imágenes, cada escena pesa 0,3 MB contra 5,6 MB |
| 2026-12-27 | La intro avanza **por momentos, con un click entre cada uno** | El dueño sintió que la del Blackjack iba muy rápido: da tiempo de mirar y de leer |
| 2026-12-27 | Guardado **v18**: si ya se vio la intro. Las partidas empezadas la dan por vista | Interrumpir con el principio de la historia a quien lleva horas no tiene sentido |
| 2026-12-27 | En la página de la palanca, **cada click frena un rodillo** | El ritmo por clicks deja de ser solo "seguir leyendo": sientes que los tres sietes los sacas tú, que es lo que te engancha antes de perderlo todo |
| 2026-12-27 | La última página **se convierte en el juego** en vez de cortar: el dibujo del casino calza sobre el escenario | Une los dos estilos de arte, y Mamá es lo último que miras en la historia y lo primero que clickeas |
| 2026-12-28 | El final **no salta solo** al pagar: la puerta dice "¡Última mano!" y el jugador va cuando quiere | Pagar el último pagaré ya tiene su festejo, y el final merece que lo mires sin nada a medias |
| 2026-12-28 | El Barón es el **gato secreto** del Catdex, sin contar para la colección ni para los porcentajes | Es un premio por la historia, no por suerte: las probabilidades que se muestran siguen siendo las reales |
| 2026-12-28 | La última página muestra **tres números** de la partida: tiempo, clicks a Mamá y huevos abiertos | Son los que cuentan la historia. El resto está en Estadísticas |
| 2026-12-28 | Guardado **v19**: si ya se vio el final | De eso dependen la puerta abierta, el gato secreto y el botón de Ajustes |
| 2026-12-28 | Música propia, **de salón** (jazz con instrumentos) y no de consola de 8 bits | La eligió el dueño escuchando las dos |
| 2026-12-28 | El Frenesí tiene **otra música, al doble de velocidad**, y no la misma con más instrumentos | "Algo mucho más frenético y rápido, que se sienta más emoción" (el dueño). Entra con un redoble y sale sin cortes |
| 2026-12-28 | El Barón trae **su propia música** cada vez que habla, y desde «¡BASTA!» hay **silencio** hasta que entra la mañana | Se siente quién manda en la sala, y cuándo deja de mandar |
| 2026-12-28 | Ajustes: volumen de todo y, aparte, el de la **música** | Es lo primero que la gente quiere bajar sin quedarse sin efectos |
| 2026-12-28 | La carga muestra **el escenario a oscuras**, con la barra de Mamá | Enseña el juego antes de empezar: llenar la barra despierta a Mamá |
| 2026-12-28 | "Clic Furioso" pasa a **"Click Furioso"** | El resto del juego dice "click" |
| 2026-12-28 | El menú principal es **la calle de la intro**, no una pantalla aparte | Elegido por el dueño. Usa dibujos que ya existen, y entrar al juego es lo mismo que cuenta la historia |
| 2026-12-28 | Después del final, el menú es **de mañana** y suena la canción del amanecer | Un recuerdo más de haber terminado, y se ve apenas abres el juego |
| 2026-12-28 | Volver al menú **cierra** el casino en vez de dejarlo dormido | Al entrar se arma otra vez con la partida guardada, como al recargar: nada queda corriendo ni a medias |
| 2026-12-29 | Los efectos de sonido viajan **juntos y comprimidos**, y el menú no los espera | Eran 69 archivos y 3,2 MB: más de la mitad de lo que se bajaba antes del menú. Con una conexión lenta, los primeros clicks pueden no sonar |
| 2026-12-29 | El guardado en la nube queda para la **1.1**, opcional y con un código en vez de cuentas | Decidido con el dueño: la 1.0 sale con el guardado del navegador, que ya tiene respaldo y copia para llevar |
| 2026-12-29 | La página de itch.io va **en inglés primero** y español después, y dice que se hizo con ayuda de la IA | Casi todo itch.io está en inglés. itch.io pregunta por la IA, y es mejor contarlo con las palabras del dueño |
| 2026-12-29 | En itch.io el juego va **dentro de la página, a 1280×720**, con botón de pantalla completa | Es el doble justo de 640×360: los píxeles quedan nítidos. Es de los tamaños más usados ahí |
| 2026-12-29 | Si el navegador no puede guardar (lleno o bloqueado), el juego **sigue y avisa**, y propone Guardar copia | En itch.io todos los juegos web comparten el mismo espacio. Antes, con el espacio lleno, parecía que la partida se había perdido |
