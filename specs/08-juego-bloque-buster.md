# SPEC 08 — Juego real BLOQUE BUSTER

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-28
> **Objetivo:** Portar a TypeScript el juego de paleta y bloques de `references/started-games/04-arkanoid/` como motor real de BLOQUE BUSTER, que pasa a ser jugable en `/juegos/bloque-buster/jugar` y guarda puntuaciones en el leaderboard.

## Por qué esta spec

Es el tercer juego real y el primero que se controla con ratón y que tiene sonido. La plataforma ya tiene lo necesario desde SPEC 07: leyenda de controles y marcador del HUD en el registro, y estilos visuales con el botón ESTILO. El canvas del original mide 800×600 (4:3) y el juego tiene vidas, así que encaja sin generalizar `GamePlayer`. La entrada BLOQUE BUSTER del catálogo ya es un juego de este género con nombre propio: se activa sin cambiar id, URL ni portada.

## Alcance

**Incluye:**

- Motor portado a TypeScript en `games/bloque-buster/`, sin variables globales ni `document.getElementById`.
- Reglas del original: paleta de 81×14 a 400 px/s, pelota de 16×16, 3 vidas, 10 puntos por bloque, 5 patrones de 10×6 bloques de 64×24 y velocidad base ×1,00 / ×1,10 / ×1,21 / ×1,33 / ×1,46.
- Ajuste 1, saque: al empezar, tras perder una vida y al pasar de nivel, la pelota espera sobre la paleta hasta pulsar `Space` o hacer clic en el canvas.
- Ajuste 2, ángulo según el punto de impacto: el rebote en la paleta se inclina hasta 60° desde la vertical según dónde golpea, y conserva la velocidad del nivel.
- Ajuste 3, ciclo sin fin: tras el nivel 5 vuelve el patrón 1 como nivel 6, y así sucesivamente. La velocidad sigue subiendo ×1,1 por nivel con tope ×2,0. La partida solo termina al perder las 3 vidas.
- Ratón (mover la paleta y sacar) y `← →` (mover), los dos a la vez, como el original.
- Dos estilos visuales con el botón ESTILO de SPEC 07: NEÓN (por defecto, formas de canvas con la paleta del tema y glow) y RETRO (spritesheet y explosión de 4 frames del original).
- Animación de explosión de 150 ms al romper un bloque, en los dos estilos.
- Sonidos del original: rebote (paredes, techo y paleta) y rotura (bloque), sin botón de silencio.
- Assets en `public/games/bloque-buster/`: `spritesheet.png` y `sounds/ball-bounce.mp3`, `sounds/break-sound.mp3`.
- Entrada `bloque-buster` en `ENGINES` con leyenda, `side: "lives"` y estilos.
- La fila `bloque-buster` de `games` y su entrada de `GAMES` pasan a `playable = true` con un `long` nuevo. Se mantienen id, título, `short`, categoría, portada `cover-bricks`, color, `best`, `plays` y `sort_order`.
- Migración `activate_bloque_buster`, aplicada con `apply_migration`.
- El `aria-label` del botón ESTILO de `GamePlayer` pasa de «Cambiar estilo de las piezas» a «Cambiar estilo visual», porque BLOQUE BUSTER no tiene piezas.

**Fuera de alcance (para futuras specs):**

- Selector de nivel en la pausa del original: se elimina.
- Pantalla de victoria «¡Completaste el juego!»: el ciclo sin fin la sustituye.
- Rebote lateral en los bloques: siempre se invierte `vy`, como el original.
- Power-ups, bloques de varios golpes, varias pelotas y cualquier regla que no esté en el original o en los tres ajustes.
- Botón de silencio, volumen y música.
- Portada nueva: se reutiliza `cover-bricks`.
- Controles táctiles.
- Escalado por `devicePixelRatio`.
- Framework de tests.

## Modelo de datos

### Base de datos

Migración `activate_bloque_buster` (en `supabase/migrations/<version>_activate_bloque_buster.sql`):

```sql
-- BLOQUE BUSTER pasa a ser juego real. Se conservan id, title, short, cat, cover, color, best, plays y sort_order.
update public.games set
  long     = 'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cinco patrones se repiten cada vez más rápido y cada bloque vale 10 puntos. Tienes tres vidas: no dejes caer el núcleo.',
  playable = true
where id = 'bloque-buster';
```

