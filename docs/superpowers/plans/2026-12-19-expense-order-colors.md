# Expense Order and Colors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gastos y ciclos liquidados del más reciente al más antiguo, con colores estables por pagador, según demo aprobada e instrucción de implementación.
**Architecture:** Helper puro de orden/tono y renderer compartido de filas actuales/archivadas. Fecha de alta en nuevas altas demo; Firebase y documentos históricos sin cambios.
**Tech Stack:** JavaScript, CSS, Web Components, Node test, Playwright y emuladores Firebase.
**Spec:** `docs/superpowers/specs/2026-12-19-expense-order-colors-design.md`

## Estado de ejecución
- [x] Task 1 — 45203d5: orden no mutante, tonos y timestamp demo.
- [x] Task 2 — 455dbfb: vista actual/histórica, colores e integración.

Verificación: 180 pruebas, build/auditoría producción/diff-check correctos. Revisión propia y decisiones en `docs/superpowers/reviews/2026-12-19-expense-order-colors.md`. Checklists inferiores conservan el procedimiento original. Sin push, merge ni despliegue.

## Global Constraints
- `bbeta_0.2_navidad`; no publicación, push o merge implícitos. Sin nuevas dependencias, índices ni migración financiera.
- Orden fijo newest-first por alta, no por fecha civil/edición ni orden del snapshot.
- Historia inmutable, permisos y saldo sin cambios. Color estable por posición del perfil, no por sesión activa.
- Datos demo antiguos conservados; no inventar sus horas. Pruebas de Firebase solo con emuladores.

## Review Focus
- Snapshot por IDs distinto de cronología: vista actual e histórica deben ordenarse por alta (Task 2).
- Editar gasto más antiguo no lo mueve arriba (Tasks 1/2).
- Fechas ausentes/inválidas y empates no producen saltos erráticos ni mutan listas (Task 1).
- Pagador desconocido o cambio de perfil no intercambia colores (Tasks 1/2).
- Textos largos en 375px y leyendas no ocultan acciones/importes ni dependen solo de color (Task 2).

### Task 1: Orden y tono puros, timestamp demo
**Files:** Create `src/lib/expense-presentation.js`, `tests/expense-presentation.test.js`; modify `src/data/store.js`, `package.json`.
**Interfaces:** `newestFirst(items)` devuelve nueva lista por createdAt ISO válido descendente; empate por ID ascendente, luego índice inverso si no hay IDs distintos. Sin timestamp válido, elementos conocidos antes que antiguos y antiguos por índice inverso. `expenseTone(profileId,profiles)` devuelve coral/sage/neutral según índice 0/1/desconocido. Timestamp nuevo en expense/add demo; metadatos conservados por update.
- [ ] Tests: arrays desordenados ordenan literalmente new,mid,old aunque date civil sea inversa; no mutación; empates estables con entradas barajadas; fallback antiguo/mix; tonos por ID independientes de activeProfileId; alta demo con timestamp persistente y edición no lo modifica.
- [ ] Run `node --test tests/expense-presentation.test.js`; Expected: FAIL por interfaces/timestamp ausentes.
- [ ] Implementar helper y timestamp; añadir tests al script npm test, sin reset de datos ni cambio de validación de historia.
- [ ] Run `npm test`; Expected: PASS completa.
- [ ] Commit `feat: add stable newest-first expense presentation helpers`.

### Task 2: Vista compartida, colores e integración
**Files:** Modify `src/views/accounts.js`, `src/views/accounts.css`, `README.md`; create `tests/e2e/expense-presentation.spec.js`, `tests/e2e-firebase/expense-presentation.spec.js`, `docs/superpowers/reviews/2026-12-19-expense-order-colors.md`.
**Interfaces:** Usar newestFirst para expenses en expenseRows y settlements antes del renderer. Retirar reverse de expenses actual. Filas con clases expense-tone-coral/sage/neutral, nombre en .expense-owner y leyenda con nombres; colores coral #f0a38c y verde #a4d5b4. Tinte del pictograma y borde lateral, sin fondo completo. Fecha de alta en zona local si válida; antiguos conservan fecha civil sin inventar hora. Misma plantilla para historia, sin controles nuevos allí.
- [ ] Tests demo con fixture persistido válido y lista z-old/a-new/m-mid, fechas civiles deliberadamente distintas de alta, ciclos también barajados: orden new/mid/old en ambas vistas, ciclos nuevos primero, colores de autor y leyenda; cambiar perfil no cambia colores; edición conserva posición; reload mantiene datos/saldo; estado antiguo sin timestamps no se pierde. Verificar 375px y nombres largos.
- [ ] Run `npm run test:e2e -- expense-presentation`; Expected: FAIL por orden/colores actuales.
- [ ] Implementar renderer y CSS manteniendo controles existentes y composición responsive de filas; sin mutar arrays del store ni reescribir datos reales.
- [ ] Test Firebase con fixtures de emulador: snapshots IDs fuera de orden temporal, ciclo cerrado cargado paginado mantiene orden/tonos, edición mantiene posición/autor y saldo. Puede pasar primero si comprueba integración del renderer ya implementado; registrar ese hecho.
- [ ] Run `npm test && npm run test:firebase && npm run test:e2e && npm run test:e2e:firebase && npm run build && npm audit --omit=dev && git diff --check`; Expected: PASS, build/auditoría producción correctos. Revisar capturas de móvil/escritorio y diff; revisión propia si no hay subagentes.
- [ ] Documentar orden, empate/fallback y estilos. Registrar resultados y decisiones, commit `feat: order current and archived expenses newest-first with payer colors`. Mantener cambios locales hasta autorización de subir/publicar.
