# Juegos implementados

Juegos con `playable = true` en la tabla `games` de Supabase (consulta del 2026-12-29), ordenados por `sort_order`. Los cuatro tienen motor real en `games/<id>/`, entrada en `ENGINES` (`games/registry.ts`) y guardado de puntuaciones en `scores`, que alimenta el leaderboard.

> `best` y `plays` son valores fijos del catálogo (heredados del template). Las columnas **Partidas**, **Jugadores** y **Récord real** salen de la tabla `scores`.

## Resumen

| # | id              | Título        | Categoría | Color   | Portada         | Partidas | Jugadores | Récord real |
| - | --------------- | ------------- | --------- | ------- | --------------- | -------- | --------- | ----------- |
| 1 | `bloque-buster` | BLOQUE BUSTER | ARCADE    | cyan    | `cover-bricks`  | 1        | 1         | 550         |
| 2 | `bloques`       | BLOQUES       | PUZZLE    | magenta | `cover-bloques` | 2        | 2         | 1.680       |
| 3 | `serpentina`    | SERPENTINA    | ARCADE    | green   | `cover-snake`   | 1        | 1         | 0           |
| 6 | `asteroides`    | ASTEROIDES    | SHOOTER   | yellow  | `cover-rocas`   | 5        | 3         | 5.000       |

---

## BLOQUE BUSTER (`bloque-buster`)

- **Categoría:** ARCADE · **Spec:** 08 · **Origen:** port de `references/started-games/04-arkanoid`
- **Descripción corta:** Rebota la pelota y destruye muros de neón.
- **Descripción:** Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cinco patrones se repiten cada vez más rápido y cada bloque vale 10 puntos. Tienes tres vidas: no dejes caer el núcleo.
- **Controles:** `RATÓN / ← →` mover · `ESPACIO / CLIC` sacar · `P / ESC` pausa
- **Marcador HUD:** vidas
- **Estilos:** NEÓN (por defecto), RETRO
- **Motor:** `games/bloque-buster/` (`engine.ts`, `levels.ts`, `skins.ts`). Usa ratón y teclado, sonido y spritesheet; ciclo de niveles sin fin.
- **Catálogo:** best 28.450 · plays 12.4K

## BLOQUES (`bloques`)

- **Categoría:** PUZZLE · **Spec:** 07 · **Origen:** port de `references/started-games/03-tetris` (sustituye a CAÍDA)
- **Descripción corta:** Encaja siete piezas y limpia líneas antes de que se llene el pozo.
- **Descripción:** Siete piezas clásicas caen en un pozo de 10×20. Muévelas, rótalas y suéltalas de golpe para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Si una pieza nueva no cabe, se acabó.
- **Controles:** `← →` mover · `↑ / X` rotar · `↓` bajar · `ESPACIO` soltar · `P / ESC` pausa
- **Marcador HUD:** líneas
- **Estilos:** RETRO (por defecto), NEÓN, PASTEL, PIXEL ART
- **Motor:** `games/bloques/` (`engine.ts`, `pieces.ts`, `skins.ts`)
- **Catálogo:** best 184.220 · plays 31.8K

## SERPENTINA (`serpentina`)

- **Categoría:** ARCADE · **Spec:** 09 · **Origen:** idea original
- **Descripción corta:** Crece sin morder tu propia cola.
- **Descripción:** Una serpiente de luz recorre una grilla de 40×30 devorando fruta pixelada. Cada bocado la alarga y vale 10 puntos por nivel; cada cinco, sube el nivel y acelera. Choca con un muro o con tu cola y se acabó.
- **Controles:** `← → ↑ ↓ / WASD` mover · `P / ESC` pausa
- **Marcador HUD:** longitud
- **Estilos:** — (uno solo)
- **Motor:** `games/serpentina/` (`engine.ts`, `fruits.ts` con frutas pixel art propias)
- **Catálogo:** best 7.820 · plays 9.1K

## ASTEROIDES (`asteroides`)

- **Categoría:** SHOOTER · **Spec:** 05 · **Origen:** port de `references/started-games/02-asteroids` (sustituye a ROCAS)
- **Descripción corta:** Rota, dispara y parte asteroides en gravedad cero.
- **Descripción:** Tu nave triangular flota en el vacío absoluto. Rota, propulsa y dispara para partir las rocas en fragmentos cada vez más pequeños. Tienes tres vidas y, si atrapas el cristal 3x, cinco segundos de disparo triple.
- **Controles:** `← →` rotar · `↑` propulsar · `ESPACIO` disparar · `P / ESC` pausa
- **Marcador HUD:** vidas
- **Estilos:** — (uno solo)
- **Motor:** `games/asteroides/` (`engine.ts`, `entities.ts`)
- **Catálogo:** best 41.200 · plays 15.6K
