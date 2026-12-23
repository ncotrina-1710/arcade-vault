# SPEC 02 — Pantalla de Inicio

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-22
> **Objetivo:** Portar a Next.js, como copia exacta, la pantalla de Inicio de `references/templates/home-about/` en `/`, mover la Biblioteca a `/biblioteca` y añadir al menú los enlaces Inicio y Acerca de.

## Alcance

**Incluye:**

- Pantalla de Inicio en `/` con las siete secciones de `home.jsx`, en este orden:
  - Hero con siluetas flotantes.
  - `// 01 ¿POR QUÉ ARCADE VAULT?`
  - `// 02 JUEGOS DISPONIBLES AHORA`
  - Bloque de estadísticas.
  - `// 03 ACTIVIDAD EN VIVO`
  - `// 04 PRECIOS`
  - CTA final.
- Animación de aparición al hacer scroll (`.reveal` → `.in`) con `IntersectionObserver`, como en el template.
- Traslado de la Biblioteca de `/` a `/biblioteca`.
- Enlaces del menú de escritorio y del panel móvil en el orden del template: Inicio, Biblioteca, Salón de la Fama, Acerca de. El panel móvil mantiene además el enlace de cuenta.
- El enlace Acerca de lleva a `/acerca`. Esa ruta no existe y muestra la 404 con el tema.
- El logo lleva a Inicio (`/`).
- Bloques CSS `HOME PAGE`, `ACTIVITY` y `PRICING` de `references/templates/home-about/styles.css` añadidos a `app/globals.css`.

**Fuera de alcance (para futuras specs):**

- La pantalla Acerca de (`about.jsx`) y su bloque CSS `ABOUT PAGE`.
- El bloque CSS `GAMEPAD` y sus variantes de tema. Inicio no los usa.
- Actividad en vivo, ticker y top de jugadores con datos reales: son listas fijas.
- Corregir las incoherencias del texto del template respecto a los datos.
- Mejoras de accesibilidad o de diseño respecto al template.
- Framework de tests.

## Modelo de datos

Esta funcionalidad no introduce estructuras de datos nuevas. Reutiliza `GAMES` y el tipo `Game` de `lib/data.ts` (SPEC 01).

- `JUEGOS DISPONIBLES AHORA` muestra `GAMES.slice(0, 6)`.
- Las tarjetas de características, las estadísticas, el ticker (7 filas) y el top de jugadores (5 filas) son arreglos literales dentro del componente. Se copian sin cambiar ningún valor de `home.jsx`.
- Los números se formatean con `toLocaleString("es-ES")`, como en SPEC 01.

## Rutas

| Ruta          | Antes        | Después                       |
| ------------- | ------------ | ----------------------------- |
| `/`           | Biblioteca   | Inicio                        |
| `/biblioteca` | —            | Biblioteca                    |
| `/acerca`     | —            | 404 con el tema (sin página)  |

Destinos de los botones de Inicio:

| Botón                                         | Destino           |
| --------------------------------------------- | ----------------- |
| `▶ EXPLORAR JUEGOS`                           | `/biblioteca`     |
| `✦ CREAR CUENTA`                              | `/acceso`         |
| Tarjeta de `JUEGOS DISPONIBLES AHORA`         | `/juegos/[id]`    |
| `VER TODOS LOS JUEGOS →`                      | `/biblioteca`     |
| `VER SALÓN →`                                 | `/salon`          |
| `EMPEZAR GRATIS →`                            | `/acceso`         |
| `INSERTAR MONEDA →`                           | `/biblioteca`     |

Los destinos que hoy usan `router.push("/")` pasan a `/biblioteca`, porque en el template todos llevan a la Biblioteca:

- `components/auth.tsx`: enviar el formulario y JUGAR COMO INVITADO.
- `components/game-detail.tsx`: VOLVER AL VAULT.
- `components/game-player.tsx`: VOLVER AL VAULT del modal.
- `components/hall-of-fame.tsx`: VOLVER A LA BIBLIOTECA.
- `app/not-found.tsx`: VOLVER AL VAULT.

## Correspondencia de archivos

