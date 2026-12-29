---
name: nuevo-juego
description: Diseña la spec de un juego real jugable en Arcade Vault, con motor en TypeScript, entrada en el catálogo (tabla games) y leaderboard, siguiendo el patrón de SPEC 05 (ASTEROIDES) y SPEC 06 (leaderboard). El juego puede partir de una referencia de references/started-games/ o de una idea original. Solo escribe la spec; la implementación va con /spec-impl.
disable-model-invocation: true
argument-hint: "<carpeta de referencia (03, tetris, 03-tetris) o idea del juego>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(git status:*), mcp__supabase__list_tables, mcp__supabase__list_migrations, mcp__supabase__execute_sql
---

# /nuevo-juego — Spec de un juego real con leaderboard

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera de la spec, no la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No existe references/started-games/"`

Motores ya portados:
!`ls games/ 2>/dev/null || echo "No existe la carpeta games/"`

Registro de motores actual:
!`cat games/registry.ts 2>/dev/null || echo "No existe games/registry.ts"`

---

Este skill produce **una spec** (`specs/NN-juego-<id>.md`) para añadir un juego real a Arcade Vault. **No escribes código, no aplicas migraciones y no tocas archivos fuera de `specs/`.** La spec resultante se revisa, se pasa a `Aprobado` y se implementa con `/spec-impl NN`.

El patrón a seguir ya está probado: SPEC 05 portó ASTEROIDES y SPEC 06 creó las tablas `games`/`scores` y el leaderboard. Un juego nuevo hereda guardado y ranking con solo tener motor registrado y `playable = true`. Tu trabajo es adaptar ese patrón al juego concreto y detectar lo que la plataforma todavía no soporta.

Lee antes de empezar, en este orden:

1. `checklist.md` (en este mismo directorio): lo que toda spec de juego debe cubrir.
2. `specs/05-juego-asteroides.md` y `specs/06-leaderboard-y-tabla-juegos.md`: forma, tono y nivel de detalle a imitar.
3. `.claude/skills/spec/SKILL.md`: el método de `/spec` (cómo preguntar, cuándo dejar de preguntar, cómo redactar y cómo guardar). Este skill es una especialización de `/spec` para juegos: donde este archivo no diga otra cosa, manda `/spec`.
4. `.claude/skills/spec/template.md`: estructura de secciones y reglas globales del documento.

Todo lo que escribas (preguntas, spec, mensajes) va en español.

## Fases

Sigue las fases en orden. No pases a la siguiente sin terminar la anterior.

### Fase 1 — Origen del juego

El argumento recibido es: `$ARGUMENTS`

- **Vacío:** muestra las referencias disponibles y pregunta si el juego parte de una de ellas o de una idea original. Espera la respuesta.
- **Coincide con una carpeta de `references/started-games/`** (por nombre completo `03-tetris`, número `03` o slug `tetris`): es un **port**. Ignora siempre `__MACOSX`.
- **Cualquier otra cosa:** es un **juego original** descrito por el usuario.

Si es un port, lee toda la carpeta de la referencia: `README.md`, `CLAUDE.md`, `index.html`, `style.css`, `game.js`, archivos auxiliares (`levels.js`, `assets/*.js`) y sus `specs/` si existen. Lista los assets binarios (imágenes, sonidos) sin abrirlos.

Si es original, no hay código que portar: las reglas, controles y puntuación salen de las preguntas de la Fase 4. Recuerda la norma: juegos originales o de un género conocido sí; recreaciones de un juego comercial concreto (nombre, personajes, arte, niveles) no.

### Fase 2 — Análisis

Del juego (referencia o idea) extrae y anota:

- Reglas, constantes y sistema de puntuación.
- Controles (teclas, ratón) y si alguna choca con las de la plataforma: `Space` empieza la partida en fase `ready`; `P` y `Escape` pausan.
- Resolución del canvas y proporción frente a `.crt-screen` (4:3).
- Si tiene vidas, nivel u otros marcadores, y qué HUD propio dibuja (siguiente pieza, líneas, temporizadores…).
- Globales, `document.getElementById`, overlays HTML y CSS que hay que eliminar o sustituir.
- Assets que habría que mover a `public/games/<id>/`.

Del estado actual de la plataforma lee:

- `games/types.ts`, `games/registry.ts` y un motor existente (`games/asteroides/engine.ts`) como modelo de port.
- `components/game-player.tsx`: HUD, overlays, teclas de plataforma, tamaño del canvas.
- `lib/data.ts` (`GAMES`), `supabase/migrations/` y `app/globals.css` (paleta y clases `cover-*`).
- En Supabase, con `execute_sql` y **solo `SELECT`**: `select id, title, playable, sort_order from games order by sort_order;` y, si se va a sustituir una entrada, `select count(*) from scores where game_id = '<id>';`. Si el MCP no está disponible, usa `lib/data.ts` y dilo en la spec.

### Fase 3 — Brechas de plataforma

Compara lo que el juego necesita con lo que `GamePlayer` y el registro soportan hoy. Revisa al menos los puntos de la sección **Plataforma** de `checklist.md` (leyenda de controles fija, tamaño de canvas fijo, HUD con vidas, conflictos de teclas, entrada por ratón).

