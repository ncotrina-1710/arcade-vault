# Checklist de una spec de juego real

Patrón destilado de SPEC 05 (ASTEROIDES) y SPEC 06 (leaderboard). Cada punto debe aparecer en la spec generada, en la sección que corresponda (alcance, modelo de datos, correspondencia de archivos, plan, criterios, decisiones o riesgos). Omite los que no apliquen al juego.

## Motor (`games/<id>/`)

- `games/<id>/engine.ts` exporta `create<Nombre>: CreateGame` (contrato de `games/types.ts`). Si el original es grande, separar clases y constantes en `entities.ts` (u otros archivos del mismo directorio).
- Sin variables de módulo mutables ni `document.getElementById`: todo el estado vive cerrado dentro de `create<Nombre>`. Las constantes sí pueden ser de módulo.
- Fases internas explícitas, p. ej. `type Phase = "ready" | "playing" | "paused" | "gameover"` (más las propias del juego, como `"dead"` o `"clearing"`).
- Bucle con `requestAnimationFrame`, `dt` en segundos con tope de 0,05 s. Al reanudar se reinicia `lastTime` para que no haya salto.
- Si el original usa intervalos de caída o timers (p. ej. `dropInterval` en ms), convertirlos a acumuladores sobre `dt`, no a `setInterval`.
- Input en `window` solo en las fases de juego. Ignorar eventos cuyo destino sea `input` o `textarea`. `preventDefault` solo en las teclas del juego (flechas, `Space`…).
- El motor **no** gestiona `P`, `Escape` ni el `Space` de inicio: los gestiona `GamePlayer`. Si el original pausa con `P`, se quita del motor.
- Ojo con el `Space` de inicio: el mismo `keydown` que llama a `start()` no debe ejecutar la acción de juego de `Space` (p. ej. un hard drop). Documentar cómo se evita (fase comprobada antes de procesar, ignorar `e.repeat`, o tecla de inicio distinta).
- `onStats({ score, lives, level })` solo cuando cambia alguno de los tres, nunca en cada frame.
- `onGameOver(finalScore)` al terminar la partida.
- `start()` (ready → playing), `pause()`, `resume()`, `restart()` (estado inicial y vuelve a `ready`), `destroy()` (cancela el RAF, quita listeners, para audio).
- No se portan el HUD ni el overlay de GAME OVER/PAUSA del original: los pone la plataforma. Los indicadores que no caben en `GameStats` (siguiente pieza, power-ups, temporizadores) se dibujan en el canvas o se justifica otro mecanismo.
- Colores de la paleta de `app/globals.css` (`--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green`, `--ink #e6e9ff`), fondo `#000`, glow con `ctx.shadowBlur`/`ctx.shadowColor`. Tabla elemento → color en el modelo de datos.
- Resolución interna fija del canvas (la del original si es razonable), escalada por CSS. Sin `devicePixelRatio` salvo que se pida.
- Entrada por ratón (si la hay): convertir coordenadas de cliente a coordenadas lógicas con `getBoundingClientRect()` y la escala del canvas.

## Registro

- Entrada `<id>: ...` en `games/registry.ts`. `GamePlayer` no se toca para cada juego más allá de lo que pida la generalización.

## Plataforma (`components/game-player.tsx`)

Comprobar estas brechas. Si existen y ninguna spec anterior las resolvió, la spec añade un **paso de generalización** antes del motor:

- **Leyenda de controles fija** (`CONTROLS` de asteroides en `GamePlayer`). Pasar a metadatos del registro.
- **Canvas fijo `width={800} height={600}`**. Tomar `width`/`height` del registro y encajar el canvas en `.crt-screen` (4:3) sin deformar: `aspect-ratio` + centrado (letterbox) si la proporción no es 4:3.
- **HUD con VIDAS siempre visible**. Ocultarlo si el juego no tiene vidas (`hasLives: false`), o mostrar otro marcador si se amplía `GameStats`.
- **Tecla de inicio fija (`Space`)**. Configurable si el juego usa `Space`.

Forma recomendada del registro generalizado (proponer, no imponer):

```ts
// games/registry.ts
export type EngineEntry = {
  create: CreateGame;
  width: number; // resolución interna del canvas
  height: number;
  controls: readonly (readonly [keys: string, action: string])[]; // leyenda del overlay de inicio
  hasLives?: boolean; // false oculta VIDAS en el HUD (por defecto true)
};
export const ENGINES: Partial<Record<string, EngineEntry>> = { ... };
```

Criterio obligatorio del paso: ASTEROIDES se ve y se juega igual que antes y los juegos simulados siguen con la simulación.

## Catálogo (`lib/data.ts` + tabla `games`)

