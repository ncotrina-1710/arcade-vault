# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma retro para jugar online y competir por la mayor cantidad de puntos. La interfaz es un port exacto de los templates de `references/templates/` (estética neón/CRT) y tiene un catálogo de 4 juegos, todos jugables con motor real y leaderboard en Supabase.

El desarrollo sigue **Spec Driven Design**: toda funcionalidad empieza con una spec en `specs/` (skill `/spec`), se aprueba y se implementa paso a paso con `/spec-impl NN`. Cada spec se trabaja en la rama `spec-NN-<slug>` y se integra en `main` mediante PR. No implementes nada sin spec aprobada.

## Comandos

- `npm run dev` — servidor de desarrollo (Turbopack) en http://localhost:3000
- `npm run build` — build de producción (también verifica tipos)
- `npm run start` — sirve el build de producción
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript + `eslint-config-prettier`)
- `npm run format` — Prettier sobre todo el proyecto (`.prettierrc.json`: comillas dobles, `;`, trailing commas)

Todavía no hay framework de tests configurado (todas las specs lo dejan fuera de alcance). La verificación es `npm run build`, `npm run lint` y prueba manual en el navegador.

## Stack y configuración no estándar

- Next.js 16.5 (App Router, `app/`), React 19.3, TypeScript en modo estricto, Tailwind CSS 4, Supabase (`@supabase/ssr`, `@supabase/supabase-js`) y Resend.
- **Esta versión de Next.js difiere de lo que conoces.** Antes de usar cualquier API de Next.js, consulta la documentación incluida en `node_modules/next/dist/docs/` (`app/`, `architecture/`, `index.md`, `llms.txt`).
- `next.config.ts` activa:
  - `cacheComponents: true` — modo Cache Components: el fetching/caché de datos sigue el modelo `"use cache"` (+ `cacheTag`/`cacheLife`) y los datos dinámicos deben ir dentro de `<Suspense>`. Dentro de `"use cache"` no se puede llamar a `cookies()`: por eso existe `lib/supabase/public.ts`.
  - `partialPrefetching: true`
  - `experimental.agentFeedback: true` — `next dev` reescribe `AGENTS.md`; inclúyelo en el commit junto con tus cambios.
  - Tailwind se integra vía Turbopack con `@tailwindcss/turbopack` (sin configuración de PostCSS). Los tokens del tema están en `app/globals.css` dentro de `@theme inline`.
- En Next 16 el middleware se llama **proxy**: `proxy.ts` en la raíz (solo refresca la sesión de Supabase, no protege rutas).
- Las rutas dinámicas `/juegos/[id]` y `/juegos/[id]/jugar` usan `generateStaticParams` (desde `getGames()`) y `export const instant = false` para prerenderizar todos los juegos sin `<Suspense>`.
- Las props de rutas usan los tipos globales generados (p. ej. `LayoutProps<"/">`, `PageProps<"/juegos/[id]">`) en `.next/types`, que crean `next dev`/`next build`.
- Alias de rutas: `@/*` → raíz del proyecto.

## Arquitectura

### Rutas (`app/`) y componentes (`components/`)

Las páginas de `app/` son delgadas: obtienen datos en el servidor y delegan la UI a un componente de `components/` (casi todos `"use client"`).

| Ruta                 | Componente          | Notas                                                                  |
| -------------------- | ------------------- | ---------------------------------------------------------------------- |
| `/`                  | `home.tsx`          | Inicio: hero, juegos disponibles (`games.slice(0, 6)`), stats, precios |
| `/biblioteca`        | `library.tsx`       | Buscador, filtros por categoría, `game-card.tsx`                       |
| `/juegos/[id]`       | `game-detail.tsx`   | Ficha + top 10 real del leaderboard                                    |
| `/juegos/[id]/jugar` | `game-player.tsx`   | Reproductor: CRT, HUD, pausa, modal FIN DEL JUEGO y guardado           |
| `/salon`             | `hall-of-fame.tsx`  | Salón de la Fama: podio, top 12 por juego y fila TU MEJOR MARCA        |
| `/acceso`            | `auth.tsx`          | Login simulado (usuario en `localStorage`)                             |
| `/acerca`            | `about.tsx`         | Acerca de + formulario de contacto (Server Action con Resend)          |
| 404                  | `app/not-found.tsx` | Con el tema                                                            |

`components/nav.tsx` (menú escritorio + panel móvil) va en `app/layout.tsx` dentro de `<Suspense>`. Las animaciones de aparición usan `.reveal` → `.in` con `IntersectionObserver`. Todo el CSS de los templates está en `app/globals.css` (bloques portados tal cual, portadas `cover-*` incluidas).

### Datos (`lib/`)

