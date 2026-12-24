# SPEC 06 — Leaderboard y tabla de juegos

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 05
> **Fecha:** 2026-12-23
> **Objetivo:** Crear en Supabase las tablas `games` y `scores`, leer el catálogo desde `games` en todas las pantallas y sustituir los rankings falsos por puntuaciones reales que se guardan desde el modal FIN DEL JUEGO.

## Alcance

**Incluye:**

- Tabla `games` en Supabase con los 8 juegos de `GAMES` como seed, más las columnas `playable` y `sort_order`.
- Tabla `scores` con FK a `games` y vista `leaderboard` con la mejor marca de cada jugador por juego.
- Políticas RLS: lectura pública de `games`, `scores` y `leaderboard`, e inserción anónima en `scores` solo para juegos con `playable = true`.
- Migraciones versionadas en `supabase/migrations/`, aplicadas al proyecto remoto con `apply_migration` del MCP.
- Tipos generados en `lib/supabase/database.types.ts` y clientes tipados con `Database`.
- Inicio, biblioteca, ficha, reproductor, Salón de la Fama y `generateStaticParams` leen el catálogo de `games` con `"use cache"`.
- Respaldo: sin variables de Supabase o si la consulta falla, el catálogo sale de `GAMES` de `lib/data.ts`.
- Ficha `/juegos/[id]`: el bloque MEJORES PUNTUACIONES muestra el top 10 real.
- Salón de la Fama `/salon`: podio y top 12 reales por juego.
- Fila TU MEJOR MARCA del Salón con la mejor marca y el rango reales del usuario de `localStorage`.
- GUARDAR PUNTUACIÓN llama a una Server Action que inserta en `scores` y revalida el tag `scores`.
- Toast de error `▸ NO SE PUDO GUARDAR_` en el modal, con el input visible para reintentar.
- Estados vacíos (`SIN PUNTUACIONES`) y sin conexión (`SIN CONEXIÓN`) en ficha y Salón.
- Se eliminan `seededScores` y `PLAYERS` de `lib/data.ts`.

**Fuera de alcance (para futuras specs):**

- Supabase Auth: el usuario sigue en `localStorage` (`lib/user.ts`).
- Anti-trampas: validar la puntuación en el servidor, límites por IP o firmas de partida.
- Calcular `best` y `plays` desde `scores`. Siguen siendo valores fijos.
- Guardar puntuaciones de los 7 juegos simulados.
- Estado GUARDANDO, bloqueo de doble clic y rango obtenido en el toast.
- Panel de administración o edición del catálogo desde la interfaz.
- Paginación del ranking más allá del top 12.
- Supabase CLI y stack local con Docker.
- Framework de tests.

## Modelo de datos

### Base de datos

Migración `create_games` (en `supabase/migrations/<version>_create_games.sql`):

```sql
create table public.games (
  id         text primary key,                 -- también es el segmento [id] de la URL
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                    -- clase CSS, p. ej. 'cover-bricks'
  color      text not null check (color in ('cyan','magenta','green','yellow')),
  best       integer not null default 0,       -- decorado, fijo
  plays      text not null default '0',        -- decorado, ya formateado
  playable   boolean not null default false,   -- tiene motor real y acepta puntuaciones
  sort_order smallint not null unique          -- orden en la biblioteca
);
-- seed: los 8 juegos de GAMES con sus valores actuales, sort_order 1..8,
-- playable = true solo en 'asteroides'.
```

Migración `create_scores`:

```sql
create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games (id) on delete cascade,
  player     text not null check (player = upper(player) and char_length(btrim(player)) between 1 and 10),
  score      integer not null check (score >= 0),
  created_at timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc);

-- Una fila por (juego, jugador) con su mejor marca; empate: gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
  select game_id, player, score, achieved_at,
         row_number() over (partition by game_id order by score desc, achieved_at) as rank
  from (select distinct on (game_id, player) game_id, player, score, created_at as achieved_at
        from public.scores
        order by game_id, player, score desc, created_at) best;
```

Políticas RLS (ambas tablas con RLS activado):

| Tabla    | Operación | Roles                   | Condición                                                            |
| -------- | --------- | ----------------------- | -------------------------------------------------------------------- |
| `games`  | `SELECT`  | `anon`, `authenticated` | `true`                                                               |
| `scores` | `SELECT`  | `anon`, `authenticated` | `true`                                                               |
| `scores` | `INSERT`  | `anon`, `authenticated` | `exists (select 1 from games g where g.id = game_id and g.playable)` |

