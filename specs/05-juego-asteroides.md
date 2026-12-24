# SPEC 05 — Juego real ASTEROIDES

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-23
> **Objetivo:** Portar a TypeScript el Asteroids de `references/started-games/02-asteroids/` como el juego ASTEROIDES (que sustituye a ROCAS en el catálogo) y hacer que `/juegos/asteroides/jugar` lo ejecute dentro del CRT, con el HUD, la pausa y el modal de fin de la plataforma.

## Alcance

**Incluye:**

- La entrada ROCAS de `lib/data.ts` pasa a ser ASTEROIDES: id `asteroides`, título `ASTEROIDES` y textos `short`/`long` nuevos. Se mantienen categoría, portada, color, `best` y `plays`.
- Motor del juego portado a TypeScript en `games/asteroides/`, sin variables globales ni `document.getElementById`.
- Las reglas del original sin cambios: física, 3 vidas, invencibilidad al reaparecer, puntos 20/50/100, niveles con `3 + nivel` asteroides y power-up de disparo triple.
- Contrato común de motor (`games/types.ts`) y registro `id → createGame` (`games/registry.ts`), para que Tetris y Arkanoid se añadan igual más adelante.
- `GamePlayer` usa el motor si `game.id` está en el registro. Si no, mantiene la simulación actual.
- Canvas con resolución interna fija de 800×600, escalado por CSS para llenar `.crt-screen` (que ya es 4:3).
- HUD de React con los datos reales: puntuación, vidas y nivel.
- Overlay inicial `▸ PULSA ESPACIO PARA EMPEZAR` con los controles. También aparece tras JUGAR DE NUEVO.
- Pausa con el botón PAUSA/REANUDAR y con las teclas `P` y `Escape`. Overlay EN PAUSA existente.
- Auto-pausa cuando la pestaña se oculta (`visibilitychange`).
- FIN detiene el juego y abre el modal FIN DEL JUEGO con la puntuación actual.
- Perder la última vida abre el mismo modal con la puntuación final.
- Las flechas y la barra espaciadora no hacen scroll de la página mientras se juega.
- Colores neón del tema en lugar del blanco sobre negro original, con glow.
- Indicador del disparo triple (`3x  4.2s`) dibujado en el canvas, arriba a la izquierda, en magenta.

**Fuera de alcance (para futuras specs):**

- Guardar puntuaciones (Supabase, `localStorage` o Salón de la Fama). GUARDAR PUNTUACIÓN sigue mostrando solo el toast.
- Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`).
- Redirección de `/juegos/rocas` a `/juegos/asteroides`.
- Portada nueva: se reutiliza la clase `cover-rocas`.
- Controles táctiles y WASD.
- Sonido.
- OVNIs u otras mecánicas nuevas.
- Escalado por `devicePixelRatio`.
- Framework de tests.

## Modelo de datos

Entrada del catálogo en `lib/data.ts` (sustituye a la de ROCAS, en la misma posición):

```ts
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Rota, dispara y parte asteroides en gravedad cero.",
  long: "Tu nave triangular flota en el vacío absoluto. Rota, propulsa y dispara para partir las rocas en fragmentos cada vez más pequeños. Tienes tres vidas y, si atrapas el cristal 3x, cinco segundos de disparo triple.",
  cat: "SHOOTER",
  cover: "cover-rocas",
  color: "yellow",
  best: 41200,
  plays: "15.6K",
}
```

Contrato de motor:

```ts
// games/types.ts
export type GameStats = { score: number; lives: number; level: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // al cambiar puntuación, vidas o nivel
  onGameOver: (finalScore: number) => void; // al perder la última vida
};

export type GameInstance = {
  start: () => void; // de "ready" a "playing"
  pause: () => void;
  resume: () => void;
  restart: () => void; // estado inicial y vuelve a "ready"
  destroy: () => void; // cancela el requestAnimationFrame y quita los listeners
};

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameInstance;
```

```ts
// games/registry.ts
export const ENGINES: Partial<Record<string, CreateGame>> = {
  asteroides: createAsteroides,
};
```

Estado interno del motor (`games/asteroides/engine.ts`), equivalente a los globales del original:

```ts
type Phase = "ready" | "playing" | "dead" | "paused" | "gameover";
// ship, bullets, asteroids, particles, powerUps, score, lives, level,
// deadTimer, powerUpSpawned, killsSinceSpawn: cerrados dentro de createAsteroides.
```

Convenciones:

- Coordenadas lógicas en un espacio de 800×600, origen arriba a la izquierda, con wrap toroidal.
- Velocidades en px/s y `dt` en segundos, con tope de 0,05 s como el original.
- Constantes del original sin cambios: `RADII`, `SPEEDS`, `POINTS`, `POWERUP_*`, `TRIPLE_SPREAD`.
- Las entidades reciben el `ctx` en `draw(ctx)` y la nave recibe el estado de teclas en `update(dt, keys)`.

Paleta del canvas (valores de `app/globals.css`):

| Elemento             | Color                 |
| -------------------- | --------------------- |
| Fondo                | `#000`                |
| Nave                 | `--yellow` `#f5ff00`  |
| Llama del propulsor  | `--magenta` `#ff006e` |
| Asteroides           | `--cyan` `#00f5ff`    |
| Balas                | `--ink` `#e6e9ff`     |
| Partículas           | `--yellow`, con alfa  |
| Power-up e indicador | `--magenta` `#ff006e` |