El id no cambia: no hay riesgo con la FK de `scores` (`bloque-buster` tiene 0 filas, comprobado el 2026-12-28). No cambia el esquema: no se regeneran `lib/supabase/database.types.ts` ni las políticas RLS.

### Catálogo

Entrada de `GAMES` en `lib/data.ts` (misma posición, la 1.ª):

```ts
{
  id: "bloque-buster",
  title: "BLOQUE BUSTER",
  short: "Rebota la pelota y destruye muros de neón.",
  long: "Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cinco patrones se repiten cada vez más rápido y cada bloque vale 10 puntos. Tienes tres vidas: no dejes caer el núcleo.",
  cat: "ARCADE",
  cover: "cover-bricks",
  color: "cyan",
  best: 28450,
  plays: "12.4K",
  playable: true,
}
```

### Registro

`games/types.ts` no cambia: `GameStats` ya tiene `lives` y `GameInstance` ya tiene `setSkin?`.

```ts
// games/registry.ts — entrada nueva; EngineEntry no cambia
"bloque-buster": {
  create: createBloqueBuster,
  controls: [
    ["RATÓN / ← →", "MOVER"],
    ["ESPACIO / CLIC", "SACAR"],
    ["P / ESC", "PAUSA"],
  ],
  side: "lives",
  skins: [
    ["neon", "NEÓN"],
    ["retro", "RETRO"],
  ],
},
```

### Motor

Estado interno de `games/bloque-buster/engine.ts`, equivalente a los globales del original:

```ts
type Phase = "ready" | "playing" | "paused" | "gameover";
type Block = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
};
type Explosion = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  elapsed: number;
}; // elapsed en s
// paddle { x, y: 560, w: 81, h: 14 }, ball { x, y, w: 16, h: 16, vx, vy },
// stuck (pelota sobre la paleta esperando el saque), blocks, explosions,
// score, lives, level, keys { left, right }, skin ("neon" | "retro"),
// spritesheet (HTMLImageElement) y su flag de carga: cerrados dentro de createBloqueBuster.
```

Constantes y niveles en `games/bloque-buster/levels.ts`, con los valores del original:

```ts
export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
export const WIDTH = 800,
  HEIGHT = 600;
export const PADDLE_SPEED = 400;
export const BLOCK_W = 64,
  BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = 80,
  BLOCKS_ORIGIN_Y = 80;
export const BASE_BALL_VX = 200,
  BASE_BALL_VY = -300;
export const POINTS_PER_BLOCK = 10;
export const START_LIVES = 3;
export const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60°
export const MAX_SPEED = 2.0;
export const EXPLOSION_DURATION = 0.15; // s
export const LEVELS: readonly {
  speed: number;
  blocks: readonly { col: number; row: number; color: BlockColor }[];
}[];
// rejilla completa, pirámide, ajedrez, filas con huecos, marco + cruz (mismos patrones y colores que levels.js)
export function levelSpeed(level: number): number;
export function levelPattern(level: number): (typeof LEVELS)[number]["blocks"];
```

Estilos en `games/bloque-buster/skins.ts`, constantes sin estado:

```ts
export const SPRITESHEET_SRC = "/games/bloque-buster/spritesheet.png";
export const SPRITES: {
  paddle: Rect;
  ball: Rect;
  blocks: Record<BlockColor, Rect>;
}; // coordenadas de spritesheet.js
export const EXPLOSION_FRAMES: Record<BlockColor, readonly Rect[]>; // 4 frames por color; gray usa los de red
export const NEON: {
  paddle: string;
  ball: string;
  blocks: Record<BlockColor, string>;
};
```

Convenciones:

