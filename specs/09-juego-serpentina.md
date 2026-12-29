# SPEC 09 — Juego real SERPENTINA

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-28
> **Objetivo:** Crear en TypeScript un motor original del género serpiente que activa la entrada SERPENTINA del catálogo, la hace jugable en `/juegos/serpentina/jugar` y guarda sus puntuaciones en el leaderboard.

## Por qué esta spec

Es el cuarto juego real y el primero que no parte de una referencia de `references/started-games/`. Es una idea original del género serpiente: las reglas salen de las decisiones de esta spec, no de un código que portar. La entrada SERPENTINA del catálogo ya describe este juego con nombre propio. Se activa sin cambiar id, URL, portada ni `sort_order`.

El usuario aportó `references/source-assets/snake-assets/` (`fruits.png` y `sprites.js`). Según el propio `sprites.js`, la hoja procede del juego de serpiente de Google (vía spriters-resource). Es arte de un juego comercial concreto, así que **no se usa**. Se conserva la idea, comida variada en pixel art, con 6 frutas originales dibujadas desde un `.ts`.

La plataforma ya tiene desde SPEC 07 la leyenda de controles y el marcador lateral en el registro. Falta un marcador para un juego sin vidas ni líneas. El paso 1 añade el marcador LONGITUD.

## Alcance

**Incluye:**

- Generalización mínima de la plataforma: `GameStats` gana `length?`, `EngineEntry.side` admite `"length"` y el HUD muestra LONGITUD.
- Motor original en `games/serpentina/`, sin variables globales ni `document.getElementById`.
- Rejilla de 40×30 casillas de 20 px en el canvas de 800×600 (4:3, sin letterbox).
- Serpiente inicial de 3 casillas, centrada y avanzando hacia la derecha.
- Comer una fruta alarga la serpiente 1 casilla y suma `10 × nivel` puntos.
- Cada 5 frutas sube el nivel y la velocidad: `min(20, 7 + nivel)` casillas/s (8 en el nivel 1, tope de 20 desde el nivel 13).
- La partida termina al chocar con un muro o con la propia cola, o si la serpiente llena el tablero.
- Controles: flechas y WASD a la vez, con una cola de hasta 2 giros pendientes. No se permite la media vuelta.
- 6 frutas pixel art originales (manzana, cereza, uva, limón, naranja y fresa) en matrices de 10×10 escaladas ×2. Son solo estética: todas valen lo mismo y en cada aparición se elige una al azar.
- Aspecto neón del tema: fondo `#000`, rejilla tenue, serpiente `--green` con glow y cabeza más clara con ojos.
- Entrada `serpentina` en `ENGINES` con leyenda y `side: "length"`.
- La fila `serpentina` de `games` y su entrada de `GAMES` pasan a `playable = true` con un `long` nuevo. Se mantienen id, título, `short`, categoría, portada `cover-snake`, color, `best`, `plays` y `sort_order`.
- Migración `activate_serpentina`, aplicada con `apply_migration`.

**Fuera de alcance (para futuras specs):**

- `fruits.png`, `sprites.js` y cualquier otro arte del juego de serpiente de Google.
- Frutas con distinto valor, fruta bonus temporal y power-ups.
- Atravesar los muros (wrap), obstáculos y laberintos por nivel.
- Botón ESTILO y estilos alternativos (la serpiente solo tiene el aspecto neón).
- Sonido.
- Portada nueva: se reutiliza `cover-snake`.
- Controles táctiles y deslizamientos.
- Escalado por `devicePixelRatio`.
- Framework de tests.

## Modelo de datos

### Base de datos

Migración `activate_serpentina` (en `supabase/migrations/<version>_activate_serpentina.sql`):

```sql
-- SERPENTINA pasa a ser juego real. Se conservan id, title, short, cat, cover, color, best, plays y sort_order.
update public.games set
  long     = 'Una serpiente de luz recorre una grilla de 40×30 devorando fruta pixelada. Cada bocado la alarga y vale 10 puntos por nivel; cada cinco, sube el nivel y acelera. Choca con un muro o con tu cola y se acabó.',
  playable = true
where id = 'serpentina';
```

