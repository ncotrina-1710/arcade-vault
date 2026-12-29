# SPEC 10 — Quitar los juegos simulados

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 09
> **Fecha:** 2026-12-29
> **Objetivo:** Dejar en el catálogo solo los 4 juegos con motor real y leaderboard, y borrar de la base de datos y de la app los 4 juegos simulados.

## Por qué esta spec

Tras SPEC 09 el catálogo tiene 4 juegos jugables (BLOQUE BUSTER, BLOQUES, SERPENTINA y ASTEROIDES) y 4 que solo existen como partida simulada del template (GLOTÓN, INVASORES, RANARIA y DUELO PIXEL). Los simulados no tienen motor ni puntuaciones. Se decide que el catálogo muestre solo juegos reales.

## Alcance

**Incluye:**

- Migración `remove_simulated_games`: borra de `games` las filas `gloton`, `invasores`, `ranaria` y `duelo-pixel` (solo si `playable = false`). Aplicada con `apply_migration`. Ninguna tenía filas en `scores`.
- `GAMES` de `lib/data.ts` queda con los 4 juegos jugables, igual que la tabla.
- Se quita `VERSUS` de `CATS` (filtros de la Biblioteca): ya no hay juegos de esa categoría. El tipo `Category` lo conserva porque la restricción `check` de `games.cat` lo admite.
- Se borran de `app/globals.css` las portadas `cover-glot`, `cover-invaders`, `cover-rana` y `cover-duelo`.
- Comentarios de `generateStaticParams` que hablaban de «los 8 juegos».
- Textos fijos de Inicio (`components/home.tsx`):
  - El ticker `▸ ÚLTIMAS PUNTUACIONES` de ACTIVIDAD EN VIVO solo nombra los 4 juegos actuales (antes salían Caída, Glotón, Invasores, Rocas y Ranaria). Cada fila usa el color del juego.
  - La estadística `12+ JUEGOS` pasa a `4 JUEGOS`.

**Fuera de alcance (para futuras specs):**

- La partida simulada de `GamePlayer` para juegos sin motor: se mantiene como respaldo genérico, aunque hoy ningún juego del catálogo la usa.
- Ticker y top de jugadores con datos reales de `scores`: siguen siendo listas fijas.
- Renumerar `sort_order` (queda 1, 2, 3, 6; el orden relativo es el correcto).
- Quitar `VERSUS` de la restricción `check` de la tabla `games`.

## Criterios de aceptación

- [x] `select id from games` devuelve solo `bloque-buster`, `bloques`, `serpentina` y `asteroides`.
- [x] Inicio, Biblioteca y Salón de la Fama muestran solo esos 4 juegos.
- [x] `/juegos/gloton` (y los otros 3 ids) muestran la 404 del tema.
- [x] La Biblioteca no muestra el filtro VERSUS.
- [x] Inicio no menciona ningún juego que no esté en el catálogo.
- [x] `npm run build` y `npm run lint` pasan.