- Canvas de 800×600 escalado por CSS (`.game-canvas` actual). Origen arriba a la izquierda. Velocidades en px/s.
- `dt` en segundos con tope de 0,05 s. El movimiento de la pelota se divide en subpasos de como máximo 8 px para que no atraviese bloques a velocidad ×2,0.
- `levelSpeed(n)` = `LEVELS[n − 1].speed` para n ≤ 5 y `min(MAX_SPEED, 1.1^(n − 1))` a partir de 6 (×1,61, ×1,77, ×1,95 y ×2,0 desde el nivel 9).
- `levelPattern(n)` = `LEVELS[(n − 1) % 5].blocks`.
- Saque: la pelota se coloca centrada sobre la paleta (`y = paddle.y − ball.h`) y la sigue mientras `stuck`. Al sacar, `vx = BASE_BALL_VX × s` y `vy = BASE_BALL_VY × s`, con `s = levelSpeed(level)`.
- Rebote en la paleta: `offset = clamp((centro de la pelota − centro de la paleta) / (paddle.w / 2), −1, 1)`, `θ = offset × MAX_BOUNCE_ANGLE`, `vx = |v| sin θ`, `vy = −|v| cos θ`, con `|v| = hypot(BASE_BALL_VX, BASE_BALL_VY) × s`. La ventana de contacto es la del original (`vy > 0` y hasta 8 px por debajo del borde superior de la paleta).
- Paredes y techo: como el original (recoloca la pelota en el borde e invierte el componente).
- Bloques: colisión AABB, se rompe como mucho un bloque por subpaso, se invierte `vy`, +10 puntos, explosión y sonido de rotura.
- Nivel limpio: carga `levelPattern(level + 1)`, `level + 1` y la pelota vuelve a la paleta con `stuck = true`.
- Pelota perdida (`y > HEIGHT`): `lives − 1`. Si quedan vidas, saque. Si no, fase `gameover` y `onGameOver(score)`.
- `onStats({ score, lives, level })` solo cuando cambia alguno de los tres.

Paleta del estilo NEÓN (fondo `#000`, glow con `ctx.shadowBlur = 12` y `ctx.shadowColor` del elemento, que se restablece a 0 tras cada elemento):

| Elemento       | Color                                                                             |
| -------------- | --------------------------------------------------------------------------------- |
| Fondo          | `#000`                                                                            |
| Paleta         | `--cyan` `#00f5ff`                                                                |
| Pelota         | `--ink` `#e6e9ff`                                                                 |
| Bloque red     | `#ff3b3b`                                                                         |
| Bloque yellow  | `--yellow` `#f5ff00`                                                              |
| Bloque cyan    | `--cyan` `#00f5ff`                                                                |
| Bloque magenta | `--magenta` `#ff006e`                                                             |
| Bloque hotpink | `#ff66c4`                                                                         |
| Bloque green   | `--green` `#00ff88`                                                               |
| Bloque gray    | `#8a8fb0`                                                                         |
| Casilla        | relleno con 2 px de separación y franja superior de 3 px `rgba(255,255,255,0.25)` |
| Explosión      | el bloque crece hasta un 30 % y se desvanece en 150 ms, con glow de su color      |

Estilo RETRO: fondo `#000`; paleta, pelota y bloques con los sprites del original escalados al tamaño lógico (paleta 162×14 → 81×14, bloque 32×16 → 64×24); explosión con los 4 frames de `EXPLOSION_FRAMES[color]` repartidos en 150 ms. Mientras el spritesheet no ha cargado, RETRO se dibuja con las formas de NEÓN.

### Sonido

- El motor crea dos `HTMLAudioElement` (`/games/bloque-buster/sounds/ball-bounce.mp3` y `/games/bloque-buster/sounds/break-sound.mp3`) dentro de `createBloqueBuster`.
- Cada efecto reproduce un clon (`cloneNode()`), como el original, y lo guarda en un `Set` de clones activos que se vacía en su `ended`.
- El rechazo de la promesa de `play()` se ignora (autoplay bloqueado o archivo ausente): el juego sigue sin sonido.
- `pause()`, `restart()`, `destroy()` y el paso a `gameover` pausan y descartan todos los clones activos.
- La partida no espera a que carguen los sonidos.

## Correspondencia de archivos