No hay políticas de `UPDATE` ni `DELETE`: nadie modifica ni borra filas desde la app.

### TypeScript

```ts
// lib/data.ts
export type Game = {
  // ...campos actuales sin cambios...
  playable: boolean; // nuevo
};

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/AAAA", de achieved_at
};

export const GAMES: Game[] = [/* los 8 actuales + playable */]; // seed y respaldo
```

```ts
// lib/games.ts — servidor, "use cache" + cacheTag("games")
export async function getGames(): Promise<Game[]>; // ordenados por sort_order; respaldo GAMES
export async function getGame(id: string): Promise<Game | undefined>;

// lib/scores.ts — servidor, "use cache" + cacheTag("scores")
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[] | null>;
export async function getLeaderboards(
  limit: number,
): Promise<Record<string, ScoreRow[]> | null>;
// null = sin conexión (faltan variables o la consulta falló)

// lib/player-best.ts — cliente, con el cliente de navegador
export function usePlayerBest(
  gameId: string,
  player: string | null,
): ScoreRow | null | undefined;
// undefined = cargando o sin usuario, null = sin marca

// app/juegos/[id]/jugar/actions.ts
export async function saveScore(
  gameId: string,
  player: string,
  score: number,
): Promise<{ ok: boolean }>;
```

Convenciones:

- `player` se guarda en mayúsculas, recortado y con 1–10 caracteres, igual que el input del modal.
- Las fechas se muestran como `DD/MM/AAAA` en `es-ES`.
- Las lecturas con `"use cache"` usan un cliente sin cookies (`lib/supabase/public.ts`), porque dentro de `"use cache"` no se puede llamar a `cookies()`.
- Los nombres de tags de caché son exactamente `games` y `scores`.

## Correspondencia de archivos

| Archivo                                           | Cambio | Contenido                                                                     |
| ------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| `supabase/migrations/<version>_create_games.sql`  | Nuevo  | Tabla `games`, RLS y seed                                                     |
| `supabase/migrations/<version>_create_scores.sql` | Nuevo  | Tabla `scores`, índice, vista `leaderboard` y RLS                             |
| `lib/supabase/database.types.ts`                  | Nuevo  | Tipos generados con `generate_typescript_types`                               |
| `lib/supabase/public.ts`                          | Nuevo  | `createPublicClient()`: cliente sin cookies ni sesión, o `null` sin variables |
| `lib/supabase/client.ts`, `server.ts`             | Cambia | Genérico `<Database>`                                                         |
| `lib/data.ts`                                     | Cambia | `playable` en `Game` y `GAMES`; se eliminan `seededScores` y `PLAYERS`        |
| `lib/games.ts`                                    | Nuevo  | `getGames`, `getGame`                                                         |
| `lib/scores.ts`                                   | Nuevo  | `getLeaderboard`, `getLeaderboards`                                           |
| `lib/player-best.ts`                              | Nuevo  | `usePlayerBest`                                                               |
| `app/juegos/[id]/jugar/actions.ts`                | Nuevo  | Server Action `saveScore`                                                     |
| `app/page.tsx`, `app/biblioteca/page.tsx`         | Cambia | `await getGames()` y pasan `games` como prop                                  |
| `app/juegos/[id]/page.tsx`                        | Cambia | `getGames`/`getGame` y ranking real                                           |
| `app/juegos/[id]/jugar/page.tsx`                  | Cambia | `getGames`/`getGame` y prop `canSave`                                         |
| `app/salon/page.tsx`                              | Cambia | `getGames` y `getLeaderboards(12)`                                            |
| `components/home.tsx`, `library.tsx`              | Cambia | Reciben `games` en lugar de importar `GAMES`                                  |
| `components/game-detail.tsx`                      | Cambia | Ranking real, vacío y sin conexión                                            |
| `components/hall-of-fame.tsx`                     | Cambia | Recibe `games` y `boards`; podio, tabla y TU MEJOR MARCA reales               |
| `components/game-player.tsx`                      | Cambia | `canSave`, llamada a `saveScore` y toast de error                             |