| Template                               | Destino                                         |
| -------------------------------------- | ----------------------------------------------- |
| `home-about/home.jsx`                  | `app/page.tsx`, `components/home.tsx`           |
| `home-about/nav.jsx`                   | `components/nav.tsx` (modificado)               |
| `home-about/styles.css` (HOME PAGE)    | `app/globals.css`                               |
| `home-about/styles.css` (ACTIVITY)     | `app/globals.css`                               |
| `home-about/styles.css` (PRICING)      | `app/globals.css`                               |
| — (Biblioteca de SPEC 01)              | `app/biblioteca/page.tsx`                       |

`components/home.tsx` incluye `FloatingSilhouettes`, `MiniCard`, `FeatureIcon` y el hook de aparición. No se exportan.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de escribir interfaz se carga `/frontend-design`, como pide `CLAUDE.md`, con la copia exacta como límite.

1. **Mover la Biblioteca.** Crear `app/biblioteca/page.tsx` con `<Library />`. `app/page.tsx` sigue mostrando la Biblioteca por ahora. Prueba: `/biblioteca` y `/` muestran la Biblioteca.
2. **Redirigir los destinos.** Cambiar a `/biblioteca` los cinco `router.push("/")` listados en Rutas. Prueba: VOLVER AL VAULT desde un detalle abre `/biblioteca`.
3. **Menú.** En `components/nav.tsx`, añadir Inicio (`/`) y Acerca de (`/acerca`) en escritorio y móvil, en el orden del template. Biblioteca apunta a `/biblioteca` y el logo a `/`. Ajustar los estados activos según las reglas de navegación. Prueba: los cuatro enlaces navegan y Acerca de muestra la 404.
4. **CSS.** Copiar a `app/globals.css`, dentro de `@layer components` y con la misma sangría del resto, los bloques `HOME PAGE` (líneas 930–1070), `ACTIVITY` y `PRICING` (líneas 1621–1730) de `home-about/styles.css`. Prueba: `npm run build` pasa y la Biblioteca se ve igual.
5. **Inicio, hero y características.** Crear `components/home.tsx` (`"use client"`) con el hook de aparición, `FloatingSilhouettes`, `FeatureIcon`, el hero y la sección `// 01`. `app/page.tsx` pasa a renderizar `<Home />`. Prueba: `/` muestra el hero y las cuatro tarjetas aparecen al hacer scroll.
6. **Inicio, juegos y estadísticas.** Añadir `MiniCard`, la sección `// 02` con 6 tarjetas y el bloque de estadísticas. Prueba: pulsar una tarjeta abre su detalle.
7. **Inicio, actividad, precios y CTA final.** Añadir las secciones `// 03` y `// 04` y el CTA final. Prueba: VER SALÓN abre `/salon` y EMPEZAR GRATIS abre `/acceso`.

### Reglas de navegación

- Los enlaces del menú, en escritorio y en móvil, usan `next/link`, como en SPEC 01.
- Los botones y tarjetas de Inicio conservan su marcado y navegan con `useRouter`.
- `Inicio` aparece activo solo en `/`.
- `Biblioteca` aparece activo en `/biblioteca`, `/juegos/[id]` y `/juegos/[id]/jugar`.
- `Acerca de` aparece activo en `/acerca`.
- Abrir un enlace del panel móvil cierra el panel.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/` carga sin errores ni avisos de hidratación en la consola.
- [ ] A 1440 px y a 390 px de ancho, Inicio muestra los mismos textos, colores y distribución que `home-about/arcade-vault-standalone.html`.
- [ ] Las pantallas de SPEC 01 se ven igual que antes de este cambio.
- [ ] `app/globals.css` no contiene los bloques `ABOUT PAGE` ni `GAMEPAD`.

**Navegación**

- [ ] `/`, `/biblioteca` y `/acerca` se pueden abrir directamente y recargar.
- [ ] `/` muestra Inicio y `/biblioteca` muestra la Biblioteca con sus 8 tarjetas.
- [ ] `/acerca` muestra la 404 con el tema.
- [ ] El menú de escritorio muestra Inicio, Biblioteca, Salón de la Fama y Acerca de, en ese orden.
- [ ] El panel móvil muestra esos cuatro enlaces y después el de cuenta.
- [ ] El logo lleva a `/`.
- [ ] El enlace activo sigue las reglas de navegación de esta spec.
- [ ] VOLVER AL VAULT (detalle, modal del reproductor y 404), VOLVER A LA BIBLIOTECA (salón) y enviar el formulario de acceso llevan a `/biblioteca`.
- [ ] JUGAR COMO INVITADO lleva a `/biblioteca` sin usuario.

**Inicio**

- [ ] El hero muestra `▸ INSERTA UNA MONEDA_` con el guion bajo parpadeando, el título en tres líneas y las ocho siluetas flotando.
- [ ] Las secciones con `.reveal` empiezan ocultas y aparecen al entrar en pantalla.
- [ ] `// 01` muestra 4 tarjetas de características con sus iconos.
- [ ] `// 02` muestra 6 tarjetas, de BLOQUE BUSTER en adelante en el orden de `GAMES`, y cada una abre `/juegos/[id]`.
- [ ] El bloque de estadísticas muestra `12+`, `MILES` y `GLOBAL`.
- [ ] `ÚLTIMAS PUNTUACIONES` muestra 7 filas con las puntuaciones formateadas en `es-ES` y el prefijo `+`.
- [ ] `TOP JUGADORES · HOY` muestra 5 filas, con las tres primeras destacadas y barras de ancho decreciente.
- [ ] `// 04` muestra la tarjeta `JUGADOR VAULT` con `$0`, 6 ventajas, el sello `FREE PLAY` y 3 preguntas frecuentes.
- [ ] Cada botón de Inicio lleva al destino de la tabla de Rutas.

