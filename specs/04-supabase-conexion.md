# SPEC 04 — Conexión con Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 03
> **Fecha:** 2026-12-23
> **Objetivo:** Conectar la app de Next.js con el proyecto de Supabase `djmoosncrquaglsqikvp` mediante clientes de navegador y servidor y un proxy de sesión, sin crear nada en la base de datos ni cambiar la interfaz.

## Alcance

**Incluye:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Cliente de Supabase para el navegador (`lib/supabase/client.ts`).
- Cliente de Supabase para el servidor, con las cookies de Next.js (`lib/supabase/server.ts`).
- Función `updateSession` (`lib/supabase/proxy.ts`) y `proxy.ts` en la raíz que refresca la sesión en cada petición.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, documentadas en `.env.template`.
- Degradación sin variables de entorno: el build pasa y la app funciona igual que hoy.

**Fuera de alcance (para futuras specs):**

- Crear tablas, migraciones, políticas RLS, funciones o triggers en la base de datos.
- Carpeta `supabase/`, CLI de Supabase y tipos generados (`database.types.ts`).
- Autenticación con Supabase Auth: `/acceso` y `lib/user.ts` siguen con `localStorage`.
- Redirecciones o rutas protegidas en el proxy.
- Puntuaciones, catálogo de juegos o mensajes de contacto en Supabase.
- Cualquier cambio de interfaz.
- Stack local de Supabase con Docker.
- Framework de tests.

## Modelo de datos

Esta funcionalidad no introduce estructuras de datos ni crea nada en la base de datos. El proyecto remoto sigue sin tablas en `public`.

Variables de entorno (en `.env.local`, ignorado por git):

