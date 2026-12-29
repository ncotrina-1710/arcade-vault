# SPEC 03 — Acerca de y formulario de contacto

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-22
> **Objetivo:** Portar a `/acerca`, como copia exacta, la pantalla Acerca de de `references/templates/home-about/` y hacer que su formulario de contacto envíe un correo real al equipo con Resend.

## Alcance

**Incluye:**

- Pantalla Acerca de en `/acerca` con las tres partes de `about.jsx`, en este orden:
  - Hero `▸ ACERCA DE` con el título, la misión y las tres tarjetas destacadas con `HighlightIcon`.
  - Divisor con 24 píxeles parpadeantes.
  - Sección `▸ CONTACTO` con la intro, los tres consejos y el formulario.
- Animación de aparición al hacer scroll (`.reveal` → `.in`), como en Inicio.
- Validación en el cliente igual que el template: si un campo está vacío tras recortar, el formulario hace shake y no se envía.
- Envío real con una Server Action que llama al SDK oficial `resend`.
- Validación en el servidor: campos obligatorios, formato de email y longitudes máximas.
- Estado de envío: el botón muestra `▶  ENVIANDO…` y queda deshabilitado.
- Estado de error: shake y una línea de error bajo el botón, conservando lo escrito.
- Estado de éxito: la terminal `VAULT-OS // TERMINAL` del template, solo cuando Resend confirma el envío.
- Variables de entorno `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`, documentadas en `.env.template`.
- Bloque CSS `ABOUT PAGE` de `references/templates/home-about/styles.css` añadido a `app/globals.css`, más una regla para la línea de error.

**Fuera de alcance (para futuras specs):**

- Correo de confirmación automático al jugador.
- Plantilla HTML del correo (React Email o HTML a mano).
- Honeypot, CAPTCHA o rate limit por IP.
- Guardar los mensajes en una base de datos.
- Verificar un dominio propio en Resend.
- El bloque CSS `GAMEPAD` y sus variantes de tema.
- Corregir textos del template o mejorar su diseño o accesibilidad, salvo los estados de envío y error.
- Framework de tests.

## Modelo de datos

```ts
// app/acerca/actions.ts
export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; message: string };
```

Campos del formulario (`FormData`), con los mismos nombres que el estado del template:

| Campo   | Obligatorio | Máximo | Regla extra              |
| ------- | ----------- | ------ | ------------------------ |
| `name`  | Sí          | 80     | Se recorta con `trim()`  |
| `email` | Sí          | 254    | Formato `algo@algo.algo` |
| `msg`   | Sí          | 2000   | Se recorta con `trim()`  |

Variables de entorno (en `.env.local`, ignorado por git):

| Variable             | Obligatoria | Valor por defecto                      |
| -------------------- | ----------- | -------------------------------------- |
| `RESEND_API_KEY`     | Sí          | —                                      |
| `CONTACT_TO_EMAIL`   | Sí          | —                                      |
| `CONTACT_FROM_EMAIL` | No          | `Arcade Vault <onboarding@resend.dev>` |

Correo enviado al equipo:

- **from:** `CONTACT_FROM_EMAIL`.
- **to:** `CONTACT_TO_EMAIL`.
- **replyTo:** el email del jugador.
- **subject:** `[Arcade Vault] Mensaje de <nombre>`.
- **text:** texto plano con nombre, email y mensaje, uno por línea.

Mensajes de error que ve el jugador:

| Caso                                       | Texto                                                      |
| ------------------------------------------ | ---------------------------------------------------------- |
| Falla la validación del servidor           | `[ERR] Revisa los campos e inténtalo de nuevo.`            |
| Faltan variables de entorno o falla Resend | `[ERR] No se pudo enviar el mensaje. Inténtalo más tarde.` |

El detalle técnico del fallo se registra con `console.error` en el servidor. Nunca se envía al cliente.

## Correspondencia de archivos

| Template                             | Destino                                       |
| ------------------------------------ | --------------------------------------------- |
| `home-about/about.jsx`               | `app/acerca/page.tsx`, `components/about.tsx` |
| — (envío simulado en `onSubmit`)     | `app/acerca/actions.ts`                       |
| `home-about/styles.css` (ABOUT PAGE) | `app/globals.css`                             |
| —                                    | `.env.template`                               |

