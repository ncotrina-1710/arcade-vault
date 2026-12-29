# SPEC 07 — Juego real BLOQUES

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-28
> **Objetivo:** Portar a TypeScript el juego de piezas de `references/started-games/03-tetris/` como BLOQUES, que sustituye a CAÍDA en el catálogo, se juega en `/juegos/bloques/jugar` y guarda puntuaciones en el leaderboard.

## Por qué esta spec

Es el segundo juego real y el primero sin vidas. El registro de motores y el HUD de `GamePlayer` se hicieron a medida de ASTEROIDES: la leyenda de controles está fija en el componente y el HUD siempre muestra VIDAS. Esta spec los generaliza antes de añadir BLOQUES, sin cambiar cómo se ve ni cómo se juega ASTEROIDES.

## Alcance

**Incluye:**

- Registro de motores con metadatos por juego: motor, leyenda de controles y marcador lateral del HUD (`lives` o `lines`).
- `GameStats` con `lives` y `lines` opcionales. El HUD muestra VIDAS (`♥`) o LÍNEAS según el registro.
- La leyenda del overlay `▸ PULSA ESPACIO PARA EMPEZAR` sale del registro. ASTEROIDES conserva la suya.
- La entrada CAÍDA de `lib/data.ts` y de la tabla `games` pasa a ser BLOQUES: id `bloques`, título, textos, portada y `playable = true`. Se mantienen categoría, color, `best`, `plays` y `sort_order`.
- Migración que actualiza la fila `caida` de `games`, aplicada con `apply_migration`.
- Motor portado a TypeScript en `games/bloques/`, sin variables globales ni `document.getElementById`.
- Las reglas del original sin cambios, salvo la 8.ª pieza «tuerca», que se desactiva: tablero 10×20, rotación con wall kicks, pieza fantasma, bajada rápida, caída instantánea, puntuación, niveles y velocidad.
- Un solo canvas de 800×600: pozo de 300×600 centrado y panel SIGUIENTE a la derecha con la próxima pieza.
- Colores del original, sin glow, en el estilo por defecto (Retro).
- Cuatro estilos visuales de piezas y pozo: Retro (por defecto), Neón, Pastel y Pixel Art. Se cambian con un botón ESTILO en el HUD, en cualquier momento, y el último elegido se recuerda en `localStorage`.
- `Space` empieza la partida. Durante la partida, `Space` es caída instantánea y se ignoran sus repeticiones.
- Pausa, auto-pausa, FIN, JUGAR DE NUEVO y modal de guardado con el comportamiento actual de la plataforma.
- Portada nueva `cover-bloques` en `app/globals.css`. Se borra `cover-tetro`.

**Fuera de alcance (para futuras specs):**

- Redirección de `/juegos/caida` a `/juegos/bloques`.
- Tamaño de canvas configurable por juego y letterbox.
- Tema claro/oscuro del original y su clave de `localStorage` (los estilos de pieza lo sustituyen).
- Estilos visuales para ASTEROIDES u otros juegos, y guardar el estilo por usuario en Supabase.
- Que la portada `cover-bloques` cambie según el estilo elegido.
- Hold, bolsa de 7 piezas, T-spin, combos o cualquier regla que no esté en el original.
- Animación al limpiar líneas.
- Sonido.
- Controles táctiles y DAS/ARR propio (se usa la repetición del teclado del sistema).
- Escalado por `devicePixelRatio`.
- Framework de tests.

## Modelo de datos

### Base de datos

Migración `replace_caida_with_bloques` (en `supabase/migrations/<version>_replace_caida_with_bloques.sql`):

```sql
-- CAÍDA pasa a ser BLOQUES, juego real. La fila conserva cat, color, best, plays y sort_order.
-- Requisito: no hay filas en scores con game_id = 'caida' (la FK no actualiza en cascada).
update public.games set
  id       = 'bloques',
  title    = 'BLOQUES',
  short    = 'Encaja siete piezas y limpia líneas antes de que se llene el pozo.',
  long     = 'Siete piezas clásicas caen en un pozo de 10×20. Muévelas, rótalas y suéltalas de golpe para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Si una pieza nueva no cabe, se acabó.',
  cover    = 'cover-bloques',
  playable = true
where id = 'caida';
```

