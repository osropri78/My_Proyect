# Handball Coach — App personal instalable, sin ChatGPT Sites, con Gemini

Fecha: 2026-12-20 · Estado: aprobado por el usuario («ok») · Código de partida: `Handball_Coach/` (revisión 08c97b5 exportada de ChatGPT Sites)

## Intención

Handball Coach es el cuaderno digital de un entrenador de balonmano (equipos, jugadores, entrenamientos, ejercicios, pizarra táctica, partidos en directo, estadísticas, rivales). Hoy vive en ChatGPT Sites: el inicio de sesión lo da ChatGPT y los datos están en la base de datos de Sites.

El usuario quiere:

- Una app **personal** (un único usuario: él) que use en **cualquier dispositivo**: móvil a pie de pista, tablet, ordenador en casa, con los mismos datos.
- Que **no dependa de ChatGPT** ni de su plataforma.
- **Entrar con su cuenta de Google.**
- Usar **la IA de Google (Gemini)** dentro de la app.

## Objetivos

1. App instalable desde el navegador (PWA) en Android, iOS, Windows, macOS y Linux: icono propio, pantalla completa.
2. Funciona **sin conexión**: se abre, se consulta y se edita sin red; sincroniza sola al recuperarla.
3. Sincronización entre dispositivos a través de un servidor propio del usuario.
4. Acceso restringido: solo la cuenta de Google del usuario puede abrir la app y su API.
5. Asistente con Gemini para: planificar entrenamientos, analizar partidos y preparar el plan contra un rival.
6. Corregir los fallos detectados en la revisión de código (ver «Correcciones incluidas»).
7. Vista de partido usable en el móvil durante el juego.

## No objetivos

- Publicar en Google Play o App Store.
- Varios usuarios, equipos compartidos, roles o invitaciones.
- Edición simultánea en dos dispositivos con fusión de cambios (se mantiene el modelo de documento único con detección de conflicto).
- Reescribir la interfaz o cambiar su aspecto general.
- Asistente disponible sin conexión.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que la app quede atada a otro proveedor de IA concreto sin posibilidad de cambiarlo: Gemini va detrás de una interfaz sustituible.
- Que la clave de Gemini llegue al navegador o al repositorio.
- Que un cambio hecho en el pabellón sin cobertura se pierda.
- Que alguien distinto del usuario pueda leer o escribir datos (p. ej. por la URL `*.workers.dev` sin protección).
- Que cueste dinero en uso normal: todo debe caber en los planes gratuitos de Cloudflare y Google AI Studio.

## Restricciones

- Alojamiento: cuenta gratuita de Cloudflare del usuario (Workers + recursos estáticos + D1).
- Acceso: Cloudflare Access (Zero Trust, gratis hasta 50 usuarios) con Google como proveedor de identidad y una política que permite solo el correo del usuario. No hace falta dominio propio: se protege la URL `*.workers.dev` del Worker (opción «Cloudflare Access» en la configuración del Worker) y se desactivan las URL de vista previa sin proteger.
- Idioma: toda la interfaz, mensajes de error y respuestas de la IA en español.
- IA: Gemini API con clave de Google AI Studio guardada como secreto del Worker. Aviso al usuario: en la cuota gratuita Google puede usar las peticiones para mejorar sus modelos.
- Datos actuales: el usuario puede exportarlos desde la app publicada (Ajustes → Exportar copia) e importarlos en la nueva. No hay migración automática desde Sites.
- Tamaño del documento de datos: máx. 1,5 MB (igual que ahora).

## Enfoques considerados

| Enfoque | Ventajas | Inconvenientes |
|---|---|---|
| A. Solo local (PWA estática, sin servidor) | Lo más simple, sin mantenimiento | No sincroniza entre dispositivos; no permite IA sin exponer la clave |
| **B. PWA + servidor propio en Cloudflare (elegido)** | Misma tecnología que ya usa la app; sincroniza; guarda la clave de Gemini en el servidor; gratis | El usuario crea una cuenta de Cloudflare y configura Access una vez |
| C. PWA + sincronización con Google Drive | Sin servidor propio | Más complejo (registro OAuth en Google), y la IA seguiría necesitando servidor |

