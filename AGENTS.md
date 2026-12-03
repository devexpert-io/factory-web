# AGENTS.md · factory-web

Guía de contexto operativo para personas y agentes que trabajen en la aplicación web y el backoffice de **Factory Campus**.

## Stack tecnológico

- **Runtime:** React 19, TypeScript 5 (`strict: true`), React Router 7, Vite 6, Tailwind CSS 4.
- **Pruebas:** Vitest + `@testing-library/react` + `@testing-library/user-event` + `jsdom`.
- **Tipos de API:** generados con `openapi-typescript` en `src/api/schema.d.ts`.
- **Puerto local:** `:5173`, conectado a `VITE_API_BASE_URL` (por defecto `http://localhost:8080`).

## Arquitectura en 4 capas (`src/`)

Mantén estrictamente la dirección de dependencias (`domain` ← `api` / `components` ← `features`):

- `src/domain/`: TypeScript 100 % puro **sin** imports de React, DOM ni `fetch`. Contiene formateo de moneda en céntimos, cálculo de cupones, recargo del +5 % en 3 cuotas, reparto de cuotas, progreso y metadatos de estado.
- `src/api/`: Cliente HTTP tipado (`client.ts`), gestión de tokens (`tokenStorage.ts`), clase `ApiError` y wrappers para los 32 endpoints (`endpoints.ts`) apoyados en `src/api/schema.d.ts`.
- `src/components/`: Primitivas UI reutilizables (`StatusBadge`, `Money`, `MarkdownView`, `Modal`, `AppShell`, `ToastContext`) sin acoplamiento a pantallas concretas ni llamadas de red.
- `src/features/`: Pantallas completas de alumna/o (`auth`, `catalog`, `checkout`, `learning`, `orders`, `support`) y backoffice de administración (`admin`, incluyendo `/admin/outbox`).

## Idioma, dinero y diseño visual

- Toda la interfaz visible al usuario, botones, estados y mensajes de error deben estar en **español de España (`es-ES`)**.
- Todo el código fuente (archivos, símbolos, tipos, rutas internas y tests) se escribe en **inglés**.
- **Invariante monetaria:** todo importe viaja y se opera en **céntimos enteros** (`Number.isSafeInteger`). Prohibido usar coma flotante (`euros * 100` o `cents / 100`) en cálculos de precios, descuentos o recargos.
- Renderiza cualquier importe con `<Money />` o `formatCentsEs` (coma decimal, punto de millares, espacio no separable + `€`, cifras tabulares `tabular-nums`).
- Antes de introducir nuevos colores, radios o variantes de badge, consulta los tokens oficiales en `docs/ui-tokens.md`.

## Contrato OpenAPI y tipos

- Los tipos de `src/api/schema.d.ts` se regeneran a partir de `openapi-v1.json` (contrato publicado por backend).
- Nunca edites `src/api/schema.d.ts` manualmente; usa `npm run openapi:generate` y valida siempre con `npm run openapi:typecheck`.
- Reutiliza siempre los alias exportados desde `src/api/types.ts` en lugar de redefinir interfaces de DTOs a mano.

## Reglas funcionales críticas

- **Fraccionamiento en 3 cuotas:** aplica un recargo del **+5 %** sobre el neto tras cupón con redondeo entero half-up `(net * 5 + 50) / 100`. La primera cuota absorbe los 0, 1 o 2 céntimos residuales.
- **Pasarela simulada local:** el checkout ofrece `tok_ok` (aprueba) y `tok_decline` (rechaza con `402 payment_declined` sin consumir el cupón).
- **Reembolsos (administración):** en la versión actual solo existe **reembolso total** (`POST /api/v1/orders/{orderId}/refund`), que revoca la matrícula vinculada y registra `order.refunded` en el outbox.
- **Certificados UTF-8:** solo se habilitan cuando la matrícula alcanza `completed` y `100 %`; preserva tildes y eñes tanto en vista HTML como en descarga `.txt`.

## Verificación obligatoria antes de abrir PR

Ejecuta los cuatro comandos locales y confirma que terminan con código 0:

```bash
npm run openapi:typecheck
npm run lint
npm test
npm run build
```

- Cualquier cambio en `src/domain/` requiere tests unitarios en `src/domain/*.test.ts`.
- Las pruebas de pantallas en `src/features/**/*.test.tsx` deben mockear `src/api` sin depender de un servidor backend en ejecución.

## Convenciones de Git

- Usa el prefijo `web:` en los mensajes de commit (por ejemplo: `web: mejorar validación de cupones en checkout`).
- Haz commits atómicos, mantén limpio `git status` y no subas archivos `.env` locales ni credenciales reales.
- Los cambios en flujos de checkout o backoffice deben describir cómo probarlos con las cuentas demo (`DemoCampus2027!`).