El glow se hace con `ctx.shadowBlur` y `ctx.shadowColor` del mismo color.

## Correspondencia de archivos

| Origen                                        | Destino                        | Cambio                       |
| --------------------------------------------- | ------------------------------ | ---------------------------- |
| —                                             | `lib/data.ts`                  | Cambia: ROCAS → ASTEROIDES   |
| —                                             | `games/types.ts`               | Nuevo                        |
| —                                             | `games/registry.ts`            | Nuevo                        |
| `game.js` (clases y utilidades)               | `games/asteroides/entities.ts` | Nuevo                        |
| `game.js` (estado, update, draw, loop, input) | `games/asteroides/engine.ts`   | Nuevo                        |
| —                                             | `components/game-player.tsx`   | Cambia                       |
| —                                             | `app/globals.css`              | Cambia: regla `.game-canvas` |

- `games/asteroides/engine.ts` exporta `createAsteroides: CreateGame`.
- El motor escucha `keydown`/`keyup` en `window` solo en fase `playing` o `dead`. Ignora los eventos cuyo destino es un `input` o `textarea` y solo llama a `preventDefault` en flechas y `Space`.
- `drawHUD` y el overlay GAME OVER del original no se portan. Solo se conserva el indicador `3x`.
- `GamePlayer` crea la instancia en un `useEffect` con un `ref` al canvas y llama a `destroy()` en la limpieza.
- `GamePlayer` gestiona `Space` en fase `ready` y `P`/`Escape` para la pausa.
- `index.html`, `favicon.svg` y los `.md` de la referencia no se portan.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de tocar `GamePlayer` se carga `/frontend-design`, como pide `CLAUDE.md`.

1. **Catálogo.** Sustituir en `lib/data.ts` la entrada ROCAS por la de ASTEROIDES del modelo de datos. Prueba: la biblioteca muestra ASTEROIDES en la misma posición, `/juegos/asteroides` carga y `/juegos/rocas` devuelve la 404.
2. **Contrato y registro.** Crear `games/types.ts` con los tipos del modelo y `games/registry.ts` con `ENGINES` vacío. Prueba: `npm run lint` y `npm run build` pasan.
3. **Entidades.** Portar a `games/asteroides/entities.ts` las utilidades (`wrap`, `dist`, `rand`, `randInt`), las constantes y las clases `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle`, tipadas y con `draw(ctx)`. Aún sin colores neón. Prueba: `npm run build` pasa.
4. **Motor.** Crear `games/asteroides/engine.ts` con `createAsteroides`: estado, `update`, `draw`, bucle con `requestAnimationFrame`, input y los métodos de `GameInstance`. Llamar a `onStats` al cambiar puntuación, vidas o nivel, y a `onGameOver` al perder. Registrar `asteroides` en `ENGINES`. Prueba: `npm run build` pasa y las otras rutas no cambian.
5. **Conectar `GamePlayer`.** Si `ENGINES[game.id]` existe, renderizar un `<canvas width={800} height={600} className="game-canvas">` dentro de `.crt-screen` en lugar de `.game-arena`, y no arrancar el intervalo de simulación. Conectar el HUD a `onStats` (vidas con `♥`, `—` en 0) y abrir el modal con `onGameOver`. JUGAR DE NUEVO llama a `restart()`. Añadir `.game-canvas` en `globals.css` (`display: block; width: 100%; height: 100%`). Prueba: en `/juegos/asteroides/jugar` se juega con flechas y espacio, y otro juego sigue con la simulación.
6. **Inicio, pausa y FIN.** Overlay `▸ PULSA ESPACIO PARA EMPEZAR` con los controles en fase `ready`, con el estilo de EN PAUSA. `Space` llama a `start()`. PAUSA, `P` y `Escape` alternan `pause()`/`resume()`. `visibilitychange` pausa si se está jugando. FIN llama a `pause()` y abre el modal. Los botones del HUD pierden el foco tras el clic. Prueba: los cinco casos funcionan y la página no hace scroll.
7. **Estilo neón.** Aplicar la paleta y el glow a todas las entidades y dibujar el indicador `3x` en magenta. Prueba: el juego se ve con los colores de la tabla.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Existen `games/types.ts`, `games/registry.ts`, `games/asteroides/entities.ts` y `games/asteroides/engine.ts`.
- [ ] Ningún archivo de `games/` usa `document.getElementById` ni variables de módulo mutables.
- [ ] `/juegos/asteroides/jugar` carga sin errores ni avisos de hidratación en la consola.
- [ ] Los otros 7 juegos siguen mostrando la simulación actual sin cambios.