| Origen                                    | Destino                                                    | Cambio                                       |
| ----------------------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| `assets/spritesheet-breakout.png`         | `public/games/bloque-buster/spritesheet.png`               | Copia                                        |
| `assets/sounds/ball-bounce.mp3`           | `public/games/bloque-buster/sounds/ball-bounce.mp3`        | Copia                                        |
| `assets/sounds/break-sound.mp3`           | `public/games/bloque-buster/sounds/break-sound.mp3`        | Copia                                        |
| `levels.js`, constantes de `game.js`      | `games/bloque-buster/levels.ts`                            | Nuevo                                        |
| `assets/spritesheet.js`                   | `games/bloque-buster/skins.ts`                             | Nuevo: sprites, frames y paleta NEÓN         |
| `game.js` (estado, física, dibujo, input) | `games/bloque-buster/engine.ts`                            | Nuevo                                        |
| —                                         | `games/registry.ts`                                        | Cambia: entrada `bloque-buster`              |
| —                                         | `components/game-player.tsx`                               | Cambia: `aria-label` del botón ESTILO        |
| —                                         | `supabase/migrations/<version>_activate_bloque_buster.sql` | Nuevo                                        |
| —                                         | `lib/data.ts`                                              | Cambia: `long` y `playable` de BLOQUE BUSTER |

- `games/bloque-buster/engine.ts` exporta `createBloqueBuster: CreateGame`.
- Teclado: `keydown`/`keyup` en `window`. Se ignoran los eventos cuyo destino es un `input` o `textarea`. En fase `playing`, `←`/`→` marcan `keys` y `Space` (sin `e.repeat`) saca si `stuck`. Solo se llama a `preventDefault` en flechas y `Space`. `keyup` siempre limpia `keys`, y `pause()` y `restart()` también, para que la paleta no siga moviéndose sola.
- Ratón: `mousemove` y `mousedown` en el canvas, solo en fase `playing`. La X lógica es `(e.clientX − rect.left) × canvas.width / rect.width`, con `rect = canvas.getBoundingClientRect()`. `mousemove` centra la paleta en esa X, limitada al canvas. `mousedown` con el botón principal saca si `stuck`.
- El `Space` que empieza la partida no saca: el listener del motor se registra antes que el de `GamePlayer` (el efecto que crea el motor va primero) y en ese momento la fase aún es `ready`. Además se ignora `e.repeat`, así que mantener `Space` no saca.
- En fase `ready` el motor dibuja el patrón 1, la paleta centrada y la pelota sobre ella, sin moverse.
- El motor no gestiona `P` ni `Escape`: se elimina el toggle de `isPaused` del original.
- `setSkin(id)` cambia el estilo si es `neon` o `retro` e ignora ids desconocidos. El bucle redibuja cada frame, también en pausa y en FIN. El motor no lee ni escribe `localStorage`.
- La imagen se carga con `new Image()` dentro de `createBloqueBuster`, sin el canvas intermedio de `spritesheet.js`. `destroy()` quita su `onload`.
- No se portan el HUD del canvas (Score, Nivel, bolas de vida), `drawOverlay`, `drawPauseOverlay` ni el selector de nivel con su listener de `click`.
- `index.html`, `README.md`, `CLAUDE.md`, `skills-lock.json`, `.agents/`, `.claude/`, `specs/` y los `.DS_Store` de la referencia no se portan.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de tocar `GamePlayer` se carga `/frontend-design`, como pide `CLAUDE.md`. Antes de usar cualquier API de Next.js se consulta `node_modules/next/dist/docs/` (en particular, cómo se sirven los archivos de `public/`).