Si alguna brecha existe, la spec incluye un **paso 1 de generalización de la plataforma** antes de portar el motor, con el criterio de que ASTEROIDES y los juegos simulados siguen igual. Si ya se generalizó en una spec anterior, no lo repitas: úsalo.

Resume al usuario lo encontrado (reglas, controles, brechas) en pocas líneas antes de preguntar.

### Fase 4 — Preguntas

Usa `AskUserQuestion`, como mucho 4 preguntas por tanda y con la opción recomendada primero. Pregunta solo lo que no se deduce del análisis. Temas habituales:

- **Catálogo:** si el juego se parece a una entrada simulada del catálogo (p. ej. un Tetris ≈ CAÍDA, un Arkanoid ≈ BLOQUE BUSTER), pregunta **siempre** si sustituir esa entrada (como ROCAS → ASTEROIDES) o añadir una nueva. Si se sustituye y hay `scores` para ese id, avisa de que el borrado en cascada los elimina.
- **Identidad:** id (también segmento de URL), título, `short`, `long`, categoría (`ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`), color (`cyan`, `magenta`, `green`, `yellow`), portada (`cover-*` existente o nueva), `best` y `plays`.
- **Reglas:** sin cambios respecto al original o con ajustes concretos.
- **Controles:** tecla de inicio si `Space` es de juego, teclas alternativas, ratón.
- **HUD:** qué marcadores van al HUD de React (`score`, `lives`, `level`) y qué indicadores propios se dibujan en el canvas.
- **Aspecto:** paleta neón del tema con glow (recomendado) o colores del original.
- **Assets y sonido:** dentro o fuera de alcance.

Repite tandas hasta que no quede nada ambiguo. Registra cada respuesta como decisión (`Lo eligió el usuario.`). Aplica también las categorías y el criterio de parada de la Fase 2 de `/spec`: deja de preguntar solo cuando sepas, sin suponer nada, qué archivos aparecen o cambian, cuál es el primer y el último paso ejecutable, y cómo se verifica que el juego está terminado.

### Fase 5 — Redacción

**Antes de crear el archivo de la spec, vuelve a leer `.claude/skills/spec/SKILL.md` y `.claude/skills/spec/template.md`** (aunque los hayas leído al empezar) y redacta siguiendo sus Fases 3 y 4. En concreto:

- **Modo de redacción** (Fase 3 de `/spec`): si con las respuestas puedes escribir todo sin suponer nada, escribe la spec completa y guárdala sin pedir confirmación por secciones. Solo si falta información, desarróllala sección por sección mostrando cada una y esperando confirmación.
- **Orden y contenido de las secciones** según `template.md`, con el tono y el nivel de detalle de SPEC 05 y SPEC 06, y evitando los errores comunes que lista `/spec` (criterios no verificables, pasos fuera del alcance, nombres no confirmados, saltarse las decisiones).
- **Guardado** (Fase 4 de `/spec`): numeración, fecha leída del contexto, estado `Borrador`, comprobar que las specs de `Depende de` existen, y crear `specs/.spec-config.yml` con el contenido por defecto de `/spec` solo si no existe.

Lo específico de un juego, que se suma a lo anterior:

- Cabecera: `# SPEC NN — Juego real <TÍTULO>`, `Estado: Borrador`, `Depende de: SPEC 05, SPEC 06` (y la spec que generalizó la plataforma, si existe), fecha de hoy y objetivo en una frase.
- `NN` = siguiente número libre en `specs/`. Nombre de archivo: `NN-juego-<id>.md` (este nombre sustituye al slug derivado del objetivo de `/spec`).
- Alcance, modelo de datos (entrada de `GAMES`, SQL de la migración, estado interno del motor, entrada del registro, paleta), correspondencia de archivos (origen → destino), plan de implementación en pasos que dejan la app funcionando, criterios de aceptación verificables, decisiones (sí/no con motivo), riesgos y "lo que no está".
- Cubre todos los puntos de `checklist.md` que apliquen; los que no apliquen, omítelos sin dejar huecos.

### Fase 6 — Cierre

Confirma como indica el paso final de la Fase 4 de `/spec`: ruta del archivo creado, recordatorio de que está en `Borrador` y hay que pasarlo a `Aprobado` tras revisarlo, aviso si se creó `specs/.spec-config.yml`, y siguiente paso `/spec-impl NN`. Añade una línea con las brechas de plataforma que la spec resuelve, si las hay. Detente ahí: no propongas implementar.

## Reglas

- No escribes código ni archivos fuera de `specs/`. No ejecutas `apply_migration` ni SQL que no sea `SELECT`.
- Las reglas duras de `/spec` (`.claude/skills/spec/SKILL.md`, sección "Hard rules") también aplican aquí.
- La spec no copia nombres, personajes, arte ni música de juegos comerciales. Los títulos del catálogo son propios (CAÍDA, BLOQUE BUSTER, ASTEROIDES…).
- La spec recuerda lo que pide `CLAUDE.md`: cargar `/frontend-design` antes de tocar UI y consultar `node_modules/next/dist/docs/` antes de usar APIs de Next.js.
- `GAMES` en `lib/data.ts` y la tabla `games` deben quedar iguales: cualquier cambio del catálogo toca los dos en la misma spec.
- Si algo del análisis no encaja con el contrato `CreateGame`, propón el cambio mínimo al contrato en la spec y pregúntalo; no lo des por hecho.