No cambia el esquema: no se regeneran `lib/supabase/database.types.ts` ni las políticas RLS.

### Catálogo

Entrada de `GAMES` en `lib/data.ts` (sustituye a CAÍDA, en la misma posición):

```ts
{
  id: "bloques",
  title: "BLOQUES",
  short: "Encaja siete piezas y limpia líneas antes de que se llene el pozo.",
  long: "Siete piezas clásicas caen en un pozo de 10×20. Muévelas, rótalas y suéltalas de golpe para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Si una pieza nueva no cabe, se acabó.",
  cat: "PUZZLE",
  cover: "cover-bloques",
  color: "magenta",
  best: 184220,
  plays: "31.8K",
  playable: true,
}
```

### Contrato y registro

```ts
// games/types.ts — GameStats cambia (paso 1) y GameInstance gana setSkin? (paso 7); GameCallbacks y CreateGame no.
export type GameStats = {
  score: number;
  level: number;
  lives?: number; // juegos con vidas (ASTEROIDES)
  lines?: number; // juegos de líneas (BLOQUES)
};
```

```ts
// games/registry.ts
export type EngineEntry = {
  create: CreateGame;
  controls: readonly (readonly [keys: string, action: string])[]; // leyenda del overlay de inicio
  side: "lives" | "lines"; // marcador del HUD junto a la puntuación
};

export const ENGINES: Partial<Record<string, EngineEntry>> = {
  asteroides: {
    create: createAsteroides,
    controls: [
      ["← →", "ROTAR"],
      ["↑", "PROPULSAR"],
      ["ESPACIO", "DISPARAR"],
      ["P / ESC", "PAUSA"],
    ],
    side: "lives",
  },
  bloques: {
    create: createBloques,
    controls: [
      ["← →", "MOVER"],
      ["↑ / X", "ROTAR"],
      ["↓", "BAJAR"],
      ["ESPACIO", "SOLTAR"],
      ["P / ESC", "PAUSA"],
    ],
    side: "lines",
  },
};
```

HUD de `GamePlayer` según `side`:

| `side`  | Etiqueta | Valor                              | Clase CSS        |
| ------- | -------- | ---------------------------------- | ---------------- |
| `lives` | Vidas    | `♥` × `lives`, `—` en 0 (como hoy) | `hud-stat lives` |
| `lines` | Líneas   | `lines ?? 0`                       | `hud-stat lives` |

### Motor

Estado interno de `games/bloques/engine.ts`, equivalente a los globales del original:

```ts
type Phase = "ready" | "playing" | "paused" | "gameover";
type Piece = { type: number; shape: number[][]; x: number; y: number };
// board (ROWS×COLS, 0 = vacío, 1–7 = color), current, next, score, lines, level,
// dropAccum, dropInterval: cerrados dentro de createBloques.
```

Constantes y funciones puras en `games/bloques/pieces.ts`, sin cambios de valor respecto al original:

```ts
export const COLS = 10,
  ROWS = 20,
  BLOCK = 30;
export const LINE_SCORES = [0, 100, 300, 500, 800];
export const COLORS: (string | null)[]; // null + 8 colores del original
export const PIECES: (number[][] | null)[]; // null + I, O, T, S, Z, J, L (la tuerca N queda comentada)
// randomPiece, collide(board, shape, ox, oy), rotateCW(shape), createBoard
```

Convenciones:

- Canvas de 800×600 escalado por CSS (`.game-canvas` actual). El pozo empieza en `x = 250`, `y = 0` y mide `COLS × BLOCK` por `ROWS × BLOCK`.
- Panel SIGUIENTE: etiqueta y caja de 120×120 a la derecha del pozo, con la próxima pieza centrada en una rejilla de 4×4 casillas de 30 px.
- Tiempos en segundos: `dt` con tope de 0,05 s y `dropInterval = max(0.1, 1 − (level − 1) × 0.09)`.
- Puntuación: `LINE_SCORES[n] × level` al limpiar `n` líneas, +2 por casilla en caída instantánea y +1 por fila en bajada rápida.
- `level = floor(lines / 10) + 1`.
- La partida termina cuando la pieza nueva colisiona al aparecer.