El id no cambia, así que no hay riesgo con la FK de `scores` (`serpentina` tiene 0 filas, comprobado el 2026-12-28). Tampoco cambia el esquema: no se regeneran `lib/supabase/database.types.ts` ni las políticas RLS.

### Catálogo

Entrada de `GAMES` en `lib/data.ts` (misma posición, la 3.ª):

```ts
{
  id: "serpentina",
  title: "SERPENTINA",
  short: "Crece sin morder tu propia cola.",
  long: "Una serpiente de luz recorre una grilla de 40×30 devorando fruta pixelada. Cada bocado la alarga y vale 10 puntos por nivel; cada cinco, sube el nivel y acelera. Choca con un muro o con tu cola y se acabó.",
  cat: "ARCADE",
  cover: "cover-snake",
  color: "green",
  best: 7820,
  plays: "9.1K",
  playable: true,
}
```

### Contrato y registro

```ts
// games/types.ts — solo se añade length
export type GameStats = {
  score: number;
  level: number;
  lives?: number; // juegos con vidas (ASTEROIDES, BLOQUE BUSTER)
  lines?: number; // juegos de líneas (BLOQUES)
  length?: number; // longitud de la serpiente (SERPENTINA)
};
```

```ts
// games/registry.ts
export type EngineEntry = {
  // ...create, controls y skins sin cambios
  side: "lives" | "lines" | "length"; // marcador del HUD junto a la puntuación
};

serpentina: {
  create: createSerpentina,
  controls: [
    ["← → ↑ ↓ / WASD", "MOVER"],
    ["P / ESC", "PAUSA"],
  ],
  side: "length",
},
```

HUD de `GamePlayer` según `side` (las dos primeras filas no cambian):

| `side`   | Etiqueta | Valor                        | Clase CSS        |
| -------- | -------- | ---------------------------- | ---------------- |
| `lives`  | Vidas    | `♥` × `lives`, o `—` si es 0 | `hud-stat lives` |
| `lines`  | Líneas   | `lines ?? 0`                 | `hud-stat lives` |
| `length` | Longitud | `length ?? 0`                | `hud-stat lives` |

### Motor

Estado interno de `games/serpentina/engine.ts`, cerrado dentro de `createSerpentina`:

```ts
type Phase = "ready" | "playing" | "paused" | "gameover";
type Dir = "up" | "down" | "left" | "right";
type Cell = { x: number; y: number }; // columna 0–39, fila 0–29
// snake: Cell[] (índice 0 = cabeza), dir (dirección actual), queue: Dir[] (máx. 2),
// fruit: { cell: Cell; kind: number } | null, eaten, score, level,
// stepAcc (acumulador en s), lastTime, rafId, lastStats: cerrados dentro de createSerpentina.
```

Constantes de módulo (sin estado) al principio de `engine.ts`:

```ts
const COLS = 40,
  ROWS = 30,
  CELL = 20; // 800×600
const START_LENGTH = 3;
const POINTS_PER_FRUIT = 10; // × nivel
const FRUITS_PER_LEVEL = 5;
const BASE_SPEED = 7,
  MAX_SPEED = 20; // casillas/s: min(MAX_SPEED, BASE_SPEED + nivel)
```

Frutas en `games/serpentina/fruits.ts`, constantes sin estado:

```ts
export type Fruit = {
  name: "manzana" | "cereza" | "uva" | "limon" | "naranja" | "fresa";
  pixels: readonly string[]; // 10 filas de 10 caracteres; "." = transparente
  colors: Readonly<Record<string, string>>; // carácter → color
  glow: string; // color del glow (el dominante de la fruta)
};
export const FRUIT_SIZE = 10; // px de la matriz; se dibuja ×2 en la casilla de 20 px
export const FRUITS: readonly Fruit[]; // las 6, diseño original
```

Convenciones:

