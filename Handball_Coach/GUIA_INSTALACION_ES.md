# Handball Coach: guía de instalación

Esta guía deja la app funcionando en tu propia cuenta gratuita de Cloudflare, protegida con tu cuenta de Google y con el asistente de Gemini. Solo tú puedes entrar. Calcula una hora la primera vez.

Los menús de Cloudflare y Google cambian de nombre de vez en cuando. Si no encuentras un botón exactamente como aparece aquí, busca el más parecido; los pasos son los mismos.

## 1. Qué necesitas

- Un ordenador con Node.js 22 o superior (descárgalo de nodejs.org; comprueba la versión con `node -v`).
- Una cuenta gratuita de Cloudflare (dash.cloudflare.com).
- Una cuenta de Google. Sirve para entrar en la app y para crear la clave de Gemini.

Todo lo que se usa entra en los planes gratuitos: Workers, D1, Zero Trust (hasta 50 usuarios) y la cuota gratuita de Gemini.

## 2. Probar en tu ordenador

Abre una terminal en la carpeta `Handball_Coach` y ejecuta:

```
npm install
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

En Windows, si `cp` no funciona, copia el archivo `.dev.vars.example` a mano y llama a la copia `.dev.vars`.

Abre la dirección que aparece en la terminal (normalmente http://localhost:5173). Entras como `dev@local` sin contraseña; ese atajo solo funciona en tu ordenador. Verás un equipo de ejemplo hasta que guardes datos propios.

Para probar el asistente en local, pega tu clave de Gemini (sección 4) en `.dev.vars`, en la línea `GEMINI_API_KEY=`. Ese archivo no se sube nunca al repositorio.

## 3. Crear la base de datos en Cloudflare

```
npx wrangler login
npx wrangler d1 create handball-coach
```

El primer comando abre el navegador para que autorices a Wrangler (la herramienta de Cloudflare). El segundo muestra un bloque con un `database_id` parecido a `0f3c2a1e-....`. Abre `wrangler.jsonc`, busca `REEMPLAZAR_CON_TU_ID` y pon ahí ese identificador.

Después crea la tabla en la base de datos real:

```
npx wrangler d1 migrations apply DB --remote
```

## 4. Clave de Gemini

1. Entra en Google AI Studio (aistudio.google.com) con tu cuenta de Google.
2. Pulsa «Get API key» y después «Create API key». Copia la clave (empieza por `AIza`).
3. Guárdala como secreto del Worker:

```
npx wrangler secret put GEMINI_API_KEY
```

Pega la clave cuando la pida. Queda guardada en Cloudflare y no aparece en el código ni llega al navegador.

Sobre la cuota gratuita: Google puede usar lo que envías en el plan gratuito para mejorar sus productos. Por eso la app nunca manda nombres de jugadores; solo dorsales, puestos y estadísticas («#9 Central»). Aun así, no escribas datos personales en el objetivo del entrenamiento ni en las notas del rival.

Si no configuras la clave, la app funciona igual y el botón «Propuesta rápida sin IA» del asistente sigue disponible.

## 5. Publicar

```
npm run deploy
```

Al terminar verás una dirección del tipo `https://handball-coach.TU-SUBDOMINIO.workers.dev`. Todavía no la abras desde el móvil: falta protegerla. Sin la protección de la sección 6, la app rechaza a todo el mundo con «Inicia sesión».

## 6. Proteger la app con tu cuenta de Google

Lo hace Cloudflare Access: antes de llegar a la app, Cloudflare te pide entrar con Google y comprueba que eres tú.

1. En el panel de Cloudflare, abre Zero Trust. La primera vez te pide un nombre de equipo (por ejemplo `micoach`) y elegir el plan Free. Puede pedirte una tarjeta aunque el plan sea gratuito.
2. Añade Google como forma de entrar: Zero Trust → Integrations → Identity providers (en versiones antiguas, Settings → Authentication) → Add new → Google. Sigue las instrucciones de esa pantalla; te pide crear unas credenciales OAuth en Google Cloud Console y pegar el Client ID y el Client secret. Pulsa «Test» para comprobar que funciona.
3. Vuelve a Workers & Pages → handball-coach → Settings → Domains & Routes. En la fila de `workers.dev`, abre el menú y activa Cloudflare Access.
4. Abre «Manage Cloudflare Access» (o Zero Trust → Access → Applications → la app recién creada) y revisa la política:
   - Acción: Allow.
   - Regla Include → Emails → tu correo de Google. Solo ese correo.
   - Login methods: Google.
   - Session duration: 1 month, para no tener que entrar cada día.
