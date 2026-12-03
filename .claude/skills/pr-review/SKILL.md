---
name: pr-review
description: Checklist local para revisar pull requests de frontend en factory-web.
---

# Revisión de Pull Requests (factory-web)

Usa esta lista rápida cuando revises cambios en la SPA React de Factory Campus:

## 1. Tipos y contrato de API
- Comprueba que `npm run typecheck` y `npm run build` pasan en verde.
- Verifica que no se hayan usado `any` innecesarios ni casts inseguros sobre respuestas de la API.
- Si el PR toca endpoints nuevos, recuerda actualizar los tipos desde `openapi-v1.json`.

## 2. Reglas de UI y accesibilidad
- Todos los textos visibles al usuario deben estar en español (`es-ES`).
- Confirma que los colores y badges coinciden con `docs/ui-tokens.md`.
- Revisa que los botones tengan `type="button"` salvo el botón submit del formulario y que los inputs cuenten con `<label>` o `aria-label`.
- Comprueba compatibilidad con React 18+ y ausencia de warnings en consola durante `npm test`.

## 3. Dinero y estado
- Cualquier cantidad monetaria debe manejarse en céntimos enteros y renderizarse con `formatCentsEs` o `<Money />`.
- Evita lógica de cálculo financiero directamente dentro de componentes JSX; muévela a `src/domain/`.

## 4. Pruebas
- Exige tests con Vitest para cambios en `src/domain/` y flujos críticos de checkout o backoffice.
- Deja un resumen corto en el PR indicando bloqueantes vs sugerencias menores.