- Origen arriba a la izquierda. La casilla `(x, y)` ocupa el rectángulo `(x × 20, y × 20, 20, 20)`.
- Serpiente inicial: cabeza en `(20, 15)` y cuerpo en `(19, 15)` y `(18, 15)`, con `dir = "right"`.
- Tiempo: `dt` en segundos con tope de 0,05 s. `stepAcc += dt` y, mientras `stepAcc ≥ 1 / speed(level)`, se da un paso y se resta el intervalo. A 20 casillas/s el intervalo es 0,05 s, así que nunca se salta una casilla sin comprobar choques.
- Giros: cada pulsación válida se añade a `queue` si hay menos de 2. Es válida si no es igual ni opuesta a la última dirección de la cola (o a `dir` si la cola está vacía). Al dar un paso se saca la primera de la cola, si la hay, y pasa a ser `dir`.
- Paso: se calcula la nueva cabeza. Si sale de la rejilla, la partida termina. Si cae sobre la fruta, la serpiente crece (no se quita la cola). Si no, se quita la cola antes de comprobar el choque con el cuerpo. Así se puede entrar en la casilla que deja la cola en ese mismo paso. Si la nueva cabeza cae sobre el cuerpo, la partida termina.
- Comer: `eaten + 1`, `score += POINTS_PER_FRUIT × level`, `level = floor(eaten / FRUITS_PER_LEVEL) + 1` y se coloca otra fruta.
- Fruta nueva: una casilla libre elegida al azar entre todas las no ocupadas por la serpiente, con `kind` al azar entre 0 y 5. Si no queda ninguna casilla libre (serpiente de 1200), la partida termina.
- Fin de partida: fase `gameover`, la serpiente se redibuja en `--magenta` y se llama una vez a `onGameOver(score)`.
- `onStats({ score, level, length: snake.length })` solo cuando cambia alguno de los tres. También se emite al crear el motor y en `restart()` (con `lastStats` reiniciado), para que el HUD muestre LONGITUD 3 en el overlay de inicio.
- En fase `ready` se dibujan la serpiente inicial y la primera fruta, sin moverse.

Paleta del canvas (glow con `ctx.shadowBlur` y `ctx.shadowColor` del elemento, que se restablece a 0 tras cada elemento):

| Elemento                | Color                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| Fondo                   | `#000`                                                                        |
| Rejilla                 | líneas de 1 px `rgba(0,255,136,0.06)`                                         |
| Borde del tablero       | `--green` `#00ff88` al 40 %, 2 px                                             |
| Cuerpo                  | `--green` `#00ff88`, casillas de 18×18 con 1 px de margen, `shadowBlur = 10`  |
| Cabeza                  | `#b3ffd9`, con dos ojos `#000` de 3×3 px orientados según `dir`               |
| Frutas                  | colores propios de cada matriz de `fruits.ts`, `shadowBlur = 8` con su `glow` |
| Serpiente en `gameover` | `--magenta` `#ff006e`, con glow                                               |

## Correspondencia de archivos

| Origen                                         | Destino                                                 | Cambio                                               |
| ---------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------- |
| —                                              | `games/types.ts`                                        | Cambia: `length?` en `GameStats`                     |
| —                                              | `games/registry.ts`                                     | Cambia: `side` con `"length"` y entrada `serpentina` |
| —                                              | `components/game-player.tsx`                            | Cambia: marcador LONGITUD en el HUD                  |
| idea de `snake-assets/fruits.png` (sin copiar) | `games/serpentina/fruits.ts`                            | Nuevo: 6 frutas pixel art originales                 |
| —                                              | `games/serpentina/engine.ts`                            | Nuevo                                                |
| —                                              | `supabase/migrations/<version>_activate_serpentina.sql` | Nuevo                                                |
| —                                              | `lib/data.ts`                                           | Cambia: `long` y `playable` de SERPENTINA            |

- `games/serpentina/engine.ts` exporta `createSerpentina: CreateGame`.
- Teclado: `keydown` en `window`. Se ignoran los eventos cuyo destino es un `input` o `textarea`. Solo en fase `playing`: `ArrowUp`/`KeyW`, `ArrowDown`/`KeyS`, `ArrowLeft`/`KeyA` y `ArrowRight`/`KeyD` encolan un giro. Solo se llama a `preventDefault` en las flechas.
- El motor no usa `Space`, así que el `Space` que empieza la partida no tiene efecto de juego. El motor no gestiona `P` ni `Escape`.
- `pause()` y `restart()` vacían `queue`. `resume()` reinicia `lastTime` y `stepAcc`.
- `restart()` vuelve a la serpiente inicial, `eaten = 0`, `score = 0`, `level = 1`, fruta nueva y fase `ready`.
- `destroy()` cancela el `requestAnimationFrame` y quita el listener.
- `references/source-assets/snake-assets/` no se copia a `public/` ni se importa: el juego no tiene assets binarios.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de tocar `GamePlayer` se carga `/frontend-design`, como pide `CLAUDE.md`. Antes de usar cualquier API de Next.js se consulta `node_modules/next/dist/docs/`.