**Catálogo**

- [ ] La biblioteca, el Salón de la Fama y la ficha muestran ASTEROIDES en lugar de ROCAS, con la portada `cover-rocas`.
- [ ] La ficha `/juegos/asteroides` muestra los textos nuevos y no menciona OVNIs.
- [ ] `/juegos/rocas` y `/juegos/rocas/jugar` devuelven la 404.
- [ ] No queda ninguna referencia a `rocas` en `lib/`, `components/`, `app/` ni `games/`, salvo la clase CSS `cover-rocas`.

**Juego**

- [ ] Al entrar se ve el overlay `▸ PULSA ESPACIO PARA EMPEZAR` y el juego no avanza hasta pulsar `Space`.
- [ ] `←`/`→` rotan, `↑` propulsa y `Space` dispara.
- [ ] Destruir un asteroide grande, mediano y pequeño suma 20, 50 y 100 puntos en el HUD.
- [ ] Un asteroide grande se parte en dos medianos y un mediano en dos pequeños.
- [ ] Al vaciar la pantalla, el nivel del HUD sube en 1 y aparecen `3 + nivel` asteroides grandes.
- [ ] Chocar resta una vida en el HUD y la nave reaparece parpadeando y sin recibir daño durante 3 s.
- [ ] Recoger el power-up activa el disparo triple 5 s y se ve `3x` en magenta arriba a la izquierda del canvas.
- [ ] Mientras se juega, las flechas y `Space` no hacen scroll de la página.
- [ ] El canvas llena `.crt-screen` sin deformarse a 1440 px y a 390 px de ancho.
- [ ] Nave, asteroides, balas, partículas y power-up usan los colores de la paleta con glow.

**Pausa y fin**

- [ ] PAUSA, `P` y `Escape` congelan el juego y muestran EN PAUSA; repetirlo lo reanuda sin salto de posición.
- [ ] Ocultar la pestaña durante la partida la deja en pausa al volver.
- [ ] Tras pulsar PAUSA con el ratón, `Space` no vuelve a activar el botón.
- [ ] Perder la última vida abre FIN DEL JUEGO con la puntuación final del HUD.
- [ ] FIN abre el modal con la puntuación actual y el juego queda detenido detrás.
- [ ] En el modal se pueden escribir las iniciales, incluidos espacios, sin que el juego reaccione.
- [ ] JUGAR DE NUEVO deja puntuación 0, 3 vidas, nivel 01 y el overlay de inicio.
- [ ] SALIR y VOLVER AL VAULT detienen el bucle: tras navegar, no quedan listeners de teclado del juego ni `requestAnimationFrame` activos.

## Decisiones