Paleta del canvas (valores del original, sin glow):

| Elemento                        | Color                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| Fondo fuera del pozo            | `#000`                                                                                    |
| Fondo del pozo                  | `#1a1a25`                                                                                 |
| Rejilla                         | `#22222e`, línea de 0,5 px                                                                |
| Borde del pozo y caja SIGUIENTE | `#2a2a3a`                                                                                 |
| Etiqueta SIGUIENTE              | `#555570`, monoespaciada                                                                  |
| Piezas 1–7                      | I `#4dd0e1`, O `#ffd54f`, T `#ba68c8`, S `#81c784`, Z `#e57373`, J `#90caf9`, L `#ffb74d` |
| Brillo de casilla               | franja superior de 4 px `rgba(255,255,255,0.12)`                                          |
| Pieza fantasma                  | color de la pieza con `globalAlpha = 0.2`                                                 |

Esta paleta es el estilo **Retro**, el de por defecto.

### Estilos de piezas (paso 7)

Contrato: `GameInstance` gana un método opcional y `EngineEntry` una lista opcional de estilos. ASTEROIDES no declara ninguno y no cambia.

```ts
// games/types.ts
export type GameInstance = {
  // ...start, pause, resume, restart, destroy sin cambios
  setSkin?: (id: string) => void; // cambia el estilo y redibuja; no altera la partida
};

// games/registry.ts
export type EngineEntry = {
  // ...create, controls, side sin cambios
  skins?: readonly (readonly [id: string, label: string])[]; // el primero es el de por defecto
};

// entrada bloques
skins: [
  ["retro", "RETRO"],
  ["neon", "NEÓN"],
  ["pastel", "PASTEL"],
  ["pixel", "PIXEL ART"],
],
```

Estilos en `games/bloques/skins.ts`, constantes sin estado:

```ts
export type Skin = {
  bg: string; // fondo fuera del pozo
  well: string; // fondo del pozo y de la caja SIGUIENTE
  grid: string | null; // null = sin rejilla
  border: string;
  label: string; // etiqueta SIGUIENTE
  colors: (string | null)[]; // null + 7 piezas
  block: "flat" | "bevel"; // flat = franja de brillo de 4 px; bevel = bisel pixelado
  glow: boolean; // shadowBlur con el color de la pieza
  ghostAlpha: number;
};
export const SKINS: Record<"retro" | "neon" | "pastel" | "pixel", Skin>;
```

| Estilo    | Pozo / rejilla / borde              | Piezas I, O, T, S, Z, J, L                                            | Casilla                                                                                                                                                  | Fantasma |
| --------- | ----------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Retro     | `#1a1a25` / `#22222e` / `#2a2a3a`   | `#4dd0e1` `#ffd54f` `#ba68c8` `#81c784` `#e57373` `#90caf9` `#ffb74d` | `flat`, sin glow                                                                                                                                         | 0,2      |
| Neón      | `#0a0a18` / `#16162a` / `#00f5ff`   | `#00f5ff` `#f5ff00` `#aa00ff` `#00ff88` `#ff006e` `#3d7bff` `#ff7700` | `flat` con glow (`shadowBlur` 12 en el color de la pieza)                                                                                                | 0,25     |
| Pastel    | `#f3eef7` / `#e2dbea` / `#cfc4dc`   | `#9ddfe8` `#fbe7a1` `#d4b5f0` `#b5e3bd` `#f4b3bd` `#b5c9f4` `#f9cda3` | `flat`, sin glow                                                                                                                                         | 0,35     |
| Pixel Art | `#101018` / sin rejilla / `#3a3a50` | `#3cbcfc` `#fcd800` `#9878f8` `#58d854` `#f83800` `#0078f8` `#fc7460` | `bevel`: casilla entera, 4 px más claros arriba e izquierda (`rgba(255,255,255,0.35)`) y 4 px más oscuros abajo y derecha (`rgba(0,0,0,0.35)`), sin glow | 0,3      |

