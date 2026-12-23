# SPEC 01 — MVP visual de Arcade Vault

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-21
> **Objetivo:** Portar a Next.js, como copia exacta y sin juegos reales, las cinco pantallas de `references/templates/`.

## Alcance

**Incluye:**

- Marco común en `app/layout.tsx`: barra de navegación, panel móvil y pie de página.
- Biblioteca en `/`: hero, buscador, filtros por categoría, tarjetas con inclinación al pasar el ratón y estado sin resultados.
- Detalle en `/juegos/[id]`: portada, ficha del juego y ranking de 10 filas.
- Reproductor en `/juegos/[id]/jugar`: HUD, pantalla CRT, pausa y modal de fin de juego, con la partida simulada del template.
- Acceso en `/acceso`: pestañas INICIAR SESIÓN y CREAR CUENTA, y entrada como invitado.
- Salón de la fama en `/salon`: pestañas por juego, podio, tabla de 12 filas y la fila propia si hay usuario.
- Usuario simulado guardado en `localStorage`.
- Página 404 con el tema, única pantalla que no existe en el template.

**Fuera de alcance (para futuras specs):**

- Cualquier juego jugable.
- Autenticación real, validación de formularios y acceso con Google o GitHub. Esos dos botones se muestran sin acción, como en el template.
- Backend, base de datos y rankings reales.
- Guardar puntuaciones: el botón solo muestra la confirmación.
- Créditos funcionales: `CRÉDITOS · 03` es texto fijo.
- Mejoras de accesibilidad o de diseño respecto al template.
- Framework de tests.

## Modelo de datos

Los datos salen de `references/templates/data.jsx` y se copian sin cambiar ningún valor a `lib/data.ts`.

```ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type CategoryFilter = "TODOS" | Category;

export type Game = {
  id: string; // también es el segmento [id] de la URL
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string; // clase CSS, p. ej. "cover-bricks"
  color: "cyan" | "magenta" | "green" | "yellow";
  best: number;
  plays: string; // ya formateado, p. ej. "12.4K"
};

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
};
```

`lib/data.ts` exporta `GAMES` (8 juegos), `CATS` y `seededScores(seed, count)`.

El usuario simulado vive en `lib/user.ts`:

```ts
export type User = { name: string }; // mayúsculas, máximo 10 caracteres
```

Convenciones:

- Clave de `localStorage`: `av_user`, con el JSON de `User`. Sin usuario, la clave no existe.
- Un valor ilegible en `av_user` equivale a no tener usuario.
- Semilla del ranking en el detalle: `id.length * 17 + 3`, con 10 filas.
- Semilla del ranking en el salón: `id.length * 23 + 7`, con 12 filas.
- Los números se formatean con `toLocaleString("es-ES")`.

## Correspondencia de archivos

| Template                      | Destino                                                                |
| ----------------------------- | ---------------------------------------------------------------------- |
| `data.jsx`                    | `lib/data.ts`                                                          |
| `app.jsx` (sesión)            | `lib/user.ts`                                                          |
| `app.jsx` (marco y pie)       | `app/layout.tsx`                                                       |
| `nav.jsx`                     | `components/nav.tsx`                                                   |
| `biblioteca.jsx`              | `app/page.tsx`, `components/library.tsx`, `components/game-card.tsx`   |
| `detalle.jsx`                 | `app/juegos/[id]/page.tsx`, `components/game-detail.tsx`               |
| `reproductor.jsx`             | `app/juegos/[id]/jugar/page.tsx`, `components/game-player.tsx`         |
| `auth.jsx`                    | `app/acceso/page.tsx`, `components/auth.tsx`                           |
| `salon.jsx`                   | `app/salon/page.tsx`, `components/hall-of-fame.tsx`                    |
| `styles.css`                  | `app/globals.css` (ya portado)                                         |
| — (no existe en el template)  | `app/not-found.tsx`                                                    |

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de escribir interfaz se carga `/frontend-design`, como pide `CLAUDE.md`, con la copia exacta como límite.