- `<version>` es la que asigne `apply_migration`; el archivo del repo lleva la misma que muestra `list_migrations`.
- `saveScore` normaliza `player`, comprueba que `score` es un entero ≥ 0, inserta con el cliente de servidor (rol `anon`) y, si va bien, llama a `updateTag("scores")`. No lanza excepciones: devuelve `{ ok: false }`.
- `canSave` es `game.playable && getSupabaseEnv() !== null`.
- Con `canSave = false`, el modal no muestra el input ni GUARDAR, y muestra `ESTE JUEGO AÚN NO GUARDA PUNTUACIONES`.
- El input del modal se rellena con el nombre de `localStorage` si hay usuario y, si no, con `INVITADO`, como hoy.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de escribir código de caché se leen en `node_modules/next/dist/docs/` las guías de `use cache`, `cacheTag`, `cacheLife`, `updateTag` y Server Actions. Antes de las migraciones se consulta la guía de RLS y vistas con `search_docs`. Antes de tocar componentes se carga `/frontend-design`, como pide `CLAUDE.md`.

1. **Tabla `games`.** Escribir `create_games.sql`, aplicarla con `apply_migration` y guardar el archivo en `supabase/migrations/`. Prueba: `list_tables` muestra `games` con 8 filas, solo `asteroides` con `playable = true`, y `get_advisors` (security) no da avisos sobre `games`.
2. **Tabla `scores` y vista `leaderboard`.** Escribir y aplicar `create_scores.sql`. Prueba: con `curl` y la publishable key, un `POST /rest/v1/scores` para `asteroides` responde `201` y para `caida` es rechazado; `GET /rest/v1/leaderboard` devuelve la fila; `get_advisors` no da avisos. Borrar la fila de prueba con `execute_sql`.
3. **Tipos y capa de datos del catálogo.** Generar `database.types.ts`, tipar los clientes, crear `lib/supabase/public.ts` y `lib/games.ts`, y añadir `playable` a `Game` y `GAMES`. Prueba: `npm run lint` y `npm run build` pasan con y sin `.env.local`.
4. **Catálogo desde Supabase.** Las páginas de inicio, biblioteca, ficha, reproductor y Salón usan `getGames`/`getGame`, incluido `generateStaticParams`. `Home`, `Library` y `HallOfFame` reciben `games` como prop. Prueba: las 5 pantallas se ven igual que antes, con y sin `.env.local`.
5. **Ranking de la ficha.** Crear `lib/scores.ts` y mostrar en `GameDetail` el top 10 de `getLeaderboard(id, 10)`, con `SIN PUNTUACIONES` y `SIN CONEXIÓN`. Prueba: la ficha de ASTEROIDES muestra las filas insertadas por SQL y las demás muestran `SIN PUNTUACIONES`.
6. **Salón de la Fama.** `HallOfFame` usa `boards` de `getLeaderboards(12)` para podio y tabla. Las plazas vacías del podio muestran `—`. Eliminar `seededScores` y `PLAYERS`. Prueba: el Salón muestra los datos reales al cambiar de pestaña y ningún archivo importa `seededScores`.
7. **TU MEJOR MARCA.** Crear `usePlayerBest` con el cliente de navegador sobre `leaderboard` y mostrar rango, puntuación y fecha reales, o `SIN MARCA TODAVÍA`. Sin usuario la fila no aparece, como hoy. Prueba: con un usuario con marca se ve su rango real, aunque esté fuera del top 12.
8. **Guardar desde el modal.** Crear `saveScore` y conectar GUARDAR PUNTUACIÓN. Éxito: toast actual `▸ PUNTUACIÓN GUARDADA_`. Fallo: toast magenta `▸ NO SE PUDO GUARDAR_` y el input sigue visible. Pasar `canSave` desde la página. Prueba: una partida de ASTEROIDES guardada aparece en la ficha y en el Salón sin reiniciar `next dev`.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin `.env.local`.
- [ ] Existen las dos migraciones en `supabase/migrations/` y coinciden con `list_migrations` del proyecto remoto.
- [ ] Existen `lib/supabase/database.types.ts`, `lib/supabase/public.ts`, `lib/games.ts`, `lib/scores.ts`, `lib/player-best.ts` y `app/juegos/[id]/jugar/actions.ts`.
- [ ] Ningún archivo contiene `seededScores` ni `PLAYERS`.
- [ ] Ningún archivo contiene la clave `secret` ni `service_role`.
- [ ] Las pantallas cargan sin errores ni avisos de hidratación en la consola.
- [ ] `get_advisors` (security) no muestra avisos sobre `games`, `scores` ni `leaderboard`.