1. **Assets y constantes.** Copiar el spritesheet y los dos mp3 a `public/games/bloque-buster/`. Crear `games/bloque-buster/levels.ts` (constantes, `LEVELS`, `levelSpeed`, `levelPattern`) y `games/bloque-buster/skins.ts` (`SPRITESHEET_SRC`, `SPRITES`, `EXPLOSION_FRAMES`, `NEON`). Prueba: `npm run build` pasa y `/games/bloque-buster/spritesheet.png` se sirve en `next dev`.
2. **Lógica del motor.** Crear `games/bloque-buster/engine.ts` con `createBloqueBuster`: estado, fases, saque, física con subpasos, rebote por ángulo, bloques, explosiones, niveles en ciclo, vidas, bucle con `requestAnimationFrame` y `dt` en segundos, teclado, ratón y los métodos de `GameInstance`. Llamar a `onStats` y `onGameOver`. Dibujo mínimo provisional (rectángulos sin estilo). Prueba: `npm run build` pasa.
3. **Sonido.** Añadir al motor los dos efectos con clones, el `Set` de activos y su parada en `pause`, `restart`, `destroy` y `gameover`. Prueba: `npm run build` pasa.
4. **Dibujo y registro.** Sustituir el dibujo provisional por los estilos NEÓN y RETRO (con el respaldo a NEÓN mientras carga la imagen) y sus explosiones, y añadir `setSkin`. Registrar `bloque-buster` en `ENGINES` con su leyenda, `side: "lives"` y los dos estilos. Con `/frontend-design`, cambiar el `aria-label` del botón ESTILO a «Cambiar estilo visual (actual: …)». Prueba: `/juegos/bloque-buster/jugar` se juega con ratón y teclado, suena, el botón ESTILO alterna NEÓN y RETRO, y el modal dice ESTE JUEGO AÚN NO GUARDA PUNTUACIONES porque la fila sigue con `playable = false`.
5. **Catálogo.** Comprobar con `execute_sql` que `select count(*) from scores where game_id = 'bloque-buster'` da 0. Aplicar la migración con `apply_migration` y guardar el archivo con la versión de `list_migrations`. Cambiar `long` y `playable` en `GAMES`. Reiniciar `next dev` para que el catálogo cacheado se renueve. Prueba: el modal de FIN de BLOQUE BUSTER muestra GUARDAR PUNTUACIÓN y guardar inserta la fila.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin `.env.local`.
- [ ] Existen `games/bloque-buster/levels.ts`, `games/bloque-buster/skins.ts`, `games/bloque-buster/engine.ts`, los tres assets en `public/games/bloque-buster/` y la migración `activate_bloque_buster`, que coincide con `list_migrations`.
- [ ] Ningún archivo de `games/` usa `document.getElementById` ni variables de módulo mutables.
- [ ] `/juegos/bloque-buster/jugar` carga sin errores ni avisos de hidratación en la consola.

**Plataforma**

- [ ] ASTEROIDES y BLOQUES se ven y se juegan igual que antes.
- [ ] Los 5 juegos simulados que quedan siguen mostrando la simulación actual.
- [ ] El botón ESTILO tiene el `aria-label` «Cambiar estilo visual (actual: …)» en BLOQUES y en BLOQUE BUSTER.

**Catálogo**

- [ ] `games` tiene 8 filas y `bloque-buster`, `bloques` y `asteroides` tienen `playable = true`.
- [ ] La fila `bloque-buster` de `games` coincide campo a campo con la entrada de `GAMES` y conserva `sort_order = 1`.
- [ ] La biblioteca, el inicio, el Salón y la ficha muestran BLOQUE BUSTER en la 1.ª posición con `cover-bricks` y el `long` nuevo.

**Juego**

- [ ] Al entrar se ve el overlay `▸ PULSA ESPACIO PARA EMPEZAR` con `RATÓN / ← →  MOVER`, `ESPACIO / CLIC  SACAR` y `P / ESC  PAUSA`, y nada se mueve hasta pulsar `Space`.
- [ ] El `Space` que empieza la partida no saca la pelota: queda sobre la paleta y la sigue al moverla.
- [ ] Un segundo `Space` o un clic en el canvas saca la pelota. Mantener `Space` pulsado desde el inicio no la saca.
- [ ] El ratón sobre el canvas mueve la paleta siguiendo el cursor a 1440 px y a 390 px de ancho; `←`/`→` la mueven a 400 px/s; la paleta no sale del canvas.
- [ ] Golpear la pelota con el centro de la paleta la devuelve vertical; con un extremo, inclinada unos 60° hacia ese lado.
- [ ] Cada bloque roto suma 10 puntos en el HUD, muestra la explosión y suena la rotura.
- [ ] Los rebotes en paredes, techo y paleta suenan.
- [ ] El HUD empieza con 3 `♥`, puntuación 0 y nivel 01.
- [ ] Perder la pelota resta una vida y la deja sobre la paleta esperando el saque. Con la última vida se abre FIN DEL JUEGO con la puntuación del HUD.
- [ ] Limpiar un nivel sube el nivel del HUD, carga el patrón siguiente y deja la pelota esperando el saque.
- [ ] Los niveles 1–5 usan los patrones del original (rejilla, pirámide, ajedrez, filas con huecos, marco + cruz) y el nivel 6 vuelve a la rejilla completa, más rápido que el 5.
- [ ] A partir del nivel 9 la velocidad no sigue subiendo y la pelota no atraviesa bloques.
- [ ] NEÓN (por defecto) dibuja paleta, pelota y bloques con los colores de la tabla y glow; RETRO usa los sprites y la explosión de 4 frames del original.
- [ ] Cambiar de estilo durante la partida, en pausa o con el modal de FIN no altera la puntuación, las vidas, el nivel ni la posición de la pelota. El estilo se recuerda al recargar.
- [ ] Mientras se juega, las flechas y `Space` no hacen scroll de la página.
- [ ] El canvas llena `.crt-screen` sin deformarse a 1440 px y a 390 px de ancho.