- `app/acerca/page.tsx` es una página de servidor que renderiza `<About />`.
- `components/about.tsx` es `"use client"` e incluye `HighlightIcon` y el hook de aparición. No los exporta.
- `app/acerca/actions.ts` empieza con `"use server"` y exporta `sendContact(prev: ContactState, formData: FormData): Promise<ContactState>` y el tipo `ContactState`.
- El formulario usa `useActionState(sendContact, { status: "idle" })` de React 19. `isPending` controla el botón.

## Plan de implementación

Cada paso deja la app funcionando con `npm run dev`. Antes de escribir interfaz se carga `/frontend-design`, como pide `CLAUDE.md`, con la copia exacta como límite. Antes de escribir la Server Action se lee la guía de Server Actions/formularios en `node_modules/next/dist/docs/`.

1. **CSS.** Copiar a `app/globals.css`, dentro de `@layer components` y con la misma sangría del resto, el bloque `ABOUT PAGE` de `home-about/styles.css` (líneas 1071–1147). No copiar `/* misc */ .divider`, que ya existe. Prueba: `npm run build` pasa e Inicio se ve igual.
2. **Página Acerca de, hero y divisor.** Crear `components/about.tsx` con el hook de aparición, `HighlightIcon`, el hero y el divisor. Crear `app/acerca/page.tsx`. Prueba: `/acerca` ya no muestra la 404 y el menú marca Acerca de como activo.
3. **Contacto con envío simulado.** Añadir la sección de contacto copiada del template: intro, consejos, formulario con shake y terminal de éxito, con el `onSubmit` local del template. Prueba: enviar con campos vacíos hace shake; con todo relleno aparece la terminal y ENVIAR OTRO MENSAJE vuelve al formulario vacío.
4. **Server Action.** Instalar `resend`. Crear `app/acerca/actions.ts` con `ContactState`, la validación y la llamada a `resend.emails.send`. Completar `.env.template` (ya existe y es la única plantilla que `.gitignore` permite) con las tres variables y sus comentarios. Prueba: `npm run build` pasa sin `.env.local`.
5. **Conectar el formulario.** Cambiar el formulario a `action` + `useActionState`. Añadir `name` a los inputs y conservar el shake del cliente antes de enviar. Mostrar `▶  ENVIANDO…` mientras `isPending`. Mostrar la terminal con el nombre devuelto en éxito. En error, hacer shake y mostrar la línea de error, conservando lo escrito. Añadir en `globals.css` la regla de la línea de error con `var(--mono)` y el rojo/magenta del tema. Prueba: con `.env.local` válido llega el correo; sin él se ve la línea de error.

## Criterios de aceptación

**General**

- [ ] `npm run lint` y `npm run build` terminan sin errores, también sin `.env.local`.
- [ ] `/acerca` carga sin errores ni avisos de hidratación en la consola.
- [ ] A 1440 px y a 390 px de ancho, Acerca de muestra los mismos textos, colores y distribución que `home-about/arcade-vault-standalone.html`.
- [ ] Inicio y las pantallas de SPEC 01 se ven igual que antes de este cambio.
- [ ] `app/globals.css` no contiene el bloque `GAMEPAD`.
- [ ] `.env.template` existe con `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`, y `.env.local` no está en git.
- [ ] `RESEND_API_KEY` no aparece en ningún archivo enviado al navegador.

**Acerca de**

- [ ] `/acerca` se puede abrir directamente y recargar.
- [ ] El enlace Acerca de del menú aparece activo en `/acerca`.
- [ ] El hero muestra `▸ ACERCA DE`, `ACERCA DE ARCADE VAULT`, el párrafo de misión y las tres tarjetas con icono de corazón, navegador y planta.
- [ ] El divisor muestra 24 píxeles parpadeando y aparece al entrar en pantalla.
- [ ] La sección de contacto muestra `CONTÁCTANOS`, el texto de intro y los tres consejos con su LED verde, amarillo y magenta.

**Formulario**

- [ ] Enviar con algún campo vacío o solo con espacios hace shake y no llama al servidor.
- [ ] Mientras se envía, el botón muestra `▶  ENVIANDO…` y no se puede pulsar otra vez.
- [ ] Con `.env.local` válido, enviar el formulario hace llegar un correo a `CONTACT_TO_EMAIL` con el asunto `[Arcade Vault] Mensaje de <nombre>`.
- [ ] Responder a ese correo desde el cliente de correo se dirige al email del jugador.
- [ ] Tras un envío correcto aparece la terminal con `GRACIAS, <NOMBRE EN MAYÚSCULAS>.` y el cursor parpadeando.
- [ ] ENVIAR OTRO MENSAJE vuelve al formulario con los tres campos vacíos.
- [ ] Sin `RESEND_API_KEY`, enviar muestra `[ERR] No se pudo enviar el mensaje. Inténtalo más tarde.`, hace shake y conserva lo escrito.
- [ ] Un mensaje de más de 2000 caracteres enviado al servidor devuelve `[ERR] Revisa los campos e inténtalo de nuevo.` y no envía correo.

