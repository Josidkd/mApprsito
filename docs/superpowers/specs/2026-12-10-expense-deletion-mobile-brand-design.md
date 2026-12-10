# Borrado de gastos abiertos y marca móvil

## Diseño aprobado en conversación
El usuario confirmó: borrar gastos no liquidados solo por su creador, con confirmación y recálculo del saldo. Añadió dos ubicaciones concretas del logo móvil: centrado en el login y visible en la barra superior cuando está logado. También solicitó que la barra del navegador tome el color predominante de la app.

## Enfoques
Para gastos se propone borrado real de un documento abierto con transacción y confirmación; no archivo/papelera, porque no se ha solicitado recuperación y ampliaría el modelo de datos. El historial liquidado no cambia. Para marca móvil se reutiliza el logo actual y CSS responsive; no crear logos alternativos ni cambiar recursos ya aprobados. Para navegador, meta `theme-color` estándar, sin intentar controlar interfaces del sistema.

## Comportamiento
- Solo el creador ve «Eliminar» en sus gastos del ciclo actual abierto. No ofrecerlo para gastos ajenos ni en historial.
- Confirmación con concepto e importe actuales, indicando que se recalcularán las cuentas. Cancelar no cambia nada. Comprobar el original confirmado antes de borrar, para no eliminar silenciosamente un gasto que cambió en otra sesión.
- Borrado, resta de la contribución correspondiente y decremento de count se confirman juntos. El otro pagador permanece intacto. Borrar el último gasto deja contador y aportaciones a cero y deshabilita liquidar. No borrar el ciclo ni cerrar el historial.
- Si el ciclo ya se liquidó, rechazar sin modificar historia. Si el gasto ya no existe o cambió, mostrar aviso sin éxito falso y conservar contexto de confirmación. Permisos en Firestore, no solo en botones.
- Mantener protocolos existentes de alta, edición, liquidación, conflictos, revocación y guardado confirmado; no introducir cola offline.
- En login móvil, el logo completo actual aparece centrado horizontalmente. Aplicar también al acceso demo para coherencia. Mantener escritorio sin cambios intencionales.
- En app móvil logada, el mismo logo aparece en la barra superior, con enlace a inicio. Preservar perfil y botón salir, navegación inferior y legibilidad; evitar desbordamiento en 320/375/430px. Se puede ocultar la miga de navegación en móvil para dejar espacio (decisión técnica propuesta).
- Meta `theme-color` = `#182d32`. Solicita el verde oscuro predominante en navegadores compatibles; no garantizar que Chrome incógnito, iOS u otros navegadores lo apliquen. No es una función comprobable mediante una captura headless de la UI del navegador.

## Alcance e integración
Misma rama `bbeta_0.2_navidad`. Sin dependencias ni servicios nuevos, borrado masivo, papelera o eliminación de gastos liquidados. Nada de push, merge o despliegue hasta autorización. No borrar ni generar gastos reales durante pruebas. Capturas de muestra usan login público o datos demo, nunca cuentas privadas de producción.

## Verificación
Tests de store, reglas y carreras borrar/editar/liquidar/alta; denegación de borrado ajeno/aislado y contadores falsos; dos sesiones sincronizadas, cancelación, offline, doble envío y revocación. Capturas de login y cabecera móvil con logo visible y sin scroll horizontal. Regresión completa, build y auditoría de producción.