En todos los estilos el fondo fuera del pozo es `#000` y la etiqueta SIGUIENTE usa el color de borde atenuado (`label`): Retro `#555570`, Neón `#5a8a9a`, Pastel `#8a7fa0`, Pixel Art `#6a6a88`.

Botón ESTILO en el HUD de `GamePlayer`:

- Solo aparece si `entry.skins` existe. Va en `hud-actions`, antes de PAUSA, con la clase `btn` y el texto `ESTILO: <label>` (p. ej. `ESTILO: RETRO`).
- Cada clic pasa al siguiente estilo de la lista, en ciclo, y llama a `engine.setSkin(id)`. Funciona en cualquier fase: lista, jugando, en pausa y en FIN. No pausa ni reanuda.
- Como los demás botones del HUD, hace `blur()` al pulsarlo para que `Space` no vuelva a activarlo.
- Se guarda en `localStorage` con la clave `arcade-vault:skin:<game.id>`. Se lee después del montaje (nunca durante el render, para no provocar avisos de hidratación); un valor que no esté en `entry.skins` se ignora y se usa el primero.
- JUGAR DE NUEVO conserva el estilo.

## Correspondencia de archivos

| Origen                                             | Destino                                                        | Cambio                                           |
| -------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------ |
| —                                                  | `games/types.ts`                                               | Cambia: `lives` opcional y `lines`               |
| —                                                  | `games/registry.ts`                                            | Cambia: `EngineEntry` y entrada `bloques`        |
| —                                                  | `components/game-player.tsx`                                   | Cambia: controles y marcador del registro        |
| `game.js` (constantes, piezas, colisión, rotación) | `games/bloques/pieces.ts`                                      | Nuevo                                            |
| `game.js` (estado, lógica, dibujo, bucle, input)   | `games/bloques/engine.ts`                                      | Nuevo                                            |
| —                                                  | `supabase/migrations/<version>_replace_caida_with_bloques.sql` | Nuevo                                            |
| —                                                  | `lib/data.ts`                                                  | Cambia: CAÍDA → BLOQUES                          |
| —                                                  | `app/globals.css`                                              | Cambia: `cover-bloques` nueva, sin `cover-tetro` |
| —                                                  | `games/bloques/skins.ts`                                       | Nuevo (paso 7): tipo `Skin` y `SKINS`            |
| —                                                  | `games/types.ts`, `games/registry.ts`                          | Cambia (paso 7): `setSkin?` y `skins?`           |
| —                                                  | `games/bloques/engine.ts`                                      | Cambia (paso 7): dibujo según el estilo activo   |
| —                                                  | `components/game-player.tsx`                                   | Cambia (paso 7): botón ESTILO y `localStorage`   |

- `games/bloques/engine.ts` exporta `createBloques: CreateGame`.
- El motor escucha `keydown` en `window` solo en fase `playing`. Ignora los eventos cuyo destino es un `input` o `textarea`. Solo llama a `preventDefault` en flechas y `Space`.
- Flechas y `KeyX` aceptan `e.repeat` (repetición del teclado, como el original). `Space` ignora `e.repeat`.
- El motor no gestiona `P` ni `Escape`: la pausa es de `GamePlayer`. Se elimina el `KeyP` del original.
- En fase `ready` el motor dibuja el pozo vacío, la primera pieza en su posición inicial y SIGUIENTE, sin que caiga.
- `onStats({ score, level, lines })` solo cuando cambia alguno de los tres. `onGameOver(score)` al no caber la pieza nueva.
- No se portan el panel HTML, el overlay PAUSA/GAME OVER, el botón de tema, `updateHUD` ni `style.css`.
- `index.html`, `style.css`, `README.md` y `CLAUDE.md` de la referencia no se portan.
- `GamePlayer` lee `ENGINES[game.id]` y usa `entry.create`, `entry.controls` y `entry.side`. Se elimina la constante `CONTROLS`.
- El estilo activo vive dentro de `createBloques` (empieza en `retro`). `setSkin(id)` lo cambia si existe en `SKINS` e ignora ids desconocidos; el bucle ya redibuja cada frame, también en pausa y en FIN. El motor no lee ni escribe `localStorage`: eso es de `GamePlayer`.
- El glow de Neón se limita a las casillas (`shadowBlur` se restablece a 0 tras dibujarlas) para que la rejilla y el texto no lo hereden.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de tocar `GamePlayer` y la portada se carga `/frontend-design`, como pide `CLAUDE.md`. Antes de usar cualquier API de Next.js se consulta `node_modules/next/dist/docs/`.