- **Sustituir** una entrada simulada (como ROCAS → ASTEROIDES) o **añadir** una nueva: decisión del usuario.
- Entrada de `GAMES` completa en el modelo de datos (`id`, `title`, `short`, `long`, `cat`, `cover`, `color`, `best`, `plays`, `playable: true`).
- Migración `supabase/migrations/<version>_<slug>.sql` aplicada con `apply_migration` del MCP; el archivo lleva la versión que muestre `list_migrations`.
  - Añadir: `insert into public.games (...) values (...)` con el siguiente `sort_order` libre.
  - Sustituir: `update public.games set id = ..., title = ..., ..., playable = true where id = '<viejo>'` conservando `sort_order`. Si el id cambia y hay `scores` del viejo, decidir antes (la FK es `on delete cascade`; un `update` del id falla por la FK si hay filas). Lo más simple: comprobar que no hay `scores` del id viejo y, si los hay, preguntar.
- `GAMES` y `games` coinciden al terminar (criterio de aceptación).
- Regenerar `lib/supabase/database.types.ts` solo si cambia el esquema (no por cambiar filas).
- Portada: reutilizar una clase `cover-*` o crear una nueva en `app/globals.css` (con `/frontend-design`).
- Sustituir: ninguna referencia al id viejo en `lib/`, `components/`, `app/` ni `games/` (salvo la clase CSS si se reutiliza). La ruta vieja devuelve 404; sin redirección salvo que se pida.

## Leaderboard

No hay código nuevo: `canSave = game.playable && getSupabaseEnv() !== null` (en `app/juegos/[id]/jugar/page.tsx`), la Server Action `saveScore` y la RLS de `scores` ya lo cubren. La spec solo añade criterios:

- El modal FIN DEL JUEGO del juego muestra el input relleno y GUARDAR PUNTUACIÓN.
- Guardar inserta en `scores` con `game_id = '<id>'` y la puntuación final; aparece en la ficha `/juegos/<id>` y en su pestaña del Salón sin reiniciar el servidor.
- Con la publishable key, insertar en `scores` para `<id>` funciona (comprobar con `curl` o `execute_sql`, y borrar la fila de prueba).
- Sin `.env.local`, el juego se juega y el modal no muestra GUARDAR.

## Assets (si los hay)

- Imágenes y sonidos a `public/games/<id>/`, cargados por el motor con rutas absolutas (`/games/<id>/...`).
- La partida no empieza hasta que los assets necesarios estén cargados (o se dibuja un placeholder).
- `pause()` y `destroy()` paran el audio. Sonido opcional y fuera de alcance si el usuario no lo elige.
- Spritesheets en `.js` del original pasan a `.ts` tipados dentro de `games/<id>/`.

## Criterios de aceptación estándar

- `npm run lint` y `npm run build` sin errores, con y sin `.env.local`.
- Existen los archivos de `games/<id>/` y el registro; ninguno usa `document.getElementById` ni variables de módulo mutables.
- `/juegos/<id>/jugar` carga sin errores ni avisos de hidratación.
- Overlay de inicio con la leyenda de controles del juego; no avanza hasta pulsar la tecla de inicio.
- Reglas y puntuación del original (o las acordadas) comprobables en el HUD.
- `P`, `Escape` y el botón PAUSA congelan y reanudan sin salto; ocultar la pestaña pausa.
- Tras pulsar PAUSA con el ratón, `Space` no vuelve a activar el botón.
- FIN y la derrota abren el modal con la puntuación correcta; en el modal se escriben iniciales con espacios sin que el juego reaccione.
- JUGAR DE NUEVO vuelve a puntuación 0, marcadores iniciales y overlay de inicio.
- Las teclas del juego no hacen scroll.
- El canvas llena `.crt-screen` sin deformarse a 1440 px y 390 px.
- SALIR y VOLVER AL VAULT no dejan listeners ni `requestAnimationFrame` activos.
- ASTEROIDES y los juegos simulados siguen igual.

## Riesgos estándar

| Riesgo                                                                  | Mitigación                                                                   |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Strict Mode monta el efecto dos veces y hay dos bucles.                 | `destroy()` en la limpieza del efecto de `GamePlayer`.                       |
| `dt` enorme al reanudar o al volver a la pestaña.                       | Reiniciar `lastTime` al reanudar y tope de 0,05 s.                           |
| Teclas del juego chocan con las de la plataforma (`Space`, `P`, `Esc`). | El motor no gestiona `P`/`Esc`; decidir la tecla de inicio en la spec.       |
| `onStats` en cada frame provoca renders constantes.                     | Llamarlo solo cuando cambian los valores.                                    |
| `GAMES` y la tabla `games` divergen.                                    | Se cambian en el mismo paso; criterio de igualdad.                           |
| Sustituir una entrada con `scores` existentes.                          | Consultar antes con `select count(*)`; borrado en cascada solo si se acepta. |
| Proporción del canvas distinta de 4:3.                                  | Letterbox con `aspect-ratio` en el paso de generalización.                   |