- **Sí:** el juego se llama ASTEROIDES y sustituye a la entrada ROCAS, con id `asteroides`. Lo aclaró el usuario tras una primera versión que conservaba el nombre ROCAS.
- **No:** añadir ASTEROIDES como 9.º juego y dejar ROCAS con la simulación. Habría dos juegos de asteroides en el catálogo.
- **Sí:** reescribir `short` y `long` para describir el juego real, sin OVNIs. Lo eligió el usuario.
- **Sí:** mantener categoría, color, `best`, `plays` y la portada `cover-rocas`. Solo cambia la identidad del juego, no su aspecto en la biblioteca.
- **No:** renombrar la clase CSS `cover-rocas`. Es un detalle interno y no se ve.
- **No:** redirigir `/juegos/rocas`. La app no está publicada y no hay enlaces externos que proteger. Lo eligió el usuario.
- **Sí:** portar a TypeScript con `createGame(canvas, callbacks)`. Sin globales, con limpieza al desmontar y comunicación con React. Lo eligió el usuario.
- **No:** `iframe` con el JS original en `public/`. El HUD, la pausa y el modal no sabrían nada del juego.
- **No:** cargar `game.js` con `next/script`. Sus globales chocan con la navegación del App Router.
- **Sí:** `games/` con un registro `id → createGame`. Tetris y Arkanoid se añaden sin tocar `GamePlayer`. Lo eligió el usuario.
- **No:** `if (game.id === "asteroides")` en `GamePlayer` ni un componente propio con HUD y modal duplicados.
- **Sí:** el HUD de React muestra los datos y el canvas no dibuja HUD ni GAME OVER. Una sola fuente visual, la de la plataforma. Lo eligió el usuario.
- **Sí:** indicador `3x` dentro del canvas. No requiere otro callback ni CSS en el HUD. Lo eligió el usuario.
- **Sí:** colores neón del tema con glow. Encaja con el CRT de Arcade Vault. Lo eligió el usuario.
- **No:** copia exacta del blanco sobre negro original.
- **Sí:** reglas del original sin cambios, power-up incluido. Lo eligió el usuario.
- **Sí:** overlay PULSA ESPACIO al empezar y tras JUGAR DE NUEVO. El jugador no pierde vidas antes de poner las manos en el teclado. Lo eligió el usuario.
- **Sí:** pausa con `P` y `Escape`, y auto-pausa al ocultar la pestaña. Lo eligió el usuario.
- **Sí:** FIN detiene el juego y abre el modal con la puntuación actual. Lo eligió el usuario.
- **Sí:** el modal no guarda nada, igual que hoy. Guardar puntuaciones necesita tablas y posiblemente Auth, y va en su propia spec. Lo eligió el usuario.
- **Sí:** resolución interna fija 800×600 escalada por CSS. `.crt-screen` ya es 4:3 y las coordenadas del original no cambian. Lo eligió el usuario.
- **No:** escalado por `devicePixelRatio`. Los trazos vectoriales se ven suficientemente bien y añade complejidad.
- **No:** WASD ni controles táctiles. El usuario no los eligió; los táctiles van en otra spec.
- **Sí:** el motor gestiona flechas y `Space` de juego; `GamePlayer` gestiona `Space` en `ready`, `P` y `Escape`. La pausa ya es estado de React.

## Riesgos

| Riesgo                                                                                                                                                                                                                                         | Mitigación                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Los rankings falsos se generan con `game.id.length` como semilla (`game-detail.tsx`, `hall-of-fame.tsx`). Al pasar de `rocas` (5) a `asteroides` (10), los nombres y puntuaciones de su ranking cambian y deja de compartir ranking con CAÍDA. | Se acepta: son datos falsos (ver SPEC 01). No se toca la semilla.                                              |
| En desarrollo, Strict Mode monta el efecto dos veces y podría haber dos bucles.                                                                                                                                                                | `destroy()` cancela el `requestAnimationFrame` y quita los listeners; la limpieza del efecto lo llama siempre. |
| Listeners de teclado o el bucle siguen vivos tras navegar.                                                                                                                                                                                     | `destroy()` en la limpieza del efecto. Criterio de aceptación específico.                                      |
| `Space` activa el último botón con foco (PAUSA, FIN) en vez de disparar.                                                                                                                                                                       | `preventDefault` en `keydown` de `Space` mientras se juega y `blur()` de los botones del HUD tras el clic.     |
| El motor captura teclas mientras se escriben las iniciales del modal.                                                                                                                                                                          | El motor solo escucha en `playing`/`dead` e ignora eventos de `input` y `textarea`.                            |
| Un `dt` enorme al reanudar hace saltar las entidades.                                                                                                                                                                                          | Al reanudar se reinicia `lastTime` y se mantiene el tope de 0,05 s.                                            |
| `onStats` en cada frame provocaría renders de React constantes.                                                                                                                                                                                | Solo se llama cuando cambia puntuación, vidas o nivel.                                                         |
| Los pseudo-elementos de `.crt-screen` (scanlines y viñeta) podrían quedar debajo del canvas.                                                                                                                                                   | Comprobarlo en el paso 5; si pasa, dar `z-index` al canvas por debajo de `::after`.                            |

## Lo que **no** está en esta spec

- Guardar puntuaciones o conectarlas al Salón de la Fama.
- Tetris y Arkanoid.
- Redirección de `/juegos/rocas` y portada nueva.
- Controles táctiles, WASD y sonido.
- OVNIs u otras mecánicas nuevas.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