**Base de datos**

- [ ] `games` tiene 8 filas con los mismos valores que `GAMES`, y solo `asteroides` tiene `playable = true`.
- [ ] Con la publishable key, insertar en `scores` para `asteroides` funciona y para cualquier otro juego es rechazado.
- [ ] Con la publishable key, `UPDATE` y `DELETE` sobre `scores` no afectan a ninguna fila.
- [ ] Insertar `player` en minúsculas, vacío o con más de 10 caracteres, o `score` negativo, es rechazado.
- [ ] `leaderboard` devuelve una sola fila por jugador y juego, con su mejor puntuación.

**Catálogo**

- [ ] Con `.env.local` válido, cambiar `short` de un juego en `games` y revalidar el tag `games` cambia el texto en la biblioteca.
- [ ] Sin `.env.local`, inicio, biblioteca, ficha, reproductor y Salón muestran los 8 juegos de `GAMES` en el mismo orden.
- [ ] `/juegos/<id>` y `/juegos/<id>/jugar` funcionan para los 8 ids y un id inexistente devuelve la 404.

**Rankings**

- [ ] La ficha muestra como máximo 10 filas ordenadas por puntuación descendente, con la fecha en `DD/MM/AAAA`.
- [ ] El Salón muestra el podio y como máximo 12 filas por juego, y al cambiar de pestaña cambian los datos.
- [ ] Un juego sin puntuaciones muestra `SIN PUNTUACIONES` en la ficha y en el Salón, y el podio muestra `—` en las plazas vacías.
- [ ] Sin `.env.local`, la ficha y el Salón muestran `SIN CONEXIÓN` en lugar del ranking.
- [ ] Con usuario en `localStorage` y marca guardada, TU MEJOR MARCA muestra su rango, puntuación y fecha reales.
- [ ] Con usuario sin marca en ese juego, TU MEJOR MARCA muestra `SIN MARCA TODAVÍA`.
- [ ] Sin usuario, la fila TU MEJOR MARCA no aparece.

**Guardado**

- [ ] En ASTEROIDES, el input del modal sale relleno con el nombre del usuario o con `INVITADO`.
- [ ] GUARDAR PUNTUACIÓN inserta una fila en `scores` con el juego, el nombre en mayúsculas y la puntuación final.
- [ ] Tras guardar, la puntuación aparece en la ficha y en el Salón al navegar, sin reiniciar el servidor.
- [ ] Si el guardado falla (por ejemplo, Supabase inaccesible), se ve `▸ NO SE PUDO GUARDAR_` y el input sigue visible.
- [ ] En los 7 juegos simulados, el modal no muestra el input ni GUARDAR y muestra `ESTE JUEGO AÚN NO GUARDA PUNTUACIONES`.
- [ ] Sin `.env.local`, el modal de ASTEROIDES tampoco muestra GUARDAR.

## Decisiones

