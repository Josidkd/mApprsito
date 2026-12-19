# Orden y colores de gastos

Diseño aprobado a partir de la demo visual, con instrucción explícita de implementar: **más nuevo primero, más antiguo al final**, en ciclo actual y gastos de ciclos liquidados. También mantener ciclos liquidados del más reciente al más antiguo.

## Enfoque
Ordenar copias de las listas por `createdAt` descendente en la presentación compartida, no invertir el orden recibido ni ordenar por concepto, ID aleatorio o fecha civil del gasto. No modificar datos financieros, permisos, consultas, índices o documentos de historia. Añadir timestamp a nuevas altas demo para coherencia. Las altas Firebase ya guardan timestamp del servidor y las ediciones lo conservan.

Colores adoptados de la propuesta inicial: borde lateral, nombre y pictograma del pagador; primer perfil coral, segundo verde, con leyenda textual. Mantener el nombre visible, no depender solo del color. La asignación depende de la posición estable del perfil del espacio, no de quién está logado. Aplicarla también a las filas archivadas usando los perfiles de ese ciclo. Autor desconocido: estilo neutro.

## Casos límite
- Empates de timestamp disponible: desempate estable por ID; no inventar un orden temporal que los datos no permiten conocer.
- Demo antigua sin timestamp: conservar el orden de inserción conocido de su array, invertido para mostrar primero los últimos. No fabricar horas históricas ni resetear datos. Si hay altas nuevas con timestamp, se muestran antes que esos datos antiguos.
- Editar concepto/importe no cambia la fecha de alta ni mueve la fila. Eliminar solo aplica al ciclo abierto conforme a permisos existentes.
- Mostrar momento de alta cuando exista una fecha válida, manteniendo un texto seguro sin hora inventada para los antiguos. Sin selector persistente de orden: se aplica la elección del usuario de forma fija.

## Alcance y verificación
Misma rama `bbeta_0.2_navidad`; sin push/merge/deploy no solicitados. Pruebas de orden no mutante, empates, datos antiguos y autor desconocido; navegador escritorio/móvil con arrays y IDs deliberadamente desordenados; historial, cambio de perfil, edición sin reordenar y sincronización Firebase mediante emuladores. Conservar saldo, historial inmutable, controles propios, logo y tema.