- `lib/data.ts` — tipos `Game`, `Category`, `ScoreRow`, `toScoreRow()` y `GAMES`: **seed de la tabla `games` y respaldo** si Supabase no está disponible. Cualquier cambio en `GAMES` debe ir también a la tabla `games` (vía migración), y al revés.
- `lib/games.ts` — `getGames()` / `getGame(id)`: catálogo desde `games` ordenado por `sort_order`, con `"use cache"`, `cacheTag("games")`, `cacheLife("minutes")`. Cae a `GAMES` si no hay conexión.
- `lib/scores.ts` — `getLeaderboard(gameId, limit)` y `getLeaderboards(limit)` desde la vista `leaderboard`, con `cacheTag("scores")`. Devuelven `null` = SIN CONEXIÓN; `[]` = SIN PUNTUACIONES.
- `lib/player-best.ts` — hook `usePlayerBest()`: mejor marca y rango del usuario, leído **desde el navegador** (el nombre solo existe en `localStorage`).
- `lib/user.ts` — usuario simulado (`useUser`, `signIn`, `signOut`) en `localStorage` clave `av_user`, con `useSyncExternalStore`. Nombre en mayúsculas, máx. 10 caracteres. **No hay Supabase Auth.**
- `app/juegos/[id]/jugar/actions.ts` — Server Action `saveScore()`: valida, inserta en `scores` con el rol anon y llama a `updateTag("scores")`. Nunca lanza: devuelve `{ ok: boolean }`.
- `app/acerca/actions.ts` — Server Action de contacto con Resend (validación de servidor y longitudes máximas).

### Supabase (`lib/supabase/`, `supabase/migrations/`)

- Proyecto remoto `djmoosncrquaglsqikvp`, accesible por el MCP `supabase` (`.mcp.json`). Las migraciones se versionan en `supabase/migrations/` y se aplican al remoto con `apply_migration` del MCP (no hay Supabase CLI ni stack local con Docker).
- Clientes: `client.ts` (navegador), `server.ts` (servidor con cookies), `public.ts` (sin cookies, para `"use cache"`), `proxy.ts` (`updateSession`), `env.ts` (`getSupabaseEnv()` devuelve `null` si faltan variables: **la app y el build funcionan sin Supabase**).
- Tipos generados en `lib/supabase/database.types.ts` (regenerar con `generate_typescript_types` del MCP tras cambiar el esquema). Todos los clientes van tipados con `Database`.
- Esquema:
  - `games` — catálogo con `playable` y `sort_order`; lectura pública.
  - `scores` — todas las partidas (`game_id`, `player` en mayúsculas 1–10, `score >= 0`). RLS: lectura pública e **inserción anónima solo si el juego tiene `playable = true`**. Sin UPDATE ni DELETE.
  - Vista `leaderboard` (`security_invoker`) — mejor marca por (juego, jugador) con `rank`; en empate gana la más antigua.

### Motores de juego (`games/`)

- `games/types.ts` — contrato común: `CreateGame(canvas, { onStats, onGameOver })` → `GameInstance` (`start`, `pause`, `resume`, `restart`, `destroy`, `setSkin?`). `GameStats` lleva `score`, `level` y opcionalmente `lives`, `lines` o `length`.
- `games/registry.ts` — `ENGINES`: id del catálogo → `{ create, controls, side, skins? }`. `controls` es la leyenda del overlay de inicio; `side` (`"lives" | "lines" | "length"`) el marcador del HUD; `skins` los estilos del botón ESTILO (el primero es el de por defecto, el elegido se guarda en `localStorage` por juego).
- `GamePlayer` usa el motor si `game.id` está en `ENGINES`; si no, mantiene la partida simulada del template (respaldo genérico; hoy ningún juego del catálogo la usa).
- Reglas comunes de todo motor: canvas interno fijo 800×600 (4:3) escalado por CSS dentro de `.crt-screen`, sin variables globales ni `document.getElementById`, `Space` empieza la partida, pausa con `P`/`Esc`, auto-pausa con `visibilitychange`, las teclas de juego no hacen scroll, y `destroy()` limpia `requestAnimationFrame` y listeners.
- Assets binarios de un juego van en `public/games/<id>/`.

### Catálogo actual

La tabla `games` y `GAMES` tienen solo estos 4 juegos, todos jugables (los 4 simulados del template se borraron en SPEC 10):

| id              | Título        | Categoría | Origen / spec                                                                                          |
| --------------- | ------------- | --------- | ------------------------------------------------------------------------------------------------------ |
| `bloque-buster` | BLOQUE BUSTER | ARCADE    | Port de `04-arkanoid` (SPEC 08). Ratón + teclado, sonido, estilos NEÓN/RETRO, ciclo de niveles sin fin |
| `bloques`       | BLOQUES       | PUZZLE    | Port de `03-tetris` (SPEC 07), sustituye a CAÍDA. Estilos RETRO/NEÓN/PASTEL/PIXEL ART                  |
| `serpentina`    | SERPENTINA    | ARCADE    | Idea original (SPEC 09). Rejilla 40×30, frutas pixel art propias en `fruits.ts`                        |
| `asteroides`    | ASTEROIDES    | SHOOTER   | Port de `02-asteroids` (SPEC 05), sustituye a ROCAS                                                    |

