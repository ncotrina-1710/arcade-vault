# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar online y competir por la mayor cantidad de puntos. Por ahora es el scaffold recién generado por `create-next-app` (solo `app/layout.tsx` y `app/page.tsx`); las funcionalidades reales aún están por construirse.

El desarrollo sigue **Spec Driven Design** con los skills `/spec` y `/spec-impl` de `Klerith/fernando-skills` (se instalan con `npx skills@latest add Klerith/fernando-skills`). Escribir la spec antes de implementar una funcionalidad.

## Comandos

- `npm run dev` — servidor de desarrollo (Turbopack) en http://localhost:3000
- `npm run build` — build de producción (también verifica tipos)
- `npm run start` — sirve el build de producción
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)

Todavía no hay framework de tests configurado.

## Stack y configuración no estándar

- Next.js 16.5 (App Router, `app/`), React 19.3, TypeScript en modo estricto, Tailwind CSS 4.
- **Esta versión de Next.js difiere de lo que conoces.** Antes de usar cualquier API de Next.js, consulta la documentación incluida en `node_modules/next/dist/docs/` (`app/`, `architecture/`, `index.md`, `llms.txt`).
- `next.config.ts` activa:
  - `cacheComponents: true` — modo Cache Components: el fetching/caché de datos sigue el modelo `"use cache"` y los datos dinámicos deben ir dentro de `<Suspense>`. Lee la documentación antes de escribir código de obtención de datos.
  - `partialPrefetching: true`
  - `experimental.agentFeedback: true` — `next dev` reescribe `AGENTS.md`; inclúyelo en el commit junto con tus cambios.
  - Tailwind se integra vía Turbopack con `@tailwindcss/turbopack` (sin configuración de PostCSS). Los tokens del tema están en `app/globals.css` dentro de `@theme inline`.
- Las props de rutas usan los tipos globales generados (p. ej. `LayoutProps<"/">`, `PageProps<...>`) en `.next/types`, que crean `next dev`/`next build`.
- Alias de rutas: `@/*` → raíz del proyecto.

## Skills

Usa siempre /frontend-design para diseñar la interfaz de usuario.

Para añadir un juego real con leaderboard (desde `references/started-games/` o desde una idea original) usa `/nuevo-juego <referencia o idea>`: genera la spec `specs/NN-juego-<id>.md` siguiendo el patrón de SPEC 05 y SPEC 06. Después se aprueba y se implementa con `/spec-impl`.