1. **Generalizar registro y HUD.** Cambiar `GameStats` en `games/types.ts`. Crear `EngineEntry` en `games/registry.ts` y mover a la entrada `asteroides` la leyenda `CONTROLS` de `GamePlayer`, con `side: "lives"`. `GamePlayer` usa `entry.create`, pinta la leyenda desde `entry.controls` y el marcador según `entry.side`. Prueba: `npm run build` pasa y ASTEROIDES se ve y se juega igual (overlay, HUD con `♥`, pausa, modal).
2. **Piezas.** Crear `games/bloques/pieces.ts` con las constantes, `createBoard`, `randomPiece`, `collide` (recibe el tablero) y `rotateCW`. Prueba: `npm run build` pasa.
3. **Lógica del motor.** Crear `games/bloques/engine.ts` con `createBloques`: estado, `spawn`, `merge`, `clearLines`, `tryRotate`, `softDrop`, `hardDrop`, `lockPiece`, bucle con `requestAnimationFrame` y `dt` en segundos, input y los métodos de `GameInstance`. Llamar a `onStats` y `onGameOver`. Prueba: `npm run build` pasa.
4. **Dibujo.** Dibujar en el canvas de 800×600 el fondo, el pozo con rejilla y borde, las casillas con brillo, la pieza fantasma, la pieza actual y el panel SIGUIENTE, con la paleta del modelo de datos. Registrar `bloques` en `ENGINES` con su leyenda y `side: "lines"`. Prueba: `npm run build` pasa y las rutas existentes no cambian.
5. **Catálogo.** Comprobar con `execute_sql` que `select count(*) from scores where game_id = 'caida'` da 0. Aplicar la migración con `apply_migration` y guardar el archivo con la versión de `list_migrations`. Sustituir la entrada de CAÍDA en `GAMES`. Reiniciar `next dev` para que el catálogo cacheado se renueve. Prueba: la biblioteca muestra BLOQUES en la 2.ª posición, `/juegos/bloques/jugar` se juega con teclado y `/juegos/caida` devuelve la 404.
6. **Portada.** Diseñar `cover-bloques` en `app/globals.css` con `/frontend-design`, en la línea de las demás `cover-*`. Borrar `.cover-tetro` y su `::after`. Prueba: la tarjeta y la ficha de BLOQUES muestran la portada nueva y `cover-tetro` no aparece en el repositorio salvo en `specs/`.
7. **Estilos de piezas.** Crear `games/bloques/skins.ts` con `Skin` y `SKINS` (tabla del modelo de datos). Pasar el dibujo del motor a leer el estilo activo (fondo, pozo, rejilla opcional, borde, etiqueta, colores, `flat`/`bevel`, glow y alfa del fantasma) y añadir `setSkin`. Añadir `setSkin?` a `GameInstance` y `skins?` a `EngineEntry`, con los cuatro estilos en la entrada `bloques`. Con `/frontend-design`, añadir a `GamePlayer` el botón `ESTILO: <label>` que recorre los estilos, llama a `setSkin` y guarda en `localStorage`; al montar, leer el valor guardado y aplicarlo. Prueba: `npm run build` pasa, ASTEROIDES no muestra el botón y en BLOQUES cada clic cambia el estilo y se mantiene al recargar.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin `.env.local`.
- [ ] Existen `games/bloques/pieces.ts`, `games/bloques/engine.ts` y la migración `replace_caida_with_bloques`, que coincide con `list_migrations`.
- [ ] Ningún archivo de `games/` usa `document.getElementById` ni variables de módulo mutables.
- [ ] `/juegos/bloques/jugar` carga sin errores ni avisos de hidratación en la consola.
- [ ] `GamePlayer` no contiene la constante `CONTROLS`.

**Plataforma**