1. **Marcador LONGITUD.** Añadir `length?` a `GameStats` y `"length"` a `EngineEntry.side`. Con `/frontend-design`, añadir en `GamePlayer` la rama LONGITUD del HUD según la tabla del modelo de datos. Prueba: `npm run build` pasa y ASTEROIDES, BLOQUES y BLOQUE BUSTER muestran el mismo HUD que antes.
2. **Frutas.** Crear `games/serpentina/fruits.ts` con `Fruit`, `FRUIT_SIZE` y las 6 matrices originales de 10×10 con su paleta. Prueba: `npm run build` pasa.
3. **Lógica del motor.** Crear `games/serpentina/engine.ts` con `createSerpentina`: constantes, estado, fases, cola de giros, paso con acumulador, choques, comer, niveles, fruta nueva, bucle con `requestAnimationFrame`, teclado y los métodos de `GameInstance`. Llamar a `onStats` y `onGameOver`. Dibujo provisional (casillas planas, fruta como cuadrado). Registrar `serpentina` en `ENGINES` con su leyenda y `side: "length"`. Prueba: `/juegos/serpentina/jugar` se juega con flechas y WASD, y el modal dice ESTE JUEGO AÚN NO GUARDA PUNTUACIONES porque la fila sigue con `playable = false`.
4. **Dibujo neón.** Sustituir el dibujo provisional por la rejilla, el borde, la serpiente con glow, la cabeza con ojos, las frutas pixel art de `FRUITS` y la serpiente magenta en `gameover`. Prueba: el juego se ve con los colores de la tabla y las 6 frutas aparecen al ir comiendo.
5. **Catálogo.** Comprobar con `execute_sql` que `select count(*) from scores where game_id = 'serpentina'` da 0. Aplicar la migración con `apply_migration` y guardar el archivo con la versión de `list_migrations`. Cambiar `long` y `playable` en `GAMES`. Reiniciar `next dev` para que se renueve el catálogo cacheado. Prueba: el modal de FIN de SERPENTINA muestra GUARDAR PUNTUACIÓN y guardar inserta la fila.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin `.env.local`.
- [ ] Existen `games/serpentina/fruits.ts`, `games/serpentina/engine.ts` y la migración `activate_serpentina`, que coincide con `list_migrations`.
- [ ] Ningún archivo de `games/` usa `document.getElementById` ni variables de módulo mutables.
- [ ] Ningún archivo del proyecto fuera de `references/` referencia `fruits.png`, `sprites.js` ni `SPRITE_ATLAS`, y `public/` no contiene `fruits.png`.
- [ ] `/juegos/serpentina/jugar` carga sin errores ni avisos de hidratación en la consola.

**Plataforma**

- [ ] ASTEROIDES, BLOQUES y BLOQUE BUSTER se ven y se juegan igual que antes, con VIDAS o LÍNEAS en el HUD.
- [ ] Los 4 juegos simulados que quedan siguen mostrando la simulación actual.

**Catálogo**

- [ ] `games` tiene 8 filas y `serpentina`, `bloque-buster`, `bloques` y `asteroides` tienen `playable = true`.
- [ ] La fila `serpentina` de `games` coincide campo a campo con la entrada de `GAMES` y conserva `sort_order = 3`.
- [ ] La biblioteca, el inicio, el Salón y la ficha muestran SERPENTINA en la 3.ª posición con `cover-snake` y el `long` nuevo.

**Juego**

