# Factory Campus · Web (`factory-web`)

SPA de formación técnica y backoffice de administración para **Factory Campus** (React 19 + TypeScript 5 + Vite + Tailwind CSS + Vitest + `openapi-typescript`).

## Requisitos previos

- Node.js `>= 22` y `npm >= 10`
- Backend `factory-api` ejecutándose en `http://localhost:8080`

## Arranque rápido en local

```bash
cp .env.example .env
npm ci
npm run dev
```

La aplicación arranca en **`http://localhost:5173`** y apunta a `VITE_API_BASE_URL` (por defecto `http://localhost:8080`).

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo Vite en `:5173` |
| `npm run build` | Typecheck + bundle de producción en `dist/` |
| `npm run preview` | Sirve el build de producción en `:5173` |
| `npm test` | Ejecuta la suite completa de Vitest (sin modo watch) |
| `npm run test:watch` | Vitest en modo interactivo |
| `npm run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm run lint` | Análisis estático con ESLint sobre `src/` |
| `npm run openapi:generate` | Genera `src/api/schema.d.ts` desde `../factory-api/openapi.yaml` (fallback a `openapi/openapi.yaml`) |
| `npm run openapi:typecheck` | Regenera `src/api/schema.d.ts` y valida los tipos con `tsc --noEmit` |

## Arquitectura por capas (`src/`)

1. **`src/domain/`**: Lógica de negocio y formateo 100 % puro en TypeScript (cero imports de React, DOM o `fetch`). Todos los importes se gestionan en céntimos enteros (`int64` / `safe integer`), formato español `es-ES` (`499,00 €`), cálculo de cupones, recargo de 3 cuotas (+5 %) y mapeo de estados.
2. **`src/api/`**: Contrato tipado generado con `openapi-typescript` (`schema.d.ts`), cliente HTTP con inyección automática de JWT Bearer, renovación transparente en `401` mediante refresh token y error estructurado `ApiError`.
3. **`src/components/`**: Primitivas visuales reutilizables (badges semánticos, visor de dinero tabular, lector Markdown seguro, modales, toasts, shell responsive).
4. **`src/features/`**: Pantallas completas en español para alumna/o (`/`, `/courses/:id`, `/checkout/:id`, `/campus`, `/orders`, `/support`) y backoffice de administración (`/admin`, `/admin/orders`, `/admin/courses`, `/admin/coupons`, `/admin/support`, `/admin/outbox`).

## Cuentas demo locales (`DemoCampus2027!`)

Desde `/login` dispones de botones de acceso 1-click para:

- **Ana · Alumna** (`ana.test@example.com`): cursos activos, pedido en 3 cuotas y soporte.
- **Nino · Instructor** (`nino.test@example.com`): atención de tickets como staff.
- **Admin · Gestión** (`admin@factory-campus.example`): backoffice completo, reembolso total y visor Outbox.
- **Sofía · Certificado 100%** (`sofia.nunez@example.com`): curso completado con certificado UTF-8 listo para descargar.
