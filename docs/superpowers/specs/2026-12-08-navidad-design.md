# Navidad: cartas a los Reyes Magos

## Diseño aprobado
El usuario aprobó la maqueta navidad-cuaderno-v2 y pidió que las luces de colores parpadeen. Rama exclusiva solicitada: `bbeta_0.2_navidad`, partiendo de `beta_0.2`. No integrar en la rama base ni publicar sin autorización adicional.

## Objetivo y alcance
Sección temporal «Carta a los Reyes Magos». Cada miembro autorizado tiene una lista de regalos propia y puede leer las de los otros miembros. Cada regalo lleva nombre obligatorio, enlace HTTP/HTTPS opcional y notas opcionales. Su propietario puede crear, editar y eliminar regalos; ningún otro miembro puede modificarlos. Firebase sincroniza las listas entre dispositivos y las reglas de Firestore hacen cumplir la propiedad. Mantener el modo demo independiente y funcional. Temporal se refiere a esta edición del código: no borrar datos automáticamente ni introducir caducidad.

## Enfoques
Para el contenido se consideraron texto libre, lista de regalos o ambos. El usuario eligió lista de regalos. Integrar en las vistas, adaptadores y Firebase existentes, sin nuevo framework ni backend. Separar los documentos navideños de los datos existentes. El tema se aplica a toda la app de esta rama, no solo a la carta.

## Apariencia
La propuesta inicial gótica oscura fue revisada a petición del usuario: más pixel art y más Navidad. Verde abeto, rojo cálido, crema y detalles dorados; guirnaldas, árbol y adornos pixel art originales. Mantener una influencia de fantasía gótica sin copiar personajes o recursos de películas. Tipografía legible en cuerpo; detalles retro en encabezados y controles.
La carta es una hoja clara arrancada de cuaderno, rayada, con margen, agujeros y bordes rasgados. Tres Reyes Magos dibujados mediante SVG original con trazos sencillos de rotulador. Lista numerada con edición propia y vista ajena de solo lectura. Referencia local: `.superpowers/brainstorm/602-1796761263/content/navidad-cuaderno-v2.html`.
Luces de colores con parpadeo suave y alternado, sin destellos rápidos. Respetar `prefers-reduced-motion` dejándolas fijas. Adaptar navegación a seis secciones en móvil sin desbordamientos. Aplicar tema a login, todas las vistas, formularios, diálogos, estados de error y vacíos, manteniendo contraste y foco visible.

## Seguridad y comportamiento
Identidad derivada exclusivamente de Auth en Firebase; membresía activa y correo verificado conservan los requisitos actuales. Cada escritura valida campos y límites tanto en cliente como en reglas. Escapar texto, restringir URLs a HTTP/HTTPS y abrir enlaces con protección apropiada. Guardado confirmado por servidor, sin éxito anticipado ni cola offline; conservar formulario ante fallos. Cierre de sesión o revocación elimina datos y diálogos privados. No migrar ejemplos demo a producción.

## Fuera de alcance
Reservar regalos, compras, pagos, imágenes subidas, edición de cartas ajenas, nuevos participantes, cartas por año, borrado automático, despliegue o integración en beta_0.2. No modificar datos existentes de producción.

## Verificación
Pruebas de operaciones demo, validación y artefactos; reglas con creación/lectura/actualización/borrado y ataques de suplantación; flujos navegador desktop/móvil para cartas propias/ajenas, sincronización entre cuentas, errores y revocación. Regresión de suites existentes. Comprobar tema y animación reducida en navegador. No ejecutar pruebas automatizadas con escrituras sobre Firebase real.