- [ ] Al entrar se ve el overlay `▸ PULSA ESPACIO PARA EMPEZAR` con `← → ↑ ↓ / WASD  MOVER` y `P / ESC  PAUSA`, y nada se mueve hasta pulsar `Space`.
- [ ] El HUD empieza con puntuación 0, LONGITUD 3 y nivel 01.
- [ ] La serpiente empieza centrada, con 3 casillas, avanzando hacia la derecha a 8 casillas/s.
- [ ] Las flechas y WASD giran la serpiente. Pulsar la dirección opuesta a la actual no hace nada.
- [ ] Dos giros rápidos seguidos (p. ej. `↑` y `←` dentro del mismo paso) se ejecutan los dos, en pasos consecutivos, sin que la serpiente se muerda.
- [ ] Comer una fruta suma `10 × nivel` puntos, sube LONGITUD en 1 y hace aparecer otra fruta en una casilla libre.
- [ ] Tras 5 frutas el nivel del HUD pasa a 02 y la serpiente va más rápido. La velocidad deja de subir a partir del nivel 13.
- [ ] Las frutas que aparecen son las 6 pixel art de `fruits.ts`, elegidas al azar.
- [ ] Chocar con un muro o con la propia cola pinta la serpiente de magenta y abre FIN DEL JUEGO con la puntuación del HUD.
- [ ] Avanzar hacia la casilla que deja la cola en ese mismo paso no termina la partida.
- [ ] Fondo, rejilla, serpiente con glow, cabeza con ojos y frutas usan los colores de la tabla.
- [ ] Mientras se juega, las flechas no hacen scroll de la página.
- [ ] El canvas llena `.crt-screen` sin deformarse a 1440 px y a 390 px de ancho.

**Pausa, fin y guardado**