- [ ] ASTEROIDES muestra la misma leyenda que antes en el overlay de inicio y VIDAS con `♥` en el HUD.
- [ ] BLOQUES muestra en el overlay `← →  MOVER`, `↑ / X  ROTAR`, `↓  BAJAR`, `ESPACIO  SOLTAR` y `P / ESC  PAUSA`.
- [ ] En BLOQUES el HUD muestra LÍNEAS en lugar de VIDAS, empieza en 0 y sube al limpiar líneas.
- [ ] Los 6 juegos simulados siguen mostrando la simulación actual.

**Catálogo**

- [ ] `games` tiene 8 filas, una con id `bloques`, ninguna con id `caida`, y `bloques` y `asteroides` tienen `playable = true`.
- [ ] La fila `bloques` de `games` coincide campo a campo con la entrada de `GAMES`.
- [ ] La biblioteca, el inicio, el Salón y la ficha muestran BLOQUES en la posición de CAÍDA, con la portada `cover-bloques`.
- [ ] `/juegos/caida` y `/juegos/caida/jugar` devuelven la 404.
- [ ] No queda ninguna referencia a `caida` ni a `cover-tetro` en `lib/`, `components/`, `app/` ni `games/`.

**Juego**

- [ ] Al entrar se ve el overlay `▸ PULSA ESPACIO PARA EMPEZAR` y la pieza no cae hasta pulsar `Space`.
- [ ] El `Space` que empieza la partida no suelta la primera pieza.
- [ ] `←`/`→` mueven, `↑` y `X` rotan, `↓` baja una fila y `Space` suelta la pieza.
- [ ] Mantener `Space` pulsado suelta una sola pieza.
- [ ] Rotar pegado a una pared desplaza la pieza hasta 2 columnas si hace falta para que gire.
- [ ] La pieza fantasma se ve con transparencia en la fila donde aterrizará.
- [ ] Aparecen las 7 piezas clásicas y nunca la tuerca.
- [ ] Limpiar 1, 2, 3 y 4 líneas a la vez en nivel 1 suma 100, 300, 500 y 800 puntos.
- [ ] La caída instantánea suma 2 puntos por fila recorrida y la bajada rápida 1 por fila.
- [ ] Al llegar a 10 líneas el nivel del HUD pasa a 02 y las piezas caen más rápido.
- [ ] El panel SIGUIENTE muestra la pieza que aparece a continuación.
- [ ] Con el estilo Retro, el pozo, la rejilla y las piezas usan los colores de la paleta del original, sin glow.
- [ ] Mientras se juega, las flechas y `Space` no hacen scroll de la página.
- [ ] El canvas llena `.crt-screen` sin deformarse a 1440 px y a 390 px de ancho.

**Pausa, fin y guardado**