## Decisiones

- **Sí:** Server Action en `app/acerca/actions.ts`. Es lo idiomático en Next 16 y no expone un endpoint público. Lo eligió el usuario.
- **No:** Route Handler `POST /api/contacto`. Más código y más superficie expuesta.
- **Sí:** SDK oficial `resend`. Tipado y con errores devueltos como `{ data, error }`. Lo eligió el usuario.
- **No:** `fetch` directo a la API REST. Habría que tipar y manejar errores a mano.
- **Sí:** remitente y destinatario en variables de entorno, con `onboarding@resend.dev` como remitente por defecto. Al verificar un dominio solo cambia `.env.local`. Lo eligió el usuario.
- **Sí:** correo en texto plano con `replyTo` al jugador. Sin riesgo de inyección HTML y se responde directo. Lo eligió el usuario.
- **No:** plantilla con React Email. Más dependencias y diseño; va en otra spec si llega.
- **No:** correo de confirmación al jugador. Con `onboarding@resend.dev` Resend solo entrega al correo del dueño de la cuenta. Lo eligió el usuario.
- **Sí:** estados de envío y error mínimos con el estilo del template. Evitan el doble envío y los fallos silenciosos. Es la única desviación respecto a la copia exacta. Lo eligió el usuario.
- **No:** terminal de error con REINTENTAR. Añade diseño que no está en el template.
- **Sí:** validación en el servidor con longitudes máximas y sin librerías. El cliente se puede saltar. Lo eligió el usuario.
- **No:** honeypot ni rate limit por IP. El usuario no los eligió; el rate limit en memoria no es fiable en serverless.
- **Sí:** si faltan variables, error controlado al enviar y no en el build. La página carga y el build pasa en entornos sin claves. Lo eligió el usuario.
- **Sí:** mensajes de error genéricos al jugador y detalle en `console.error`. No se filtran datos internos.
- **Sí:** documentar las variables en `.env.template`, que ya existía y es la única plantilla que `.gitignore` deja versionar (`.env*` con la excepción `!.env.template`). Lo eligió el usuario durante la implementación.
- **No:** `.env.example`. `.gitignore` lo ignora y habría dos plantillas.
- **Sí:** copiar el bloque `ABOUT PAGE` sin `/* misc */ .divider`, que ya está en `globals.css`.
- **Sí:** copia exacta de los textos del template, siguiendo el criterio de SPEC 01 y 02.
- **Sí:** `components/about.tsx` cliente con `app/acerca/page.tsx` de servidor. Sigue el patrón de `home.tsx`.

## Riesgos

| Riesgo                                                                                                                       | Mitigación                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Con `onboarding@resend.dev`, Resend solo entrega a la dirección de la cuenta. Si `CONTACT_TO_EMAIL` es otra, el envío falla. | Documentarlo en `.env.template`. El fallo se ve como error controlado y queda en `console.error`.                        |
| `@keyframes shake` y `pxblink` son nuevos y podrían chocar con nombres futuros.                                              | Hoy no existen en `globals.css` (comprobado con grep).                                                                   |
| Las clases `.field` y `.btn.ghost` ya existen por la pantalla de acceso; el bloque nuevo podría alterarlas.                  | El bloque solo añade reglas bajo `.contact-form`. El criterio exige que SPEC 01 no cambie.                               |
| La API key podría acabar en el bundle del cliente si se importa mal.                                                         | Solo `app/acerca/actions.ts` lee `process.env.RESEND_API_KEY`, y empieza con `"use server"`. Sin prefijo `NEXT_PUBLIC_`. |
| El formulario es público y sin protección anti-spam.                                                                         | Se acepta por ahora. Honeypot y rate limit quedan para otra spec.                                                        |
| Con `useActionState`, un error no debe borrar lo escrito.                                                                    | Los inputs siguen controlados con el estado `form` del template y solo se vacían con ENVIAR OTRO MENSAJE.                |

## Lo que **no** está en esta spec

- Correo de confirmación al jugador.
- Plantilla HTML del correo.
- Honeypot, CAPTCHA o rate limit.
- Base de datos de mensajes.
- Dominio verificado en Resend.
- El bloque CSS GAMEPAD.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
