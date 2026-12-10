# Edición de tareas, gastos, recetas y eventos

## Intención
Permitir corregir datos existentes, conservando autoría y permisos. El usuario solicita que solo quien creó cada elemento pueda editarlo. En tareas, cualquier miembro autorizado debe poder marcar y desmarcar, incluso si otro la marcó por error.

## Enfoques considerados
1. Edición compartida de todos los elementos: descartada por la elección explícita del usuario.
2. Edición de contenido solo por su creador, con estado de tareas compartido: opción elegida por el usuario. Gastos limitados al ciclo abierto para mantener íntegro el historial liquidado (propuesta técnica pendiente de aprobación final).
No convertir las tareas en contenido editable por cualquier miembro: la excepción solicitada se refiere a marcar/desmarcar, no a reescribir título/descripción.

## Comportamiento propuesto
- Eventos: el creador puede editar título, fecha, hora, descripción y enlaces/imagen por URL. Mantener el ID, autor, fecha de creación, asistencia y comentarios.
- Recetas: el creador puede editar título, ingredientes, instrucciones y enlaces/imagen por URL. Mantener ID y autoría; las asignaciones del menú siguen apuntando a la misma receta.
- Tareas: el creador puede editar título/descripción. Ambos miembros pueden marcar/desmarcar cualquier tarea; no importa quién realizó el cambio previo. Editar contenido no modifica el estado completada.
- Gastos: el creador puede editar concepto e importe en el ciclo actual abierto. Conservar pagador, fecha e ID originales. Actualizar las aportaciones y el saldo atómicamente por la diferencia de importe, sin cambiar el número de gastos. Rechazar si el ciclo se liquidó mientras estaba abierto el formulario. Los gastos del historial no se editan.
- Botón Editar visible solo donde el usuario tiene permiso. Abrir formulario precargado y permitir cancelar sin cambios. No añadir borrado: no se ha solicitado.

## Persistencia y seguridad
Aplicar las mismas reglas de negocio al modo demo y a Firebase, manteniendo ambos separados. Verificar permisos en Firestore, no solo en botones. No permitir cambiar autor/createdAt ni campos ajenos a la operación. Mantener validaciones actuales de contenido y URLs. Escrituras confirmadas por servidor; formularios pendientes bloquean dobles envíos y los fallos conservan datos introducidos. Revocación/logout cierran contenido privado como ahora.

## Concurrencia
Transacciones para no sobrescribir asistencia, comentarios o estado de tarea recibidos mientras se edita contenido. Detectar cambios concurrentes del mismo contenido antes de guardar para no sobrescribirlos silenciosamente; conservar formulario y pedir revisar/reabrir. En gastos, proteger la carrera edición/liquidación y operaciones entre importes distintos.

## Alcance e integración
Trabajar sobre la rama activa `bbeta_0.2_navidad` manteniendo tema y cartas. No crear rama adicional, mezclar beta_0.2, publicar, subir a GitHub o alterar datos reales sin autorización para esos pasos. No añadir servicios ni dependencias. El plan de pruebas cubrirá stores, reglas, concurrencia y flujos escritorio/móvil con emuladores, sin pruebas automáticas de escritura en producción.

## Estado
Diseño aprobado por el usuario en conversación: campos propuestos, restricción de gastos abiertos, excepción compartida para marcar/desmarcar tareas y aviso de conflictos antes de sobrescribir. Plan: `docs/superpowers/plans/2026-12-08-owner-editing.md`.
