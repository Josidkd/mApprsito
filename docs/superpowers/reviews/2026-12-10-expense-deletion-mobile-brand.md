# Revisión: borrado de gastos abiertos y marca móvil

## Alcance y método
Base `c8f01cc`, rama `bbeta_0.2_navidad`. Commits de implementación: `7974394`, `28e97fd`, `abc03c9`.
Revisión propia en pasada separada sobre el paquete/diff completo, plan y diseño aprobado. No hay herramienta de subagentes: no se afirma revisión independiente. No se hicieron push, merge, despliegue ni borrados/escrituras sobre producción.

## Resultado
- Borrado real de un gasto propio del ciclo actual abierto, con confirmación de concepto/importe.
- Documento, aportación y contador se modifican atómicamente. Permisos y prueba del decremento en reglas, sin fiarse del cliente.
- Original obsoleto, documento ya borrado o ciclo liquidado producen aviso y no reescriben historia. Último borrado deja el ciclo abierto a cero, permite alta posterior y deshabilita liquidación vacía.
- Confirmación bloquea doble envío mientras espera y no anuncia éxito ante fallo/offline. Revocación cierra contenido privado.
- Login móvil centrado; mismo logo en barra superior móvil con perfil y Salir visibles. Miga de navegación oculta solo en móvil para dejar espacio. Escritorio conserva barra lateral.
- `theme-color` solicita `#182d32`. Metadata comprobada contra el fondo efectivo en build real; no se afirma control ni captura de la interfaz nativa del navegador.

## Verificación observada
Última verificación completa mediante task-done:
- `npm test`: 37/37.
- `npm run test:firebase`: 40/40.
- `npm run test:e2e`: 56/56.
- `npm run test:e2e:firebase`: 36/36.
- `npm run build`: correcto.
- `npm audit --omit=dev`: cero vulnerabilidades.
- `git diff --check`: correcto.
**169 pruebas.** Firebase solo en `demo-marsito-beta` y emuladores.

Se observaron fallos iniciales por acción/control de borrado ausentes, logo de login sin centrar y metadata antigua. Los tests de denegación/historia ya protegidas y los de integración añadidos sobre código funcional pasaron desde su primera ejecución; no se afirma un RED artificial. Un test de tamaños de pantalla falló porque el propio test persistía un nombre largo y luego buscaba «Entrar como Álex»; se confirmó la causa con el snapshot accesible y se seleccionó la identidad estable del perfil, sin modificar lógica de producto.

Cobertura: ajeno/anónimo/no verificado/no miembro/revocado; borrado aislado, contadores falsos, múltiples documentos con un testigo; carreras borrar/editar y borrar/liquidar (cinco cada una), dos borrados con alta competidora; expected obsoleto; confirmación cancelada; guardado pendiente/fallido/offline; sincronización entre dos sesiones. Logo y controles en 320/375/430px tanto demo como Firebase con nombres largos.

## Muestra visual
Capturas del build local real (login Firebase sin credenciales) y app demo logada, sin datos privados. Se revisaron las capturas del login centrado y barra superior; el compañero visual muestra también cuentas y confirmación de borrado. Archivos locales excluidos de git bajo `.superpowers/brainstorm/`. La muestra no acredita despliegue.

## Decisiones tomadas
1. Mantener el checkout/ramo activos, según autorización y preferencia anterior, sin worktree adicional. Coste: no se pueden abrir las dos versiones de la rama en este mismo directorio a la vez.
2. Reutilizar `lastExpenseId` como testigo del gasto borrado: puede apuntar a un documento que ya no existe. No es una referencia de UI ni una clave foránea; altas/ediciones posteriores sustituyen el marcador y liquidación no lo dereferencia. Coste: herramientas externas de inspección no deben asumir que ese marcador siempre identifica un documento existente. Evita migración/campos de control nuevos y queda cubierto por regresión de altas/ediciones/liquidación.
3. Ocultar breadcrumb solo en móvil para dejar sitio al logo; el título de la vista y navegación inferior siguen identificando la sección. Coste: no se ve esa miga redundante en pantallas pequeñas.

## Evaluación
Sin fallos críticos o importantes conocidos pendientes tras la revisión; sin menores nuevos diferidos. No se amplía a papelera, borrado masivo ni gastos liquidados. Persisten los avisos previos de herramientas de desarrollo documentados en README; no se cambiaron dependencias.
Revisión propia más débil que una independiente. Publicación de reglas y build, subida de commits y aceptación manual con cuentas reales requieren autorización posterior.
