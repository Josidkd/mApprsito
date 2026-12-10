# Owner Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editar tareas, recetas, eventos y gastos propios, manteniendo el estado de tareas compartido y el historial financiero íntegro.
**Architecture:** Extender las acciones y formularios existentes, con una comprobación compartida de contenido original para detectar conflictos. Actualizaciones transaccionales de campos permitidos en Firebase; en gastos, edición e incremento/decremento de aportación por la diferencia se confirman juntos bajo reglas verificables.
**Tech Stack:** JavaScript, Web Components, Firebase Auth/Firestore, Node test runner, Playwright y emuladores.
**Spec:** `docs/superpowers/specs/2026-12-08-owner-editing-design.md`

## Estado de ejecución
- [x] Task 1 — b38cfcb: contrato y demo.
- [x] Task 2 — b3e59de: Firebase de contenido.
- [x] Task 3 — 1725094: edición atómica de gastos.
- [x] Task 4 — 1f67fc5: formularios y flujos escritorio/móvil.
- [x] Task 5 — documentación y revisión en `docs/superpowers/reviews/2026-12-08-owner-editing.md`.

Corrección final: 8349381, contención agotada tratada como conflicto sin revocación falsa. Verificación: 141 pruebas, build y auditoría de producción correctos. Los checklists inferiores conservan el procedimiento original; el registro de revisión contiene los resultados observados. Sin push, merge ni despliegue.

## Global Constraints
- Trabajar sobre `bbeta_0.2_navidad`, conservando tema, cartas y versionado de recursos. Sin nueva rama, merge, push o despliegue no solicitados.
- Solo autor edita contenido; ambos miembros autorizados pueden marcar/desmarcar tareas, independientemente de quién las marcó.
- Gastos editables solo en el ciclo actual abierto; pagador, fecha, ID y fecha de creación inmutables. No borrar elementos.
- Validaciones actuales y permisos en reglas, no solo en UI. Sin dependencias ni servicios nuevos.
- No sobrescribir cambios concurrentes del mismo contenido; conservar formulario y explicar el conflicto.
- Pruebas exclusivamente con demo/emuladores `demo-marsito-beta`; sin escrituras de prueba sobre producción.

## Review Focus
- Editar una tarea completada mientras otro cambia su estado: conservar el nuevo estado (Tasks 1/2/4).
- Editar evento mientras llega asistencia/comentario: no borrar datos ajenos ni perder el borrador (Tasks 2/4).
- Editar importe y liquidar a la vez: o se cierra con el importe confirmado o se rechaza la edición; nunca cambiar historia/saldo parcialmente (Task 3).
- Dos pestañas del mismo autor guardando datos distintos desde la misma versión: segunda edición obsoleta se rechaza con borrador conservado (Tasks 1/2/3/4).
- Cambio de permisos/logout con formulario pendiente: no dejar controles ni datos privados y no mostrar éxito tardío (Task 4).

## Archivos y responsabilidades
- Nuevo `src/data/editing.js`: selección/validación del contenido editable y comparación de original, sin estado ni Firebase.
- Nuevo `src/firebase/editing.js`: transacción genérica de actualización propia con comparación, reutilizada por tareas/eventos/recetas.
- `src/data/validation.js`, `src/firebase/recipes.js`: extraer validación de receta reutilizable sin alterar alta.
- `src/data/store.js`: cuatro acciones update, permisos demo y conflictos.
- `src/firebase/{tasks,events,recipes,accounts}.js`, `src/data/firebase-store.js`: acciones update reales, mapa de dispatch y estado compatible.
- `firestore.rules`: actualizaciones limitadas por campos/autor, demostración atómica de edición de gastos.
- `src/views/{tasks,calendar,recipes,accounts}.js`: reutilizar formularios de alta para editar sin duplicar marcado; botones propios.
- `src/views/{calendar-tasks,recipes,accounts}.css`: ajustes de controles para escritorio/móvil solo donde hagan falta.
- Tests por tarea; `README.md` y registro de revisión final.