- **Sí:** "tabla de juegos" es una tabla `games` en Supabase que alimenta todo el catálogo. Lo eligió el usuario.
- **No:** una tabla visual en la interfaz ni una tabla `games` solo para la FK. Habría dos fuentes del catálogo.
- **Sí:** una sola spec para las dos tablas. `scores` depende de `games` y el plan queda ordenado. Lo eligió el usuario.
- **Sí:** cualquiera puede guardar con sus iniciales, con inserción anónima limitada por RLS. Lo eligió el usuario.
- **No:** esperar a Supabase Auth. Retrasaría el leaderboard; Auth va en su propia spec.
- **Sí:** se acepta que se puede hacer trampa enviando puntuaciones falsas. Las restricciones `check` solo evitan datos mal formados.
- **Sí:** solo se aceptan puntuaciones de juegos con motor real (`playable`), comprobado en la política RLS. Lo eligió el usuario.
- **No:** guardar puntuaciones simuladas. Llenarían los rankings de datos sin sentido.
- **Sí:** se eliminan los rankings falsos; los rankings empiezan vacíos. Lo eligió el usuario.
- **Sí:** `best` y `plays` pasan a columnas fijas de `games` con los valores actuales. Calcularlos va en otra spec. Lo eligió el usuario.
- **No:** mezclar rankings falsos y reales. Confundiría al jugador.
- **Sí:** guardar con una Server Action y leer en servidor con `"use cache"` y `cacheTag`, revalidando con `updateTag("scores")`. Lo eligió el usuario.
- **No:** leer y escribir todo desde el navegador. Perdería la caché y el prerender del catálogo.
- **Sí:** TU MEJOR MARCA se consulta desde el navegador. El nombre del usuario solo existe en `localStorage` y el servidor no lo conoce.
- **Sí:** cliente sin cookies (`lib/supabase/public.ts`) para las lecturas cacheadas. `"use cache"` no admite `cookies()` y los datos son públicos.
- **Sí:** el Salón recibe los rankings de los 8 juegos de una vez (`getLeaderboards`). Las pestañas siguen siendo estado de cliente, sin `searchParams` ni peticiones al cambiar.
- **Sí:** respaldo a `GAMES` local sin variables o si falla Supabase, con `SIN CONEXIÓN` en los rankings y sin GUARDAR. Sigue el criterio de SPEC 04. Lo eligió el usuario.
- **No:** exigir Supabase para que la app funcione.
- **Sí:** migraciones en `supabase/migrations/` aplicadas con el MCP y tipos generados. Lo eligió el usuario.
- **No:** Supabase CLI. Añade otra herramienta sin necesidad.
- **Sí:** el ranking muestra una fila por jugador con su mejor marca (vista `leaderboard`), pero se guardan todas las partidas. Lo eligió el usuario.
- **Sí:** vista con `security_invoker = true`. Así respeta las políticas RLS de `scores`.
- **Sí:** empate en puntuación: gana la marca más antigua (`row_number`). El rango es único y estable.
- **Sí:** input relleno con el nombre del usuario. Lo eligió el usuario.
- **Sí:** toast de error y reintento, sin estado GUARDANDO. Lo eligió el usuario.
- **No:** estado GUARDANDO, bloqueo de doble clic ni rango en el toast. El usuario no los eligió.
- **Sí:** el id del juego sigue siendo el segmento de la URL y la clave primaria de `games`. No cambia ninguna ruta.

## Riesgos

| Riesgo                                                                                           | Mitigación                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Inserción anónima abierta: se pueden enviar puntuaciones falsas o hacer spam.                    | Se acepta en esta spec. RLS limita a juegos `playable` y los `check` evitan datos mal formados. Anti-trampas en otra spec. |
| Un fallo de Supabase durante el build deja el respaldo `GAMES` cacheado hasta que expire.        | Los datos del respaldo coinciden con el seed. Criterio de aceptación de igualdad entre `games` y `GAMES`.                  |
| `GAMES` y la tabla `games` divergen con el tiempo.                                               | `GAMES` queda documentado como seed y respaldo. Cualquier cambio del catálogo toca los dos en la misma spec.               |
| Una vista sin `security_invoker` saltaría RLS y `get_advisors` la marcaría.                      | `with (security_invoker = true)` y comprobación con `get_advisors` en el paso 2.                                           |
| La API de `"use cache"`, `cacheTag` o `updateTag` en Next 16 puede diferir de lo conocido.       | Leer la documentación incluida antes del paso 3.                                                                           |
| Cache Components puede exigir `<Suspense>` alrededor de los rankings o quitar `instant = false`. | Seguir el aviso de `next build` y la documentación; si hace falta, `<Suspense>` con un fallback `CARGANDO_`.               |
| El Salón carga los rankings de los 8 juegos aunque solo se vea uno.                              | Son como mucho 96 filas en una consulta a `leaderboard` con `rank <= 12`. Se acepta.                                       |
| `distinct on` y `row_number` sobre toda la tabla se vuelven lentos con muchas filas.             | Índice `(game_id, score desc)`. Con el volumen esperado se acepta; una tabla materializada iría en otra spec.              |

## Lo que **no** está en esta spec

- Supabase Auth y cuentas de usuario.
- Anti-trampas y límites de envío.
- Cálculo real de `best` y `plays`.
- Puntuaciones de los juegos simulados.
- Estado GUARDANDO y rango en el toast.
- Administración del catálogo desde la interfaz.
- Supabase CLI y Docker.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
