# Revisión de fin de año: 30 diciembre 2026

## 00:00 — interfaz de inicio y partida
- Pantalla de entrada reorganizada: frase del juego, tarjeta del mazo activo con contador y progreso, acciones inequívocas y guía de tres pasos.
- Estilo oscuro de alto contraste, azul/lima, tarjetas y tipografía mejor jerarquizadas; composición adaptable con controles más grandes y ronda móvil más compacta.
- Conserva las reglas, el catálogo, el historial y la PWA. Estilos adaptativos en un módulo separado para facilitar evolución y revisión.

## 00:30 — copia de seguridad local
- Descarga y restauración en Mis mazos: formato JSON versionado que conserva mazos propios, historial y partida sin duplicar el catálogo oficial.
- Valida el archivo y muestra resumen antes de sustituir explícitamente el estado. Un error de cuota o un archivo incompatible no modifican el estado guardado.
- Filtra historial huérfano de canciones eliminadas y no almacena credenciales ni audio.

## 01:00 — recuperación y refactorización de estado
- Normalización separada en recuperación de mazos, validación de partida e historial. Un mazo o fila dañada no borra el resto del estado.
- Los catálogos incorporados se restauran desde la aplicación; se eliminan IDs repetidos, se conserva el historial válido y se recuperan resultados de partidas antiguas.
- Si una partida ya no puede continuarse, se mantienen las canciones consumidas válidas. Las copias de seguridad siguen usando validación estricta.

## 01:30 — biblioteca explorable y filtros
- Tarjetas de mazos con progreso visual, selección accesible y accesos directos a importación, edición y copia.
- Buscador de títulos, artistas o años (ignora tildes), filtros por década y estado, paginación de 30 canciones y estado vacío.
- Componente de catálogo independiente; no modifica el orden de partida ni el historial.

## 02:00 — partidas de duración configurable
- Sesiones de 10, 20, 50 canciones o todo el mazo (comportamiento original por defecto). El límite se adapta a las canciones pendientes.
- El resumen distingue entre fin de partida y mazo agotado, permite jugar otra sesión y muestra canciones pendientes.
- No se consumen canciones que no se hayan usado. Se conserva el formato de estado y copia de seguridad.

## 02:30 — división de componentes y utilidades
- App queda como punto de entrada: pantalla DJ o juego. Pantallas independientes para inicio, ronda, resumen y biblioteca; componentes compartidos de QR e iconos.
- Generación de enlaces DJ, descarga de archivos e IDs de mazos centralizadas. Identificación de mazos oficiales en una sola fuente.
- Sin cambios en reglas de juego ni formatos persistentes; se reduce duplicación de cálculos de progreso.

## 03:00 — modo DJ y QR
- Vista independiente para el DJ con aviso de privacidad, título legible y pasos de búsqueda, reproducción externa y revelado en la partida.
- QR con mayor zona de seguridad, tamaño y aviso para no descubrir la respuesta en el dispositivo del jugador.
- QR y avisos asíncronos de copiar/compartir viven en la ronda específica; no pueden reaparecer en la siguiente canción.

## 03:30 — accesibilidad y foco
- Auditoría automatizada de accesibilidad en inicio, ronda, respuesta, biblioteca y DJ; corregido nombre accesible de marca.
- Navegación con teclado: salto al contenido, foco en pantalla/ronda/respuesta y edición de canción; las respuestas tienen descripción de artista y año.
- Controles, anclas y foco visible mejorados sin interrumpir formularios ni acciones de la ronda.

## 04:00 — actualización y funcionamiento offline
- Service worker con cache de versión completa por ruta de instalación. Navegación y QR DJ consistentes sin conexión; los enlaces externos siguen requiriendo internet.
- Las nuevas versiones esperan hasta cerrar las ventanas anteriores o que el usuario pulse Actualizar app. El cambio no interrumpe una partida automáticamente.
- Banner de desconexión y actualización, con aviso de terminar las ediciones. Se conserva la última caché anterior para pestañas abiertas.