El usuario eligió B, con acceso por cuenta de Google y Gemini en el asistente.

## Decisiones de construcción (decididas por Claude; el usuario delegó el «cómo»)

1. **Sustituir la plantilla de Sites por Vite + React (SPA) + un Worker de Cloudflare.** Motivo: la plantilla actual (vinext beta + complementos de Sites + conectores) depende de Sites y es mucho más compleja de lo que necesita una app de una sola página que ya es 100 % cliente. Estructura propuesta:
   - `Handball_Coach/src/` — interfaz (código actual de `app/coach.tsx` dividido en módulos), `globals.css` reutilizado.
   - `Handball_Coach/worker/` — API (`/api/state`, `/api/ai/*`), verificación de Access, proveedor de IA.
   - `wrangler.jsonc` — Worker con recursos estáticos (`assets`, modo SPA) y base D1 `DB`.
   - Se eliminan: `scripts/` de Sites, `.openai/`, `lib/connector*`, `components/ui/*` sin uso, `examples/`, dependencias sin uso, `app/chatgpt-auth.ts`.
2. **Base de datos:** misma tabla `coach_workspace` (documento JSON + `revision`). Se mantiene la clave `user_id`, que pasa a ser el correo verificado por Access. Consultas SQL directas sobre D1 (sin Drizzle: es una sola tabla).
3. **Verificación de acceso en el Worker:** validar la cabecera `Cf-Access-Jwt-Assertion` (firma con las claves públicas del equipo de Access, `aud` y caducidad) con la librería `jose`, y comprobar que el correo coincide con `ALLOWED_EMAIL`. No fiarse solo de `Cf-Access-Authenticated-User-Email`. Variables: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ALLOWED_EMAIL`. En desarrollo local, `DEV_USER_EMAIL` sustituye la verificación (solo si `ACCESS_AUD` no está definido y la petición es a `localhost`).
4. **Sin conexión (PWA):** `manifest.webmanifest` (con `crossorigin="use-credentials"`, porque Access protege también ese archivo) e iconos generados a partir de `favicon.svg`; *service worker* propio: precarga de la app (HTML, JS, CSS, iconos) y estrategia «red primero, caché si falla» para el HTML. La API nunca se cachea en el *service worker*.
5. **Datos en el dispositivo:** se guarda la última copia sincronizada y los cambios pendientes por usuario (`hb-cache:<correo>`, `hb-pending:<correo>`) en `localStorage`. Al abrir sin conexión se muestra la última copia conocida y se puede editar; al volver la red se envía.
   - Al abrir sin red no se conoce el usuario: se usa el último usuario recordado en el dispositivo (`hb-last-user`). El servidor rechaza cualquier escritura cuyo `owner` no coincida con el usuario verificado (protección contra mezclar cuentas).
6. **Sesión de Access caducada:** las llamadas a la API reciben una redirección al inicio de sesión de Access (el `fetch` falla o devuelve HTML). El cliente lo detecta, conserva los cambios pendientes y muestra «Sesión caducada · Entrar de nuevo» (recarga la página para pasar por el inicio de sesión de Google). Recomendar al usuario una duración de sesión larga en Access (p. ej. 1 mes).
7. **IA sustituible:** `worker/ai/provider.ts` define `generateJson(prompt, schema)`; `worker/ai/gemini.ts` lo implementa con `generateContent` y salida JSON estructurada. Proveedor y modelo por variables (`AI_PROVIDER=gemini`, `GEMINI_MODEL`, por defecto `gemini-flash-latest`); clave en el secreto `GEMINI_API_KEY`. Las respuestas se validan con zod antes de devolverlas al cliente.
8. **Asistente (con conexión):**
   - *Planificar entrenamiento:* entrada objetivo, duración, categoría del equipo; envía la biblioteca de ejercicios (nombre, categoría, duración, objetivo). Devuelve título, objetivo y bloques `{minutos, nombre, notas}` que suman la duración; se muestra como propuesta editable y se guarda como sesión.
   - *Analizar partido:* desde la ficha del partido; envía marcador, acciones y estadísticas por dorsal y posición (sin nombres de jugadores). Devuelve un resumen, puntos fuertes, puntos a mejorar y observaciones por jugador.
   - *Plan contra rival:* desde la ficha del rival; envía sus notas (sistema, fortalezas, debilidades). Devuelve un plan de partido que se puede copiar al campo «Plan de partido».
   - Si no hay conexión o falla la IA: mensaje claro; se conserva la propuesta por reglas actual como alternativa en la planificación.
   - Privacidad: los nombres de los jugadores no se envían a Gemini; se sustituyen por dorsal y posición y se vuelven a poner al mostrar la respuesta.
9. **Partido en el móvil:** en pantallas estrechas, marcador y cronómetro fijos arriba, botones de acción grandes en cuadrícula, selector de jugador por dorsales; bloqueo de pantalla encendida (Wake Lock API) mientras el cronómetro corre, si el navegador lo admite.

## Correcciones incluidas (de la revisión de código)

1. Cambios pendientes guardados por usuario y comprobación de `owner` en el servidor.
2. No se permite editar hasta haber cargado datos (de la nube o de la caché del dispositivo); los datos de ejemplo solo aparecen si la cuenta no tiene datos.
3. Respuestas antiguas de `GET` no sobrescriben cambios más nuevos (contador de secuencia y comprobación de `revision`).
4. Validación compartida con zod (`workspace-schema.ts`) al importar, al cargar de la nube/caché y en el servidor.
5. Errores 400/401/403 dejan de reintentarse sin fin: mensaje visible al usuario.
6. Cronómetro basado en marcas de tiempo (no se desvía con la pantalla bloqueada) y que sigue corriendo al cambiar de sección.
7. Un solo marcador de goles en contra: la acción «Gol encajado» suma al rival.
8. Registrar acciones en un partido finalizado no lo reabre; «Iniciar» pasa el partido a «En curso».
9. «Próximas actividades» solo muestra fechas desde hoy.
10. Al borrar un jugador se limpian su asistencia y sus evaluaciones (los eventos de partido se conservan como «Jugador eliminado» para no alterar marcadores).

## Entregables para el usuario

- Código en la rama `claude/zen-brown-whevi0`.
- `Handball_Coach/GUIA_INSTALACION_ES.md` reescrita: crear cuenta de Cloudflare, crear la base D1, configurar Access con Google y su correo, conseguir la clave de Gemini, publicar (`npm run deploy`), instalar la app en cada dispositivo, pasar los datos desde la versión de Sites.

## Qué queda en manos de quien lo construya

- División exacta de `coach.tsx` en módulos y nombres de archivos.
- Texto de las instrucciones (prompts) enviadas a Gemini.
- Diseño de los iconos de la PWA a partir del favicon actual.
- Pruebas: lógica pura (validación, estadísticas, cronómetro, sincronización) con Vitest; API del Worker con pruebas sobre los manejadores.

## Comprobaciones antes de entregar

- `npm run build` y `npm test` pasan.
- La app arranca en local (`wrangler dev`) con usuario de desarrollo; se crea, edita y sincroniza un registro; recargar sin red muestra los datos y permite editar; al volver la red se sincroniza.
- Capturas en tamaño móvil y escritorio.
- No se puede probar desde aquí: Cloudflare Access real y Gemini real (no hay cuenta ni clave); se prueban con dobles y se indica al usuario.