1. **Datos.** Crear `lib/data.ts` con los tipos, `GAMES`, `CATS` y `seededScores`. Prueba: `npm run build` pasa.
2. **Usuario simulado.** Crear `lib/user.ts` con un hook que lee `av_user`, más las funciones de entrar y salir. Se basa en `useSyncExternalStore`, con `null` como valor de servidor. Todos los componentes que lo usan se actualizan a la vez.
3. **Marco común.** Crear `components/nav.tsx` y montarlo en `app/layout.tsx` junto con `<main className="av-main">` y el pie. Quitar el `<main>` de `app/page.tsx`. `Nav` va dentro de `<Suspense>` porque usa `usePathname`. Prueba: `/` muestra la barra y el pie, y el panel móvil abre y cierra.
4. **404.** Crear `app/not-found.tsx` con el estilo del estado sin resultados: título `404 · PANTALLA NO ENCONTRADA` y botón `VOLVER AL VAULT`, que lleva a `/`. Prueba: abrir `/xyz`.
5. **Biblioteca.** Crear `components/game-card.tsx` y `components/library.tsx`, y usarlos en `app/page.tsx`. Prueba: buscar `ro` y filtrar por `PUZZLE`.
6. **Detalle.** Crear `app/juegos/[id]/page.tsx` con `generateStaticParams` para los 8 juegos y `notFound()` si el id no existe. El contenido va en `components/game-detail.tsx`. Prueba: abrir `/juegos/caida` desde su tarjeta.
7. **Reproductor, pantalla y HUD.** Crear `app/juegos/[id]/jugar/page.tsx`, con el mismo tratamiento del id, y `components/game-player.tsx` con el HUD y el CRT. Prueba: JUGAR AHORA abre la pantalla y SALIR vuelve al detalle.
8. **Reproductor, simulación.** Añadir los puntos automáticos, el nivel, la pausa y el modal de fin de juego. Prueba: pausar, reanudar, terminar, guardar y jugar de nuevo.
9. **Acceso.** Crear `app/acceso/page.tsx` y `components/auth.tsx`. Prueba: entrar como `px_kai` y ver `PX_KAI ▾` en la barra.
10. **Salón de la fama.** Crear `app/salon/page.tsx` y `components/hall-of-fame.tsx`. Prueba: cambiar de pestaña con y sin usuario.

### Reglas de navegación

- Los `<a>` del menú, en escritorio y en móvil, pasan a `next/link`.
- El logo, las tarjetas y los botones conservan su marcado y navegan con `useRouter`.
- `Biblioteca` aparece activa en `/`, `/juegos/[id]` y `/juegos/[id]/jugar`.

## Criterios de aceptación

**General**

- [x] `npm run lint` y `npm run build` terminan sin errores.
- [x] Las cinco pantallas cargan sin errores ni avisos de hidratación en la consola.
- [x] A 1440 px y a 390 px de ancho, cada pantalla muestra los mismos textos, colores y distribución que `Arcade Vault.html`.
- [x] `app/globals.css` no tiene cambios visuales respecto a su estado actual.

**Navegación**

- [x] Las cinco rutas se pueden abrir directamente y recargar.
- [x] El botón atrás del navegador vuelve a la pantalla anterior.
- [x] A 840 px o menos, el botón `≡` abre el panel. El panel se cierra al pulsar el fondo o un enlace.
- [x] `/xyz`, `/juegos/xyz` y `/juegos/xyz/jugar` muestran la pantalla 404 con el tema.

**Biblioteca**

- [x] Sin filtros se ven 8 tarjetas.
- [x] El buscador filtra por título sin distinguir mayúsculas y se combina con la categoría.
- [x] Una búsqueda sin coincidencias muestra `NO HAY RESULTADOS`.
- [x] Pulsar una tarjeta o su botón JUGAR abre `/juegos/[id]`.

**Detalle**

- [x] Se ven 10 filas de ranking, con las tres primeras destacadas.
- [x] JUGAR AHORA abre `/juegos/[id]/jugar` y VOLVER AL VAULT lleva a `/`.

**Reproductor**