5. En la misma aplicación, copia dos datos:
   - «Application Audience (AUD) Tag», un texto largo de letras y números.
   - El dominio del equipo, `TU-EQUIPO.cloudflareaccess.com` (está en Zero Trust → Settings → Custom Pages o Team domain). Se copia sin `https://`.
6. Guárdalos como secretos, junto con tu correo:

```
npx wrangler secret put ACCESS_AUD
npx wrangler secret put ACCESS_TEAM_DOMAIN
npx wrangler secret put ALLOWED_EMAIL
```

7. Vuelve a publicar con `npm run deploy`.

La app comprueba la firma de Cloudflare en cada petición y además que el correo coincida con `ALLOWED_EMAIL` (sin distinguir mayúsculas). Si falta alguno de los tres secretos, no deja pasar a nadie.

## 7. Comprobar que nadie más entra

1. Abre la dirección de la app en tu navegador normal. Debe pedirte Google y, tras entrar, mostrar «Sincronizado» arriba.
2. Abre una ventana privada e intenta entrar con otra cuenta de Google. Cloudflare debe bloquearte antes de cargar la app.

Si la otra cuenta entra, revisa la política del paso 6.4: seguramente incluye algo más que tu correo (por ejemplo «Everyone» o un dominio entero).

## 8. Instalar la app en cada dispositivo

Entra primero una vez con conexión en cada dispositivo. A partir de ahí abre sin Internet.

- Android (Chrome): menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».
- iPhone o iPad (Safari): botón Compartir → «Añadir a pantalla de inicio».
- Ordenador (Chrome o Edge): icono de instalar a la derecha de la barra de direcciones.

Sin conexión puedes registrar partidos, entrenamientos y todo lo demás. Los cambios se suben solos cuando vuelve Internet. El asistente con IA sí necesita conexión.

Si usas la app en dos dispositivos a la vez y los dos cambian datos sin conexión, al sincronizar el segundo verás un aviso de conflicto. Puedes quedarte con lo de la nube («Recuperar nube») o descargar tus cambios antes de descartarlos.

## 9. Traer tus datos de la versión de ChatGPT

1. En la app antigua: Ajustes → «Exportar copia». Se descarga un archivo `.json`.
2. En la app nueva: Ajustes → «Restaurar copia» y elige ese archivo.

La restauración sustituye todo lo que haya en la app nueva. Haz antes una exportación de la nueva si ya tenías algo.

## 10. Problemas frecuentes

- «Sesión caducada · vuelve a entrar». Ha pasado el mes de sesión de Access. Pulsa «Entrar de nuevo». Los cambios que hiciste mientras tanto siguen guardados en el dispositivo y se suben al volver a entrar.
- «La IA no está configurada». Falta el secreto `GEMINI_API_KEY` (sección 4) o se publicó antes de crearlo. Vuelve a ejecutar `npm run deploy`.
- «Se ha agotado la cuota gratuita de Gemini. Prueba más tarde.» La cuota gratuita tiene un límite por minuto y por día. Espera un rato o usa «Propuesta rápida sin IA».
- «La IA no ha devuelto una respuesta válida». Gemini respondió algo que la app no entiende. Vuelve a intentarlo. Si se repite, prueba otro modelo cambiando `GEMINI_MODEL` en `wrangler.jsonc` y publica de nuevo.
- «Inicia sesión» en la dirección publicada. Access no está activado o faltan `ACCESS_AUD`, `ACCESS_TEAM_DOMAIN` o `ALLOWED_EMAIL` (sección 6).
- La app instalada no muestra los últimos cambios del código. Ciérrala del todo y ábrela otra vez; se actualiza sola en el siguiente arranque.