Añadir un juego = motor en `games/<id>/` + entrada en `ENGINES` + migración que inserta (o activa) la fila en `games` con `playable = true` + la misma entrada en `GAMES` de `lib/data.ts` + su portada `cover-*` en `app/globals.css`. Guardado y ranking se heredan automáticamente.

## Specs

Viven en `specs/NN-<slug>.md` (plantilla en `.claude/skills/spec/template.md`, configuración en `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`). Implementadas:

| Spec | Tema                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------ |
| 01   | MVP visual: port de las 5 pantallas del template con datos fijos                                 |
| 02   | Pantalla de Inicio en `/`; la Biblioteca pasa a `/biblioteca`                                    |
| 03   | Acerca de y formulario de contacto real con Resend                                               |
| 04   | Conexión con Supabase (clientes, proxy de sesión, variables)                                     |
| 05   | Juego ASTEROIDES + contrato de motores y registro                                                |
| 06   | Tablas `games`/`scores`, vista `leaderboard`, catálogo desde Supabase y guardado de puntuaciones |
| 07   | Juego BLOQUES + registro con leyenda/marcador/estilos por juego                                  |
| 08   | Juego BLOQUE BUSTER (ratón, sonido, spritesheet)                                                 |
| 09   | Juego SERPENTINA (original) + marcador LONGITUD                                                  |
| 10   | Quitar los 4 juegos simulados de la BD, `GAMES`, filtros y CSS                                   |

Fuera de alcance hasta ahora (candidatos a futuras specs): Supabase Auth real, anti-trampas en puntuaciones, `best`/`plays` calculados desde `scores`, controles táctiles, escalado por `devicePixelRatio` y framework de tests.

## Variables de entorno

Documentadas en `.env.template`; copiar a `.env.local` (ignorado por git):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — públicas (navegador y servidor). Nunca poner la clave secret ni la service_role.
- `RESEND_API_KEY`, `CONTACT_TO_EMAIL` (obligatorias) y `CONTACT_FROM_EMAIL` (opcional) — solo servidor. Con el remitente por defecto `onboarding@resend.dev`, Resend solo entrega al correo del dueño de la cuenta.

## Referencias (`references/`)

- `templates/` — prototipo JSX + CSS original de la interfaz. Las pantallas se portan como **copia exacta** (textos, clases y valores), sin "mejorar" diseño ni accesibilidad salvo que la spec lo pida.
- `started-games/` — juegos de partida para portar (`02-asteroids`, `03-tetris`, `04-arkanoid`; ignorar `__MACOSX`). Los tres ya están portados.
- `source-assets/snake-assets/` — **no usar**: es arte del juego de serpiente de Google. Solo se aceptan juegos y arte originales o de un género genérico, nunca recreaciones de un juego comercial concreto.

## Herramientas de Claude Code del proyecto

- **Hook** `.claude/settings.json` → `PostToolUse` en `Write|Edit` ejecuta `.claude/hooks/format-and-lint.mjs`: Prettier (`--write`) y ESLint (`--fix`) sobre el archivo tocado (ignora `node_modules`, `.next`, `references`). Si ESLint deja errores, el hook sale con código 2 y hay que corregirlos.
- **MCP** `.mcp.json` → servidor `supabase` del proyecto (tablas, migraciones, SQL, tipos, logs, advisors).
- **Skills** en `.claude/skills/` (copia idéntica en `.agents/skills/`; mantener ambas sincronizadas). `spec` y `spec-impl` vienen de `Klerith/fernando-skills` (fijados en `skills-lock.json`; se instalan con `npx skills@latest add Klerith/fernando-skills`); `nuevo-juego` es propio del proyecto.

## Skills

Usa siempre /frontend-design para diseñar la interfaz de usuario.

- `/spec` — escribe una spec nueva en `specs/`.
- `/spec-impl NN` — implementa una spec aprobada paso a paso, en su rama.
- `/nuevo-juego <referencia o idea>` — para añadir un juego real con leaderboard (desde `references/started-games/` o desde una idea original): genera la spec `specs/NN-juego-<id>.md` siguiendo el patrón de SPEC 05 y SPEC 06 y su `checklist.md`. Solo escribe la spec; después se aprueba y se implementa con `/spec-impl`.

## Convenciones

- Todo el texto (specs, comentarios, mensajes de UI, documentación) se escribe en español.
- Los comentarios explican el _porqué_ (p. ej. por qué un cliente no usa cookies o por qué `cacheLife("minutes")`).
- Las Server Actions no lanzan errores hacia la UI: devuelven un resultado y la UI muestra el estado de error del template.
