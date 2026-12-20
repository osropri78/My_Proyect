# Handball Coach — Guía rápida

Este ZIP contiene el código fuente del proyecto publicado, en la revisión 08c97b5.
No incluye datos personales, datos guardados en la base de datos, credenciales ni node_modules.

## Abrir el proyecto

1. Descomprime el ZIP en tu ordenador.
2. Instala Node.js 22.13 o superior y, opcionalmente, Visual Studio Code.
3. Abre la carpeta Handball_Coach en VS Code.
4. Abre una terminal en ella y ejecuta:

   npm ci
   npm run dev

5. Abre la URL local que indica la terminal (habitualmente http://localhost:5173).

## Base de datos local (opcional)

La aplicación publicada utiliza autenticación privada de ChatGPT Sites y Cloudflare D1.
Para pruebas locales, sigue las secciones «Local D1 migrations» y «Sites Lifecycle»
del README.md incluido. Primero compila:

   npm run build

Luego aplica la migración inicial (solo una vez):

   node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_mushy_brother_voodoo.sql

El modo portable del entorno de desarrollo simula el inicio de sesión en
http://localhost:5173/signin-with-chatgpt?return_to=/.
Las pruebas locales no se sincronizan con la aplicación publicada.

## Archivos principales

- app/coach.tsx — Interfaz y lógica de los módulos.
- app/globals.css — Diseño y adaptación a pantallas.
- app/api/state/route.ts — API para el guardado y la sincronización.
- app/chatgpt-auth.ts — Identificación de usuarios en Sites.
- db/schema.ts — Modelo de almacenamiento.
- drizzle/ — Migración de base de datos.
- package.json — Dependencias y comandos.

Para desplegar en un servidor externo, hay que adaptar autenticación y almacenamiento.
La app permite exportar los registros desde Ajustes, por separado del código.