## Decisiones

- **Sí:** Inicio en `/` y Biblioteca en `/biblioteca`. Coincide con el template, donde el logo lleva a Inicio. Lo eligió el usuario frente a dejar Inicio en `/inicio`.
- **Sí:** los destinos que en el template van a `biblioteca` pasan a `/biblioteca`, aunque hoy apunten a `/`. Así se mantiene el comportamiento del template.
- **Sí:** la 404 también vuelve a `/biblioteca`. Su botón dice VOLVER AL VAULT, el mismo texto que en el detalle.
- **Sí:** Acerca de enlaza a `/acerca` aunque la ruta no exista. Cuando llegue su spec no hará falta tocar el menú.
- **No:** Acerca de visible pero sin acción. Habría que cambiar el menú después.
- **Sí:** copiar a `globals.css` solo los bloques HOME PAGE, ACTIVITY y PRICING. ABOUT llegará con su spec y GAMEPAD no se usa en Inicio.
- **No:** copiar la hoja de estilos completa. Dejaría CSS que ninguna pantalla usa.
- **Sí:** copia exacta de los textos. Se mantienen `12+ JUEGOS` aunque hay 8 y las menciones a Arkanoid, Tetris y Snake. En el ticker, los juegos se escriben como en el template (`Caída`, `Glotón`) y no como sus títulos en `GAMES` (`CAÍDA`, `GLOTÓN`). Lo eligió el usuario, siguiendo el criterio de SPEC 01.
- **Sí:** listas de actividad, top y precios como arreglos literales en `components/home.tsx`. Son decorativas y no las usa otra pantalla.
- **No:** mover esas listas a `lib/data.ts`. Se hará cuando existan rankings reales.
- **Sí:** un solo componente cliente `components/home.tsx` con `app/page.tsx` como página de servidor. Sigue el patrón de `library.tsx` y `game-detail.tsx`.

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| Las secciones `.reveal` tienen opacidad 0 hasta que corre el `IntersectionObserver`. Sin JavaScript, o si el efecto falla, quedan invisibles. | Se acepta, igual que en el template. El hook se registra en `useEffect` al montar Inicio, también al llegar por navegación del cliente. |
| Al volver a `/` por navegación del cliente, el observador anterior podría haberse desconectado. | El hook desconecta el observador al desmontar y crea uno nuevo en cada montaje. |
| Los bloques CSS nuevos podrían pisar clases que ya existen, como `.hero-eyebrow`, `.kicker` o `.stat-*`. | Comprobarlo con grep al copiar. El criterio de aceptación exige que las pantallas de SPEC 01 no cambien. |
| Los enlaces externos o favoritos a `/` esperan la Biblioteca. | Se acepta. La app aún no está publicada. |

## Lo que **no** está en esta spec

- La pantalla Acerca de y su CSS.
- El bloque CSS GAMEPAD.
- Datos reales en actividad, top o estadísticas.
- Correcciones de texto o de diseño respecto al template.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