| Variable                               | Obligatoria | Valor                                      |
| -------------------------------------- | ----------- | ------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | Sí          | `https://djmoosncrquaglsqikvp.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí          | La clave `sb_publishable_...` del proyecto |

Ninguna de las dos es secreta: ambas llegan al navegador. No se usa la clave `secret` ni la `service_role`.

## Correspondencia de archivos

| Archivo                  | Cambio | Contenido                                                                              |
| ------------------------ | ------ | -------------------------------------------------------------------------------------- |
| `package.json`           | Cambia | `@supabase/supabase-js` y `@supabase/ssr`                                              |
| `.env.template`          | Cambia | Las dos variables de Supabase con comentarios, tras las de Resend                      |
| `lib/supabase/env.ts`    | Nuevo  | `getSupabaseEnv()`: devuelve `{ url, key }` o `null` si falta alguna variable          |
| `lib/supabase/client.ts` | Nuevo  | `createClient()` con `createBrowserClient`                                             |
| `lib/supabase/server.ts` | Nuevo  | `createClient()` async con `createServerClient` y `await cookies()`                    |
| `lib/supabase/proxy.ts`  | Nuevo  | `updateSession(request)`: crea el cliente con las cookies y llama a `auth.getClaims()` |
| `proxy.ts`               | Nuevo  | Exporta `proxy` que llama a `updateSession`, y un `matcher` con exclusión de estáticos |

- Los clientes se crean dentro de funciones, nunca al importar el módulo.
- `createClient()` del navegador y del servidor lanzan un error claro si `getSupabaseEnv()` devuelve `null`. Hoy nadie los llama.
- `updateSession` devuelve `NextResponse.next()` sin tocar la petición si `getSupabaseEnv()` devuelve `null`.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de escribir `proxy.ts` se lee `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` (en Next 16, `middleware` está obsoleto y se llama `proxy`). Antes de escribir los clientes se consulta la guía actual de `@supabase/ssr` para Next.js con el MCP `search_docs`.

1. **Dependencias y entorno.** Instalar `@supabase/supabase-js` y `@supabase/ssr`. Añadir las dos variables a `.env.template` con sus comentarios. El usuario rellena `.env.local` con la URL y la publishable key, que se obtienen con el MCP (`get_project_url`, `get_publishable_keys`) o en el dashboard. Prueba: `npm run build` pasa.
2. **Clientes.** Crear `lib/supabase/env.ts`, `lib/supabase/client.ts` y `lib/supabase/server.ts`. Prueba: `npm run lint` y `npm run build` pasan sin `.env.local`.
3. **Proxy de sesión.** Crear `lib/supabase/proxy.ts` y `proxy.ts` en la raíz, con un `matcher` que excluya `_next/static`, `_next/image`, `favicon.ico` y los archivos de imagen. Prueba: todas las rutas cargan igual que antes, con y sin `.env.local`, y la consola de `next dev` no muestra errores de Supabase.
4. **Verificar la conexión.** Con `.env.local` válido, hacer una petición a `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/health` con la cabecera `apikey: <NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY>` (por ejemplo con `curl`). Prueba: responde `200`. No se añade código para esta comprobación.

## Criterios de aceptación

- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr`.
- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin `.env.local`.
- [ ] `.env.template` documenta `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, y `.env.local` no está en git.
- [ ] Existen `lib/supabase/env.ts`, `client.ts`, `server.ts` y `proxy.ts`, y `proxy.ts` en la raíz.
- [ ] Ningún módulo de `lib/supabase/` crea un cliente al importarse.
- [ ] Con `.env.local` válido, `/auth/v1/health` responde `200` con la publishable key.
- [ ] Con y sin `.env.local`, todas las pantallas cargan igual que antes, sin errores ni avisos de hidratación en la consola.
- [ ] Las peticiones a `_next/static` y `_next/image` no pasan por el proxy.
- [ ] El código no contiene ninguna clave `secret` ni `service_role`.
- [ ] El proyecto remoto sigue sin tablas en `public` (`list_tables`) y sin migraciones (`list_migrations`).
- [ ] `/acceso`, el nav, el reproductor y el Salón de la Fama funcionan igual que antes, con `localStorage`.

## Decisiones

- **Sí:** solo la conexión con Supabase, sin nada en la base de datos. Lo pidió el usuario tras revisar una primera versión que incluía Auth y la tabla `profiles`.
- **No:** Auth ni tabla `profiles` en esta spec. Van en su propia spec. Lo eligió el usuario.
- **No:** carpeta `supabase/`, CLI ni tipos generados. Sin tablas no aportan nada y llegarán con la primera spec que cree esquema. Lo eligió el usuario.
- **Sí:** proyecto remoto `djmoosncrquaglsqikvp` también en desarrollo, sin Docker. Lo eligió el usuario.
- **Sí:** publishable key (`sb_publishable_...`). Es la clave que Supabase recomienda hoy. Lo eligió el usuario.
- **No:** anon key JWT legacy.
- **Sí:** `@supabase/ssr` con clientes separados de navegador y servidor y un proxy de sesión. Es la integración oficial para el App Router y deja todo listo para Auth.
- **Sí:** el proxy solo refresca la sesión, sin redirecciones. No hay rutas protegidas.
- **Sí:** si faltan variables, el build pasa y la app funciona igual que hoy. Sigue el criterio de SPEC 03 con Resend.
- **Sí:** verificar la conexión con `/auth/v1/health` y `curl`, sin añadir código ni pantallas de prueba.

## Riesgos

| Riesgo                                                                                               | Mitigación                                                                                              |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| El proxy podría bloquear o ralentizar CSS, JS o imágenes.                                            | `matcher` con exclusión negativa de `_next/static`, `_next/image` y los recursos estáticos.             |
| Sin variables de entorno, crear un cliente lanzaría una excepción y rompería el build o las páginas. | Los clientes se crean dentro de funciones y `updateSession` deja pasar la petición si faltan variables. |
| El proxy añade una llamada a Supabase en cada petición aunque aún no haya usuarios.                  | `getClaims()` sin cookie de sesión no hace ninguna llamada de red. Se acepta.                           |
| La API de `@supabase/ssr` o la convención `proxy` pueden diferir de lo conocido.                     | Leer la documentación de Next 16 incluida y la guía actual de Supabase antes de escribir código.        |

## Lo que **no** está en esta spec

- Tablas, migraciones, RLS o cualquier cambio en la base de datos.
- CLI de Supabase y tipos generados.
- Autenticación con Supabase Auth.
- Rutas protegidas.
- Cambios de interfaz.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