### Task 1: Contrato de edición y store demo
**Files:** Create `src/data/editing.js`, `tests/editing.test.js`; modify `src/data/validation.js`, `src/data/store.js`, `src/firebase/recipes.js`, `package.json`.
**Interfaces:** Acciones `task/update`, `event/update`, `recipe/update`, `expense/update`. Payload `{ id, expected, ...content }`; `expected` contiene los campos editables capturados al abrir el formulario. Gastos añaden `expectedCycleId` en Firebase. `editableContent(kind, entity)` devuelve objeto normalizado: task={title,description}, event={title,description,date,time,image,info}, recipe={title,ingredients,instructions,image,info}, expense={concept,cents}. `assertUnchanged(kind,current,expected)` compara esos campos y lanza Error con mensaje «Ha cambiado… Reabre…» cuando falta original o hay diferencias. `recipeData(payload)` valida los límites actuales y produce formato Firestore; los adaptadores demo/UI exponen ingredients como array.
- [ ] Escribir tests de permisos propios/ajenos para los cuatro tipos, guardar/cancelar por ausencia de dispatch, IDs y autor originales estables, expected ausente/obsoleto denegado, campos reservados ignorados por cliente y datos validados. Evento conserva comentarios/asistencia, tarea conserva done, receta conserva referencias de menú. Gastos solo en lista actual, importe positivo con dos decimales y balance recalculado; gasto archivado rechaza edición. Ambos miembros pueden marcar/desmarcar tarea ajena incluso después de edición de contenido.
- [ ] Run `node --test tests/editing.test.js`; Expected: FAIL por acciones ausentes.
- [ ] Implementar contrato puro y cuatro acciones demo con comprobación previa a modificar estado, reutilizando validaciones sin introducir campos nuevos de revisión ni migración de documentos. Extraer validación de recetas de alta para usar el mismo contrato. No permitir cambiar perfil activo mediante payload.
- [ ] Run `npm test`; Expected: PASS incluidas regresiones y nuevos tests, añadir nuevo archivo al script test.
- [ ] Commit `feat: add owner-only edits and content conflict detection`.

### Task 2: Firebase para tareas, eventos y recetas
**Files:** Create `src/firebase/editing.js`, `tests/firebase/editing.test.js`; modify `src/firebase/tasks.js`, `src/firebase/events.js`, `src/firebase/recipes.js`, `src/data/firebase-store.js`, `firestore.rules`.
**Interfaces:** `updateTask(context,payload)`, `updateEvent(context,payload)`, `updateRecipe(context,payload)` -> Promise. Context actual `{ db, spaceId, uid }`. Helper `updateOwnedEntity(context,kind,payload,fields)` usa `entityRef` y `onlineTransaction`, lee documento actual, verifica autor y expected Task 1, modifica solo fields. Convertir ingredientsText a ingredients al comparar receta. No enviar expected ni id como campos de documento.
- [ ] Tests de CRUD parcial: propio permitido, ajeno/anónimo/no verificado/no miembro/revocado denegado, autor y createdAt inmutables; campos extra y datos inválidos denegados directamente por reglas. Estado de tareas sigue modificable por ambos, pero no se pueden mezclar cambios de contenido ajeno con done. Eventos mantienen asistencia/comentarios; recetas conservan asignaciones. Dos ediciones simultáneas sobre mismo contenido original: una gana y otra detecta conflicto. Tarea con done actualizado no es conflicto de contenido.
- [ ] Run `npm run test:firebase -- editing`; Expected: FAIL antes de añadir acciones/reglas.
- [ ] Implementar acciones/mapa y reglas: contenido task solo title/description por autor; toggle conserva permiso done-only para miembros. Eventos separar permiso attendance-only actual del content-only del autor y reutilizar validación de campos. Recetas update solo campos de contenido por autor y las mismas validaciones de alta. Prohibir cambios de profileId/createdAt y campos extra, sin afectar subcolección comments.
- [ ] Run `npm run test:firebase && npm test`; Expected: PASS todas las reglas anteriores y nuevas.
- [ ] Commit `feat: protect owner edits in Firebase rules and transactions`.

### Task 3: Edición atómica de gastos abiertos
**Files:** Modify `src/firebase/accounts.js`, `src/data/firebase-store.js`, `firestore.rules`; create `tests/firebase/expense-editing.test.js`.
**Interfaces:** `updateExpense(context,{ id, expectedCycleId, expected, concept, amount })` -> Promise. expected={concept,cents}. Reutilizar parseCents, text(concept,150), entityRef, onlineTransaction.
- [ ] Tests: aumentar/reducir importe propio y cambiar solo concepto; paidA/paidB se ajustan por delta, count no cambia, fechas/autor/ciclo permanecen. Rechazar gasto ajeno/cerrado/missing, expected incorrecto y raíz cambiada. Denegar escritura aislada de importe sin contadores, contadores falsos, transferencia entre pagadores y ediciones de múltiples gastos cuyo saldo no corresponde. Carrera edición/liquidación conserva total y documentos archivados; carrera edición/alta conserva ambos cambios; dos ediciones del mismo expected producen solo una ganadora.
- [ ] Run `npm run test:firebase -- expense-editing`; Expected: FAIL por operación/permisos ausentes.
- [ ] Implementar transacción leyendo raíz, ciclo y gasto antes de escribir; exige ciclo indicado igual a raíz y status open, propiedad y contenido original. Diferencia `newCents-oldCents`, cambia solo aportación del pagador y `lastExpenseId=id`, no count. Si datos no cambian, retornar sin escrituras después de validar. No reintentar contra un ciclo diferente ni sustituir expected en un reintento.
- [ ] Reglas: nueva prueba de edición enlazada ciclo↔gasto con get/getAfter; gasto existente del autor en ciclo actual open, diff solo concept/cents, validados, metadatos inmutables. Ciclo diff solo paidA/paidB/lastExpenseId, count y estado sin cambios; lastExpenseId identifica el único gasto editado, y contribución exacta por delta del gasto antes/después, otra aportación intacta, enteros y total dentro de los límites actuales. Mantener intactas las pruebas existentes de alta/liquidación. Manejar rechazos por lectura obsoleta bajo contención sin reinterpretarlos como pérdida de acceso general ni silenciar denegaciones reales: releer de servidor para distinguir conflicto/ciclo cerrado de permission-denied persistente.
- [ ] Run `npm run test:firebase && npm test`; Expected: PASS incluidas carreras existentes de liquidación/altas.
- [ ] Commit `feat: edit open expenses with atomic balance adjustments`.