- [ ] PAUSA, `P` y `Escape` congelan la serpiente y muestran EN PAUSA. Al reanudar sigue donde estaba, sin dar pasos de golpe.
- [ ] Un giro pulsado justo antes de pausar no se aplica al reanudar.
- [ ] Ocultar la pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón, `Space` no vuelve a activar el botón.
- [ ] FIN abre el modal con la puntuación actual y el juego queda detenido detrás.
- [ ] En el modal se pueden escribir las iniciales, incluidas `W`, `A`, `S`, `D` y espacios, sin que la serpiente reaccione.
- [ ] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'serpentina'`, y aparece en la ficha `/juegos/serpentina` y en la pestaña SERPENTINA del Salón sin reiniciar el servidor.
- [ ] Con la publishable key, insertar en `scores` para `serpentina` funciona (comprobado con `curl` o `execute_sql`; la fila de prueba se borra).
- [ ] Sin `.env.local`, SERPENTINA se juega y el modal no muestra GUARDAR.
- [ ] JUGAR DE NUEVO deja puntuación 0, LONGITUD 3, nivel 01, la serpiente inicial y el overlay de inicio.
- [ ] SALIR y VOLVER AL VAULT detienen el bucle: tras navegar no quedan listeners de teclado del juego ni `requestAnimationFrame` activos.

## Decisiones

- **Sí:** activar la entrada SERPENTINA existente (id, título, `short`, `cover-snake`, cat, color, `best`, `plays` y `sort_order`). Lo eligió el usuario.
- **No:** añadir una 9.ª entrada. Habría dos juegos de serpiente en el catálogo.
- **Sí:** un `update` sin cambio de id. `serpentina` no tiene `scores` y la ruta no cambia.
- **Sí:** reescribir el `long` para describir las reglas reales y la fruta. El actual habla de «núcleos magenta». Lo eligió el usuario.
- **No:** usar `fruits.png` ni las coordenadas de `sprites.js`. Es arte del juego de serpiente de Google y la norma del proyecto prohíbe copiar arte de juegos comerciales.
- **Sí:** 6 frutas pixel art originales en matrices de 10×10 dentro de `fruits.ts`. Conservan la idea de variedad sin assets binarios ni carga de imágenes. Lo eligió el usuario.
- **No:** 3 o 10 frutas. El usuario eligió 6.
- **No:** reutilizar las coordenadas de `sprites.js` aunque se dibujara otra imagen. Además, el atlas está desalineado: `banana` (x=34) recorta la primera fruta, `orange` (x=186) recorta el plátano, y así con el resto.
- **Sí:** reglas clásicas: los muros y la cola matan, `10 × nivel` por fruta, nivel cada 5 frutas y velocidad `min(20, 7 + nivel)`. Lo eligió el usuario.
- **No:** frutas con distinto valor ni fruta bonus. El usuario no lo eligió.
- **No:** velocidad constante. Con ranking, la dificultad tiene que crecer.
- **Sí:** llenar el tablero también termina la partida (con `onGameOver`). Es inalcanzable en la práctica y evita un estado sin casilla para la fruta.
- **Sí:** flechas y WASD a la vez, con una cola de 2 giros. Los giros rápidos no se pierden y no se puede dar media vuelta en un mismo paso. Lo eligió el usuario.
- **Sí:** el motor no usa `Space`. El inicio de `GamePlayer` no choca con ninguna acción de juego.
- **Sí:** marcador LONGITUD con `side: "length"` y `length?` en `GameStats`. Lo eligió el usuario. Es el mismo mecanismo que `lines` en SPEC 07.
- **No:** VIDAS con 1 `♥` ni ocultar el marcador. El usuario eligió LONGITUD.
- **Sí:** aspecto neón del tema con glow. Encaja con el CRT de Arcade Vault. Lo eligió el usuario.
- **No:** botón ESTILO. Con un solo aspecto no hace falta `skins`.
- **Sí:** sin sonido. Lo eligió el usuario.
- **Sí:** canvas de 800×600 con casillas de 20 px (40×30). Es 4:3 como `.crt-screen` y no necesita generalizar el tamaño del canvas.
- **Sí:** paso de la serpiente con acumulador sobre `dt`, sin `setInterval`. Se congela con la pausa del bucle y no da saltos al reanudar.
- **Sí:** la serpiente se pinta de magenta al morir, sin animación ni fase extra. El modal de la plataforma aparece enseguida.
- **Sí:** `onStats` también al crear y al reiniciar el motor. Así el HUD muestra LONGITUD 3 antes de empezar.

## Riesgos

| Riesgo                                                                                         | Mitigación                                                                                           |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Dos giros rápidos dentro del mismo paso provocan una media vuelta y la serpiente se muerde.    | Cola de 2 giros validada contra la última dirección encolada. Criterio específico.                   |
| Se cuela arte de un juego comercial (`fruits.png`) en `public/` o en el código.                | Frutas propias en `fruits.ts`. Criterio que comprueba que nada fuera de `references/` lo referencia. |
| Las teclas WASD mueven la serpiente mientras se escriben las iniciales.                        | El motor solo escucha en `playing` e ignora eventos de `input` y `textarea`.                         |
| Un `dt` grande al reanudar da varios pasos de golpe.                                           | `resume()` reinicia `lastTime` y `stepAcc`, y el tope de `dt` es 0,05 s.                             |
| `onStats` en cada frame provoca renders constantes.                                            | Solo se llama cuando cambian puntuación, nivel o longitud.                                           |
| El HUD muestra LONGITUD 0 en el overlay de inicio.                                             | El motor emite `onStats` al crearse y en `restart()`, después del `setStats(START)` de `GamePlayer`. |
| El catálogo cacheado con `"use cache"` sigue con `playable = false` tras aplicar la migración. | Reiniciar `next dev` en el paso 5. En producción, el siguiente build lo regenera.                    |
| `GAMES` y la tabla `games` divergen.                                                           | Se cambian en el mismo paso. Criterio de igualdad campo a campo.                                     |
| En desarrollo, Strict Mode monta el efecto dos veces y hay dos bucles.                         | `destroy()` cancela el `requestAnimationFrame` y quita el listener en la limpieza del efecto.        |
| El glow se filtra a otros elementos.                                                           | `shadowBlur` vuelve a 0 después de cada elemento.                                                    |

## Lo que **no** está en esta spec

- `fruits.png`, `sprites.js` y cualquier arte de juegos comerciales.
- Frutas con valor distinto, fruta bonus y power-ups.
- Wrap en los muros, obstáculos y laberintos.
- Botón ESTILO y estilos alternativos.
- Sonido.
- Portada nueva para SERPENTINA.
- Controles táctiles y escalado por `devicePixelRatio`.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
