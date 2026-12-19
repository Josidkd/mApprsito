# Revisión: orden y colores en cuentas

Base `c49c447`; rama `bbeta_0.2_navidad`. Commits de implementación: `45203d5`, `455dbfb`. Diseño aprobado desde demo con instrucción explícita de implementar newest-first en gastos actuales y liquidados.

## Método y resultado
Revisión propia en pasada separada sobre paquete/diff completo, helpers, vista/CSS y tests; no hay herramienta de subagentes ni revisión independiente. Se revisó captura móvil de cuentas actuales e historial. No se hicieron push, merge, despliegue ni escrituras sobre Firebase real.

- Filas de ciclo actual y archivadas comparten orden por createdAt descendente; ciclos por fecha de liquidación descendente (en el adapter existente se expone como createdAt).
- Se ordenan copias, sin mutar arrays del store. Edición no cambia createdAt ni mueve posiciones.
- Borde, nombre y pictograma tienen tono estable por pagador, con leyenda textual. Autor desconocido neutro. Misma asignación al cambiar usuario o ver historia.
- Alta demo guarda timestamp; datos anteriores sin él se conservan sin fabricar horas. La hora visible de los datos nuevos usa zona local del navegador.
- No se modifican reglas, consultas, índices, dinero, autoría, controles de edición/borrado ni documentos de historia.

## Verificación observada
- `npm test`: 42/42.
- `npm run test:firebase`: 40/40.
- `npm run test:e2e`: 60/60.
- `npm run test:e2e:firebase`: 38/38.
- `npm run build`, `npm audit --omit=dev`, `git diff --check`: correctos; cero avisos en dependencias de producción.
**Total: 180 pruebas.** Unitarias nuevas tuvieron cinco fallos iniciales por interfaces/fecha de alta ausentes. Navegador reprodujo el orden actual incorrecto antes de integrar la vista. La prueba Firebase nueva pasó a su primera ejecución como integración de código ya implementado; no se afirma un RED artificial.

La llamada combinada de verificación superó el límite de tiempo del harness después de terminar las cuatro suites correctamente (cada log contiene resultado y salida satisfactoria). Se ejecutaron build, auditoría y diff-check por separado, sin modificar código. El gate unitario final se repitió al cerrar la tarea. No se omitieron fallos de tests.

Cobertura: IDs/arrays y fechas civiles que no reflejan cronología, listas no mutadas, empates, fechas desconocidas/inválidas, persistencia demo anterior, autor desconocido, nombre largo/375px, cambio de perfil, edición sin reordenar, saldo intacto, dos sesiones Firebase y carga diferida de gastos de dos ciclos cerrados. No controles nuevos de escritura en historial.

## Decisiones
1. Mantener el checkout activo, conforme a preferencia y rama solicitada. Coste: no se pueden usar ambas versiones simultáneamente en ese directorio.
2. Usar la propuesta inicial de borde/nombre con tono coral/verde y orden fijo elegido por el usuario. Los selectores de la demo eran comparadores visuales, no requisitos de la app. Coste: no hay selector permanente de orden o estilo.
3. Para timestamps iguales en la precisión disponible, desempatar por ID; para demos antiguas sin timestamp, invertir el orden de inserción conocido y situarlas tras los registros fechados. Coste: no se puede recuperar una hora inexistente ni distinguir temporalmente altas cuya precisión disponible es idéntica. No se inventan metadatos ni se migran datos financieros.

## Evaluación
Sin fallos críticos o importantes conocidos pendientes, sin menores nuevos diferidos. La revisión propia es más débil que una independiente. Publicación de frontend y subida de commits quedan pendientes de autorización; la app alojada no cambia por crear estos commits.