- [ ] PAUSA, `P` y `Escape` congelan la caída y muestran EN PAUSA. Al reanudar, la pieza sigue en la misma fila.
- [ ] Ocultar la pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón, `Space` no vuelve a activar el botón.
- [ ] Cuando una pieza nueva no cabe se abre FIN DEL JUEGO con la puntuación final del HUD.
- [ ] FIN abre el modal con la puntuación actual y el juego queda detenido detrás.
- [ ] En el modal se pueden escribir las iniciales, incluidos espacios, sin que el juego reaccione.
- [ ] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'bloques'` y aparece en la ficha `/juegos/bloques` y en la pestaña BLOQUES del Salón sin reiniciar el servidor.
- [ ] Sin `.env.local`, BLOQUES se juega y el modal no muestra GUARDAR.
- [ ] JUGAR DE NUEVO deja puntuación 0, líneas 0, nivel 01, pozo vacío y el overlay de inicio.
- [ ] SALIR y VOLVER AL VAULT detienen el bucle: tras navegar, no quedan listeners de teclado del juego ni `requestAnimationFrame` activos.

**Estilos de piezas**

- [ ] La primera visita a BLOQUES (sin nada en `localStorage`) muestra `ESTILO: RETRO` y la paleta del original.
- [ ] Cada clic en ESTILO pasa a NEÓN, PASTEL, PIXEL ART y vuelve a RETRO, y el canvas cambia al instante con los colores de la tabla de estilos.
- [ ] Neón dibuja las casillas con glow; Pastel tiene el pozo claro; Pixel Art dibuja casillas con bisel y sin rejilla.
- [ ] Cambiar de estilo durante la partida, en pausa o con el modal de FIN no altera la puntuación, la pieza ni la fase.
- [ ] Tras pulsar ESTILO con el ratón, `Space` suelta la pieza y no vuelve a cambiar el estilo.
- [ ] Al recargar la página se mantiene el último estilo elegido, sin avisos de hidratación en la consola. JUGAR DE NUEVO también lo conserva.
- [ ] Un valor desconocido en `arcade-vault:skin:bloques` se ignora y se usa Retro.
- [ ] ASTEROIDES y los juegos simulados no muestran el botón ESTILO.

## Decisiones

- **Sí:** BLOQUES sustituye a CAÍDA con id nuevo, igual que ROCAS → ASTEROIDES. Lo eligió el usuario.
- **No:** mantener el id `caida`. El usuario prefirió un nombre nuevo.
- **No:** añadir un 9.º juego. Habría dos juegos de piezas en el catálogo.
- **Sí:** id `bloques` y título BLOQUES. Lo eligió el usuario.
- **No:** usar el nombre del juego original. Es una marca registrada.
- **Sí:** textos `short` y `long` nuevos, que describen las 7 piezas y la ausencia de vidas. Lo eligió el usuario.
- **Sí:** mantener categoría, color, `best`, `plays` y `sort_order` de CAÍDA. Solo cambia la identidad del juego.
- **Sí:** portada nueva `cover-bloques` y borrar `cover-tetro`. No queda CSS sin usar. Lo eligió el usuario.
- **Sí:** actualizar la fila `caida` en lugar de borrarla e insertar. Conserva `sort_order` y es una sola sentencia; no hay `scores` de `caida` (comprobado el 2026-12-28 y de nuevo en el paso 5).
- **No:** redirigir `/juegos/caida`. La app no está publicada. Lo eligió el usuario.
- **Sí:** reglas del original sin cambios, salvo la tuerca, que se desactiva (queda comentada en `PIECES` y `randomPiece` elige entre las piezas presentes). Lo eligió el usuario durante la implementación.
- **No:** incluir la tuerca. El usuario la descartó en el paso 4.
- **Sí:** un solo canvas 4:3 de 800×600 con el pozo centrado y SIGUIENTE dibujado en el canvas. No hace falta tamaño de canvas configurable. Lo eligió el usuario.
- **No:** canvas de 300×600 con letterbox. Obligaría a generalizar el tamaño y a sacar SIGUIENTE del canvas.
- **Sí:** LÍNEAS ocupa en el HUD el lugar de VIDAS. Lo eligió el usuario.
- **Sí:** el registro dice qué marcador muestra cada juego (`side: "lives" | "lines"`) y `GameStats` gana `lines`. Las etiquetas del HUD siguen en la plataforma. Lo eligió el usuario.
- **No:** marcador libre `extra: { label, value }` en `GameStats`. Pondría textos del HUD dentro del motor.
- **No:** ocultar VIDAS sin mostrar otro marcador. El usuario prefirió ver las líneas en el HUD.
- **Sí:** `lives` pasa a opcional en `GameStats`. BLOQUES no tiene vidas y no envía un valor inventado.
- **Sí:** la leyenda de controles pasa al registro. Cada juego tiene la suya sin tocar `GamePlayer`.
- **Sí:** colores del original, sin glow, con su fondo `#1a1a25` y rejilla en el pozo, como estilo por defecto (Retro). Lo eligió el usuario.
- **No:** paleta neón del tema como única paleta. Pasa a ser uno de los estilos elegibles.
- **Sí:** cuatro estilos de piezas (Retro, Neón, Pastel, Pixel Art) añadidos a esta spec como paso 7 en lugar de abrir otra. Lo eligió el usuario.
- **Sí:** se cambian con un botón ESTILO en el HUD, en cualquier momento. Lo eligió el usuario.
- **No:** elegir el estilo en el overlay de inicio o en la ficha. El usuario prefirió poder cambiarlo en plena partida.
- **Sí:** cada estilo cambia piezas y pozo (fondo, rejilla, borde, fantasma) para que el conjunto sea coherente. Lo eligió el usuario.
- **Sí:** el estilo se recuerda en `localStorage`, sin tocar Supabase. Lo eligió el usuario.
- **Sí:** Retro es el estilo por defecto. Lo eligió el usuario.
- **Sí:** el registro declara los estilos (`skins?`) y el motor expone `setSkin?`; los dos son opcionales, así ASTEROIDES no cambia y otro juego puede añadir estilos sin tocar `GamePlayer`.
- **No:** guardar el estilo dentro del motor o pasarlo a `CreateGame`. `localStorage` es estado de la plataforma, como la pausa.
- **Sí:** `Space` empieza la partida, como en ASTEROIDES, y el motor ignora las repeticiones de `Space`. Lo eligió el usuario.
- **No:** `Enter` como tecla de inicio. Rompería la coherencia con ASTEROIDES.
- **Sí:** flechas con la repetición del teclado del sistema, como el original. Un DAS propio es una mecánica nueva.
- **Sí:** el motor no gestiona `P`. La pausa ya es estado de React desde SPEC 05.
- **No:** portar el tema claro/oscuro del original. La plataforma tiene un solo tema.