### Task 4: Formularios de edición y pruebas navegador
**Files:** Modify `src/views/tasks.js`, `src/views/calendar.js`, `src/views/recipes.js`, `src/views/accounts.js` y CSS de esas vistas; create `tests/e2e/editing.spec.js`, `tests/e2e-firebase/editing.spec.js`.
**Interfaces:** Capturar expected al abrir formulario usando Task 1, no actualizarlo con snapshots. Reutilizar métodos de creación con argumento opcional entity; las altas mantienen sus acciones y textos actuales. Nuevos submit «Guardar cambios», títulos «Editar tarea/evento/receta/gasto». Botones con nombre accesible «Editar [título/concepto]» por elemento propio, sin botones anidados en tarjetas ya button. En eventos/recetas colocar acceso desde diálogo de detalle, cerrándolo limpiamente antes de abrir formulario; limpiar suscripción de comentarios. Tareas/gastos acceso en filas; historial sin controles.
- [ ] Tests demo desktop/móvil por tipo: botón solo propio, formulario precargado, cambios guardados tras reload, cancelar no modifica, URL insegura/campos inválidos conservan datos. Tarea ajena se marca/desmarca desde ambos perfiles; content-only edit mantiene done. Cambiar fecha de evento mueve su día seleccionado y conserva comentarios/asistencia. Cambiar receta refleja nuevo título en menú con mismo ID. Editar gasto actual recalcula resumen e historial no ofrece editar. Comprobar foco y ausencia de scroll horizontal a 375px.
- [ ] Run `npm run test:e2e -- editing`; Expected: FAIL por controles ausentes.
- [ ] Implementar formularios con showDialog/saveAction, valores precargados mediante .value y escaping actual; deshabilitar doble envío mientras guarda y conservar borrador/error. No destruir formulario ante snapshots de contenido compartido. Capturar ID/ciclo y expected antes de abrir; rechazar cambios de propietario/sesión. No añadir botones borrar.
- [ ] Tests Firebase de dos contextos: autor edita, otro recibe y no puede editar, tarea desmarcable por otro; mantener borrador ante snapshots, conflicto de dos pestañas detectado sin perder entrada, error/offline/pendiente y revocación/logout con formulario abierto. Carrera gasto liquidado mientras editas muestra error y conserva entrada sin éxito tardío.
- [ ] Run `npm run test:e2e && npm run test:e2e:firebase`; Expected: PASS todos los tests. Si los tests finales de integración pasan al añadirlos, registrarlos como integración de código ya implementado, no como RED ficticio.
- [ ] Commit `feat: add prefilled owner-edit forms across shared sections`.

### Task 5: Documentación, regresión y revisión
**Files:** Modify `README.md`; create `docs/superpowers/reviews/2026-12-08-owner-editing.md`.
**Interfaces:** Documentar campos editables, propiedad, excepción de estado de tareas, conflictos y prohibición de modificar historia. Sin despliegue/push implícitos.
- [ ] Actualizar documentación y revisar diff completo contra spec y Review Focus; revisión propia si no hay subagentes, declararlo. Hallazgos importantes se corrigen con tests RED→GREEN; menores quedan explícitos en el informe.
- [ ] Run `npm test && npm run test:firebase && npm run test:e2e && npm run test:e2e:firebase && npm run build && npm audit --omit=dev && git diff --check`; Expected: suites PASS, build correcto, auditoría de producción sin avisos (investigar y declarar cualquier desviación).
- [ ] Registrar resultados reales y decisiones en revisión; commit `docs: document owner editing permissions and verification`.
- [ ] Dejar rama local lista, sin push/merge/deploy hasta autorización del usuario.
