# Expense Deletion and Mobile Brand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir borrar gastos propios abiertos sin alterar historia y colocar el logo según las ubicaciones móviles solicitadas, con theme-color verde oscuro.
**Architecture:** Añadir acción expense/delete al demo y al adaptador Firebase existente. Transacción y prueba de reglas enlazan gasto eliminado con decremento exacto de aportación/count; reutilizar el testigo lastExpenseId y el manejo de conflictos. Reutilizar brandMark() para logo superior y CSS móvil para centrar acceso, sin cambiar el logo aprobado.
**Tech Stack:** JavaScript, Web Components, CSS, Firebase Auth/Firestore, Node test runner, Playwright y emuladores.
**Spec:** `docs/superpowers/specs/2026-12-10-expense-deletion-mobile-brand-design.md`

## Estado de ejecución
- [x] Task 1 — 7974394: borrado atómico, permisos y carreras.
- [x] Task 2 — 28e97fd: confirmación y sincronización de UI.
- [x] Task 3 — abc03c9: logo móvil y theme-color.

Verificación final: 169 pruebas, build/auditoría de producción/diff-check correctos. La revisión propia y las decisiones están en `docs/superpowers/reviews/2026-12-10-expense-deletion-mobile-brand.md`. Checklists inferiores conservan el procedimiento original. Sin push, merge ni despliegue.

## Global Constraints
- Rama `bbeta_0.2_navidad`; no nueva rama, merge, push o despliegue no solicitados.
- Solo creador puede borrar gastos del ciclo actual abierto; historia liquidada inmutable.
- Confirmación explícita de concepto/importe; cancelación sin cambios; original obsoleto no se borra silenciosamente.
- Sin dependencias, servicios nuevos, borrado masivo ni papelera. No escrituras/borrados de prueba contra producción.
- Logo original actual, centrado en acceso móvil y visible arriba en app móvil; no cambiar escritorio ni navegación inferior.
- Theme-color `#182d32`, como solicitud estándar al navegador, no garantía sobre su UI.

## Review Focus
- Borrar el último gasto deja count/paidA/paidB a cero; no rompe una nueva alta posterior (Task 1).
- Borrado simultáneo con edición/liquidación: no borrar datos distintos a los confirmados ni modificar historia (Tasks 1/2).
- Dos borrados del mismo gasto: decremento una sola vez, nunca saldos negativos (Task 1).
- Nombres largos, logo y controles juntos en 320/375/430px: salir y perfil siguen accesibles (Task 3).
- Confirmación abierta durante revocación/guardado fallido: sin datos privados ni éxito tardío (Task 2).

## Archivos
- `src/data/store.js`: borrado demo; `src/firebase/accounts.js`: transacción real; `src/data/firebase-store.js`: dispatch.
- `firestore.rules`: demostración atómica de borrado y autorización.
- `src/views/accounts.js`, `src/views/accounts.css`: botón, confirmación y ajuste de filas.
- `src/components/app-shell.js`, `src/christmas.css`: logo superior móvil y centrado de acceso; `index.html`: theme-color.
- Nuevos `tests/firebase/expense-deletion.test.js`, `tests/e2e/expense-deletion.spec.js`, `tests/e2e-firebase/expense-deletion.spec.js`; ampliar `tests/editing.test.js`, `tests/e2e/branding.spec.js`, `tests/build.test.js`.
- `README.md` y `docs/superpowers/reviews/2026-12-10-expense-deletion-mobile-brand.md`: documentación y verificación.

### Task 1: Borrado propio atómico en stores y reglas
**Interfaces:** acción `expense/delete` con payload `{id, expected, expectedCycleId}` (cycleId solo Firebase), expected={concept,cents} de editableContent('expense',expense). `deleteExpense(context,payload)` -> Promise; mismo context `{db,spaceId,uid}`. Reutilizar assertUnchanged y clasificación de contención existentes.
- [ ] Añadir tests demo: ajeno/cerrado/missing/expected obsoleto denegados, propio eliminado de expenses; historial intacto y balance derivado cambia correctamente. Último gasto deja ciclo demo vacío y se puede crear uno nuevo.
- [ ] Run `node --test tests/editing.test.js`; Expected: nuevos tests FAIL por acción ausente.
- [ ] Añadir tests Firebase: al borrar alice 30 de ciclo alice30+bob10, paidA=0, paidB=1000, count=1 y documento ausente; último borrado deja cero. Borrado ajeno/anónimo/no miembro/no verificado/revocado y ciclo cerrado denegados. Borrado directo sin contadores, decrementos falsos, metadatos/estado alterados y dos gastos borrados con un solo testigo se deniegan. Carreras borrar/editar, borrar/liquidar, dos borrados y borrar/alta conservan importes/count de los documentos realmente existentes.
- [ ] Run `npm run test:firebase -- expense-deletion`; Expected: FAIL por operación/permisos ausentes.
- [ ] Implementar demo y `deleteExpense`: validar ID/ciclo, leer raíz/ciclo/gasto en transacción antes de escribir; ciclo actual open, autor y expected intactos. tx.delete(gasto); tx.update(ciclo,{[payer]:paid-oldCents,count:count-1,lastExpenseId:id}). Error neutral para ya borrado/ciclo cerrado/contenido cambiado. Si permiso denegado obsoleto bajo contención, releer servidor y distinguir pérdida de acceso real antes de reintentar; máximo cinco intentos, nunca cambiar de ciclo o renovar expected.
- [ ] Reglas: helper `expenseRemoved(cycleId,before,after)` exige ciclo actual open, diff ciclo solo paidA/paidB/count/lastExpenseId, before.count>0, after.count=before.count-1; testigo ID válido y documento anterior del UID actual, `!existsAfter(expensePath(...))`; contribución exacta menos cents previos del pagador y otra intacta, enteros y no negativos. allow delete del gasto requiere mismo testigo y helper. Preservar pruebas de alta/edición/liquidación sin nuevas libertades de escritura.
- [ ] Run `npm test && npm run test:firebase`; Expected: todo PASS.
- [ ] Commit `feat: atomically delete owner expenses from open cycles`.