## 04:30 — persistencia compacta y guardado inmediato
- El almacenamiento conserva el estado cambiante, no las tres grandes listas oficiales. Los catálogos se reconstruyen desde la versión instalada. Una partida de prueba con un mazo propio pasa de 257.181 a 1.219 bytes.
- El historial y la ronda se guardan de forma síncrona antes de abrir enlaces o aplicaciones externas; la interfaz no depende de un efecto posterior de React.
- Copias de seguridad y almacenamiento comparten la misma normalización; errores de cuota no impiden exportar los datos en memoria.

## 05:00 — protección entre pestañas
- Detecta cambios de otra ventana del mismo navegador y comprueba la última copia guardada antes de modificar datos.
- Una ventana desactualizada no sobrescribe intencionadamente la partida o el historial; detiene las acciones hasta cargar los últimos datos. Permite descargar una copia de la ventana.
- Restaurar copias sigue siendo una operación deliberada y solo se aplica a la interfaz cuando se ha guardado correctamente.

## 05:30 — modo de lectura con texto grande
- Botón Aa junto a la navegación, disponible en juego, biblioteca y DJ; preferencia guardada en el dispositivo y reversible.
- Tipografía más grande en instrucciones, respuestas, filtros y botones; controles reorganizados en pantallas estrechas para evitar recortes.
- La preferencia visual se guarda separada del historial y no cambia la partida.

## 06:00 — organización de mazos personales
- Crear un mazo vacío con nombre propio y renombrar mazos personales sin modificar IDs, historial ni partida activa. Los oficiales siguen protegidos.
- Importación separada en un componente con validación y mensajes locales; crear un mazo compartido por los dos flujos. El formulario manual permite añadir una pista de demostración a un mazo personal.
- Tres pruebas unitarias nuevas para identidad, persistencia, copia y validación. Pruebas de navegador en 320, 390 y 1280 px; corregida también la etiqueta visible del control Aa.

## 06:30 — edición de canciones sin perder partidas
- Añadir canciones, corregir metadatos o quitar pistas fuera del orden de una partida ya no borra el juego ni su puntuación.
- Si una eliminación o un cambio de enlace invalida una partida guardada, exige una confirmación específica. Corregir el enlace de una canción utilizada conserva su condición de utilizada.
- Validación y mutaciones de pistas en módulo de mazos; mensajes junto al formulario, álbum conservado y cierre de ediciones obsoletas al restaurar una copia.
- Cuatro pruebas nuevas y revisión en 320, 390 y 1280 px de cambios, cancelación, restauración, historial y accesibilidad.

## 07:00 — finalizar la partida cuando quieras
- Acción secundaria para cerrar una sesión sin tener que saltar todas las canciones pendientes. Se resume solo lo jugado, las pistas usadas pero aún sin puntuar mantienen su historial y las no utilizadas siguen disponibles.
- Confirmación visual con diálogo nativo, foco inicial en Seguir jugando, Escape y restauración del foco; compatible con modo de texto grande.
- Tres pruebas de reglas, persistencia y copia; pruebas de navegador en tres tamaños para cierre anticipado, cancelación, QR, puntuación, recarga y ausencia de repeticiones.

## 07:30 — regresión reproducible y documentación
- Nuevo comando `npm run check` (pruebas y compilación) y script opcional de regresión de navegador `scripts/smoke-browser.py`; no se añaden dependencias de ejecución ni servicios.
- 64 pruebas unitarias superadas. Tres perfiles de Chromium temporales (320×640, 390×844 y 1280×900) superan el flujo integrado: juego, DJ, QR, puntuación, cierre anticipado, no repetición, conflicto entre pestañas, shell offline, copia y restauración, importación y renombrado.
- README actualizado con la URL oficial, los tres mazos, funciones, persistencia, instalación, actualizaciones y pasos para reproducir las pruebas. Compilación idéntica a la versión publicada a las 07:00.

## Pendientes para futuras versiones
- Unificar progresivamente el resto de confirmaciones con el diálogo nativo, sin eliminar avisos destructivos.
- Las pistas sin enlace directo siguen usando búsqueda manual en Qobuz, a la espera de la API.
- Mantener la validación de metadatos y fechas editoriales; verificar los enlaces con acceso oficial si se autoriza. Las pruebas no certifican la disponibilidad real de cada canción en Qobuz ni una instalación física de Android.
