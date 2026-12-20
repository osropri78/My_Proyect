# Handball Coach

App personal para entrenadores de balonmano: equipos, jugadores, entrenamientos, partidos en directo, pizarra táctica, rivales y estadísticas. Se instala en móvil, tableta u ordenador (PWA) y funciona sin conexión.

- Interfaz: React 19 compilado con Vite.
- Servidor: un Worker de Cloudflare que sirve la app y guarda tus datos en D1.
- Acceso: Cloudflare Access con tu cuenta de Google. Solo entra el correo que configures.
- Asistente: Gemini (Google) detrás de una interfaz sustituible (`worker/ai/provider.ts`). Nunca recibe nombres de jugadores.

## Ejecutar en local

```
npm install
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

Pruebas:

```
npm run typecheck
npm test
npm run e2e
```

## Publicar

Sigue [GUIA_INSTALACION_ES.md](GUIA_INSTALACION_ES.md): base de datos, clave de Gemini, `npm run deploy` y protección con Google.

## Carpetas

```
src/        interfaz (App.tsx, views/, lib/ con sincronización, cronómetro y estadísticas, ai/)
worker/     Worker: router, autenticación, /api/state y /api/ai/*
shared/     tipos y validación de datos compartidos por interfaz y Worker
migrations/ esquema de D1
tests/      pruebas unitarias (Vitest)
e2e/        pruebas en navegador (Playwright)
public/     iconos
```