### Task 2: Confirmación y sincronización de borrado
**Interfaces:** botón con nombre accesible «Eliminar [concepto]», solo en filas propias del ciclo abierto. Confirmación «¿Eliminar este gasto?», submit «Sí, eliminar», cuerpo con concepto/importe y aviso de recálculo. Capturar id/ciclo/expected al abrir confirmación; submit usa saveAction y muestra éxito solo tras servidor.
- [ ] Tests demo escritorio/móvil: botón ausente en ajeno/historial, cancelar no modifica, borrar recalcula total y persiste tras reload, último borrado deshabilita liquidar. Filas con Editar y Eliminar no desbordan a 375px.
- [ ] Run `npm run test:e2e -- expense-deletion`; Expected: FAIL por control ausente.
- [ ] Implementar botón/confirmación en `src/views/accounts.js` y ajustar CSS responsive. No borrar al pulsar una sola vez, ni ocultar definitivamente fila antes de confirmación. Restaurar foco a elemento apropiado tras borrado.
- [ ] Tests Firebase dos sesiones: solo creador puede borrar y otra ve recálculo/desaparición; confirmar después de edición o liquidación ajena avisa sin borrar; pendiente bloquea doble envío/sin toast; rechazo/offline mantiene confirmación; revocación cierra diálogo. Fixtures nunca apuntan a proyecto real.
- [ ] Run `npm run test:e2e && npm run test:e2e:firebase`; Expected: todo PASS. Tests de integración que pasen desde su primera ejecución se registran como tales, sin inventar RED.
- [ ] Commit `feat: confirm and synchronize open expense deletion`.

### Task 3: Logo móvil, theme-color y entrega
**Interfaces:** reutilizar brandMark() en enlace `.mobile-brand` dentro de `.topbar`, enlace a #inicio con nombre accesible. Oculto en escritorio; visible a <=760px. En móvil ocultar breadcrumb para liberar espacio, mantener perfil/Salir. Logo del acceso centrado sin deformar. Meta theme-color=#182d32 en todos los builds.
- [ ] Añadir tests en branding: centro de logo de login coincide con centro del contenedor a 320/375/430px (tolerancia2px), logo superior visible al entrar y tras navegar, enlace vuelve a inicio; no cambia escritorio, imagen cargada y controles perfil/salir accesibles sin scroll horizontal. Repetir con nombre largo; capturas de login/cabecera con datos demo.
- [ ] Añadir test de build real que comprueba metadata theme-color contra color de fondo efectivo. No afirmar comprobación de la UI nativa del navegador en Playwright.
- [ ] Run `npm run test:e2e -- branding && npm test`; Expected: nuevos tests FAIL por ubicación/metadatos anteriores.
- [ ] Implementar HTML/CSS responsive y meta. No sustituir archivo de logo, añadir dependencias ni forzar pixelado de la imagen.
- [ ] Run `npm test && npm run test:firebase && npm run test:e2e && npm run test:e2e:firebase && npm run build && npm audit --omit=dev && git diff --check`; Expected: todas PASS, build correcto, auditoría de producción limpia.
- [ ] Documentar borrado, logo y soporte dependiente del navegador. Revisión final propia si no hay subagentes; declarar que no es independiente, corregir importantes con RED→GREEN y registrar decisiones/menores. Actualizar muestra visual con capturas reales de los cambios y compartir URL completa.
- [ ] Commit `feat: center mobile login brand and add topbar logo with theme color` y registro de revisión. Mantener rama local sin push/deploy hasta autorización.