## Riesgos

| Riesgo                                                                                                    | Mitigación                                                                                                            |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| El `update` del id falla si alguien guarda una fila en `scores` con `game_id = 'caida'` antes del paso 5. | La política RLS solo admite juegos `playable` y `caida` no lo es. Se vuelve a comprobar el recuento antes de aplicar. |
| El catálogo cacheado con `"use cache"` sigue mostrando CAÍDA tras aplicar la migración.                   | Reiniciar `next dev` en el paso 5. En producción, el siguiente build regenera el catálogo y `generateStaticParams`.   |
| `GAMES` y la tabla `games` divergen.                                                                      | Se cambian en el mismo paso. Criterio de igualdad campo a campo.                                                      |
| El `Space` que empieza la partida también suelta la primera pieza.                                        | El motor solo escucha en `playing` y su listener se registra antes que el de `GamePlayer`. Criterio específico.       |
| Mantener `Space` pulsado suelta piezas en cadena por la repetición del teclado.                           | El motor ignora `e.repeat` en `Space`.                                                                                |
| Cambiar `GameStats` y el registro rompe ASTEROIDES.                                                       | El paso 1 se prueba solo con ASTEROIDES antes de añadir BLOQUES.                                                      |
| El efecto de `GamePlayer` se recrea en cada render si la dependencia deja de ser estable.                 | La dependencia es `entry.create`, una función de módulo.                                                              |
| En desarrollo, Strict Mode monta el efecto dos veces y podría haber dos bucles.                           | `destroy()` cancela el `requestAnimationFrame` y quita los listeners.                                                 |
| Un `dt` enorme al reanudar baja la pieza varias filas de golpe.                                           | Al reanudar se reinicia `lastTime` y se mantiene el tope de 0,05 s.                                                   |
| Leer `localStorage` durante el render provoca avisos de hidratación (el servidor no lo tiene).            | Se lee en un efecto tras montar el motor y se aplica con `setSkin`. Criterio específico.                              |
| El glow de Neón se filtra a la rejilla, al borde o a la etiqueta SIGUIENTE.                               | `shadowBlur` vuelve a 0 después de cada casilla.                                                                      |
| El botón ESTILO conserva el foco y `Space` lo vuelve a pulsar en vez de soltar la pieza.                  | `blur()` al hacer clic, como PAUSA y FIN. Criterio específico.                                                        |
| El pozo claro de Pastel deja la pieza fantasma invisible.                                                 | Pastel usa `ghostAlpha` 0,35 en lugar de 0,2.                                                                         |

## Lo que **no** está en esta spec

- Redirección de `/juegos/caida`.
- Tamaño de canvas configurable y letterbox.
- Tema claro/oscuro del original.
- Estilos visuales en otros juegos, estilo guardado por usuario en Supabase y portada que cambie según el estilo.
- Hold, bolsa de 7, T-spin, combos o animación de líneas.
- Sonido, controles táctiles y DAS propio.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