**Pausa, fin y guardado**

- [ ] PAUSA, `P` y `Escape` congelan la pelota, la paleta y las explosiones, cortan el sonido y muestran EN PAUSA. Al reanudar todo sigue donde estaba, sin salto.
- [ ] Una flecha mantenida al pausar no mueve la paleta al reanudar.
- [ ] Ocultar la pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA o ESTILO con el ratón, `Space` no vuelve a activar el botón.
- [ ] FIN abre el modal con la puntuación actual y el juego queda detenido y en silencio detrás.
- [ ] En el modal se pueden escribir las iniciales, incluidos espacios, sin que el juego reaccione.
- [ ] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'bloque-buster'` y aparece en la ficha `/juegos/bloque-buster` y en la pestaña BLOQUE BUSTER del Salón sin reiniciar el servidor.
- [ ] Con la publishable key, insertar en `scores` para `bloque-buster` funciona (comprobado con `curl` o `execute_sql`, y la fila de prueba se borra).
- [ ] Sin `.env.local`, BLOQUE BUSTER se juega y el modal no muestra GUARDAR.
- [ ] JUGAR DE NUEVO deja puntuación 0, 3 vidas, nivel 01, el patrón 1 completo y el overlay de inicio.
- [ ] SALIR y VOLVER AL VAULT detienen el bucle y el sonido: tras navegar no quedan listeners de teclado o ratón del juego ni `requestAnimationFrame` activos.

## Decisiones

- **Sí:** activar la entrada BLOQUE BUSTER existente (id `bloque-buster`, título, `short`, `cover-bricks`, cat, color, `best`, `plays` y `sort_order`). Lo eligió el usuario.
- **No:** llamar al juego como el original. Es una marca registrada; el usuario pidió ese nombre y aceptó BLOQUE BUSTER al recordárselo.
- **No:** id nuevo (ARKANAUTA, ROMPEMUROS) ni 9.ª entrada. BLOQUE BUSTER ya es un nombre propio del género y evita dos juegos de bloques.
- **Sí:** solo cambia el `long`, para describir las reglas reales. Lo eligió el usuario.
- **Sí:** un `update` sin cambio de id. No hay riesgo con la FK y la ruta no cambia.
- **Sí:** reglas y constantes del original, con tres ajustes: saque, ángulo según impacto y ciclo sin fin. Lo eligió el usuario.
- **Sí:** saque con `Space` o clic en el canvas. Lo eligió el usuario.
- **Sí:** la pelota también espera el saque al pasar de nivel. Aplica el mismo criterio del saque al único otro momento en que el original recoloca la pelota.
- **Sí:** inclinación máxima de 60° y velocidad constante dentro del nivel. Lo eligió el usuario.
- **No:** rebote lateral en los bloques. El usuario no lo eligió; se mantiene el del original.
- **Sí:** ciclo sin fin con velocidad ×1,1 por nivel y tope ×2,0. Lo eligió el usuario. Con ranking, una partida con máximo fijo no tiene sentido.
- **No:** pantalla de victoria tras el nivel 5. La sustituye el ciclo.
- **Sí:** subpasos de 8 px en el movimiento de la pelota. A ×2,0 y con `dt` de 0,05 s la pelota avanzaría unos 36 px por frame y atravesaría bloques de 24 px.
- **Sí:** quitar el selector de nivel de la pausa. Lo eligió el usuario. Saltar de nivel no encaja con un ranking.
- **Sí:** dos estilos, NEÓN por defecto y RETRO con el spritesheet, con el sistema de estilos de SPEC 07. Lo eligió el usuario.
- **No:** solo neón o solo sprites. El usuario prefirió poder elegir.
- **Sí:** RETRO se dibuja como NEÓN mientras no carga la imagen. La partida no tiene que esperar a ningún asset.
- **Sí:** sonidos de rebote y rotura del original. Lo eligió el usuario.
- **No:** botón de silencio. No estaba en las opciones elegidas y la plataforma no tiene control de audio; si llega, va en una spec de plataforma.
- **Sí:** ratón y flechas a la vez, como el original.
- **Sí:** el motor escucha el ratón en el canvas, no en `window`. Los overlays `::before`/`::after` de `.crt-screen` tienen `pointer-events: none` y en `ready`/pausa el overlay de `GamePlayer` tapa el canvas, así que no hace falta generalizar la plataforma.
- **Sí:** el motor no gestiona `P` ni `Escape`. La pausa es de `GamePlayer` desde SPEC 05.
- **Sí:** `games/types.ts` y `EngineEntry` no cambian. El contrato de SPEC 07 cubre vidas, leyenda y estilos.
- **Sí:** cambiar el `aria-label` del botón ESTILO a «Cambiar estilo visual». El texto actual habla de piezas y BLOQUE BUSTER no las tiene.

## Riesgos

| Riesgo                                                                                         | Mitigación                                                                                                                  |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| El `Space` que empieza la partida también saca la pelota.                                      | El listener del motor va antes que el de `GamePlayer` y solo actúa en `playing`; se ignora `e.repeat`. Criterio específico. |
| La pelota atraviesa bloques o la paleta a velocidad alta.                                      | Subpasos de como máximo 8 px y tope de velocidad ×2,0.                                                                      |
| `play()` rechaza por la política de autoplay o un mp3 no carga.                                | Se ignora el rechazo y el juego sigue sin sonido. Los sonidos suenan tras la pulsación de `Space`.                          |
| Quedan sonidos sonando tras pausar, terminar o salir.                                          | `Set` de clones activos que `pause`, `restart`, `destroy` y `gameover` vacían.                                              |
| La X del ratón no coincide con la paleta cuando el canvas está escalado.                       | Conversión con `getBoundingClientRect()` y `canvas.width / rect.width`. Criterio a 1440 px y 390 px.                        |
| Una flecha pulsada al pausar deja la paleta moviéndose al reanudar.                            | `pause()` y `restart()` limpian `keys` y `keyup` las limpia siempre.                                                        |
| El catálogo cacheado con `"use cache"` sigue con `playable = false` tras aplicar la migración. | Reiniciar `next dev` en el paso 5. En producción, el siguiente build lo regenera.                                           |
| `GAMES` y la tabla `games` divergen.                                                           | Se cambian en el mismo paso. Criterio de igualdad campo a campo.                                                            |
| En desarrollo, Strict Mode monta el efecto dos veces y podría haber dos bucles.                | `destroy()` cancela el `requestAnimationFrame`, quita los listeners y para el audio.                                        |
| Un `dt` enorme al reanudar mueve la pelota de golpe.                                           | Al reanudar se reinicia `lastTime` y se mantiene el tope de 0,05 s.                                                         |
| El glow de NEÓN se filtra a otros elementos.                                                   | `shadowBlur` vuelve a 0 después de cada elemento.                                                                           |

## Lo que **no** está en esta spec

- Selector de nivel en la pausa y pantalla de victoria.
- Rebote lateral en bloques, power-ups, bloques de varios golpes y varias pelotas.
- Botón de silencio, volumen y música.
- Portada nueva para BLOQUE BUSTER.
- Controles táctiles y escalado por `devicePixelRatio`.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