- [x] La puntuación sube sola al entrar.
- [x] PAUSA detiene la puntuación, muestra `EN PAUSA` y cambia el botón a REANUDAR.
- [x] FIN detiene la puntuación y abre el modal con la puntuación final.
- [x] GUARDAR PUNTUACIÓN muestra `▸ PUNTUACIÓN GUARDADA_` y no escribe nada en `localStorage`.
- [x] JUGAR DE NUEVO cierra el modal y reinicia puntos, vidas y nivel.
- [x] El HUD muestra el nombre del usuario, o `INVITADO` si no lo hay, también tras recargar.

**Acceso y sesión**

- [x] CREAR CUENTA muestra el campo de correo e INICIAR SESIÓN lo oculta.
- [x] Enviar el formulario guarda el usuario en mayúsculas, con 10 caracteres como máximo, y lleva a `/`.
- [x] Enviar el formulario sin usuario entra como `PLAYER1`.
- [x] El usuario se conserva al recargar.
- [x] Pulsar el nombre en la barra cierra la sesión y borra `av_user`.
- [x] JUGAR COMO INVITADO lleva a `/` sin usuario.

**Salón de la fama**

- [x] Hay una pestaña por juego. Al cambiarla se actualizan el podio y la tabla de 12 filas.
- [x] La fila `TU MEJOR MARCA EN …` aparece solo si hay usuario.

## Decisiones

- **Sí:** rutas reales en español. Dan URLs compartibles y prerenderizado, y coinciden con el idioma de la interfaz.
- **No:** navegación por hash del template. Pierde las ventajas del App Router.
- **Sí:** copia exacta del marcado y del comportamiento. Lo eligió el usuario frente a la versión con mejoras de accesibilidad.
- **Sí:** `next/link` solo en los `<a>` del menú. Produce el mismo elemento y añade `href`.
- **Sí:** partida simulada. Permite ver todos los estados visuales sin un juego.
- **Sí:** persistir solo el usuario. Ninguna pantalla lee las puntuaciones guardadas.
- **No:** clave `av_scores`. Se decidirá su formato cuando exista un ranking real.
- **Sí:** 404 con el tema. Las rutas reales hacen posible un caso que el template no diseñó.
- **Sí:** mantener las incoherencias de los datos falsos. CAÍDA y ROCAS comparten ranking porque sus ids tienen la misma longitud. DUELO PIXEL tiene un récord de 24 y rankings muy superiores.
- **Sí:** mantener las rarezas de la simulación. Las vidas nunca bajan y el nivel sube de forma irregular.
- **Sí:** `components/` y `lib/` en la raíz, con archivos en kebab-case. El proyecto no tenía convención previa y el alias `@/*` ya apunta a la raíz.
- **Sí:** clases de `globals.css` y estilos en línea del template, sin reescribirlos como utilidades de Tailwind. Reduce el riesgo de diferencias visuales.

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| `usePathname` en el layout hace fallar el build si una ruta tiene parámetros desconocidos y no hay `<Suspense>`. | `Nav` va dentro de `<Suspense>` y las rutas de juego usan `generateStaticParams`. |
| Con Cache Components, un id inexistente puede responder con estado HTTP 200 aunque se vea la pantalla 404. | Se acepta en este MVP. Next añade `noindex` y los criterios solo exigen la pantalla. |
| El servidor no conoce `av_user`, así que la barra muestra `Iniciar Sesión` un instante al recargar. | Se acepta. `useSyncExternalStore` evita el error de hidratación. |
| En el reproductor, el usuario llega después del primer render y el nombre podría quedarse en `INVITADO`. | El nombre se deriva del usuario mientras no se edite en el modal. |
| `localStorage` bloqueado por el navegador. | Lectura y escritura con `try/catch`. La app sigue funcionando sin usuario guardado. |

## Lo que **no** está en esta spec

- Juegos jugables.
- Autenticación real ni acceso con Google o GitHub.
- Backend, rankings reales ni guardado de puntuaciones.
- Mejoras de accesibilidad o rediseño.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
