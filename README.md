# Hitstamina · v3.0.0

**[Abrir la aplicación](https://r4f4s4n.github.io/hitstamina/)** · PWA · GitHub Pages

Juego musical cronológico por equipos, diseñado para smartphone, de uso personal y no comercial. Antes llamado HitsterBrainz. No reproduce, descarga ni aloja audio: abre una canción en YouTube Music a través de su enlace oficial, o muestra ese mismo enlace como QR. Android decide qué aplicación abre el enlace según sus ajustes. El servicio puede requerir pulsar Play y revelar título/artista en su pantalla: quien adivina debe evitar mirarla. No se promete reproducción automática ni funcionamiento con clientes de terceros. Qobuz queda pendiente de una autorización oficial.

## Cómo jugar

1. Elige mazo, equipos y dificultad. Cada equipo tiene un nombre aleatorio de los 41 disponibles, que puedes cambiar por otro de la lista o uno personalizado. Se reserva una carta inicial para cada equipo. En Original con quesitos se escucha como carta 0: acertar artista y título concede el segundo quesito; la carta se queda siempre. La línea temporal muestra la carta 0 boca abajo y la descubre al revelar, sin huecos de colocación. Después empieza quien tiene la carta de año más antiguo.
2. En cada turno, abre la canción o escanea su QR en otro dispositivo. Toca un espacio de la línea temporal (antes, entre o después).
3. Los rivales pueden gastar un quesito para proponer otro espacio. Revela la carta y valida la información verbal que hayan acertado (si procede).
4. La app evalúa la colocación automáticamente, incluyendo años iguales. El equipo que acierta o el primer equipo que acierte el reto gana la carta. El primer equipo que alcanza diez cartas gana.

- **Original:** colocación cronológica; quesitos opcionales (1 al comienzo; uno por acertar el título y artista de la carta 0 o de tu turno, máximo 5).
- **Pro:** además del orden, título y artista (5 quesitos iniciales, sin ganar más).
- **Experto:** también el año exacto (3 quesitos iniciales, sin ganar más).
- **Cooperativo:** un equipo y 5 quesitos; cada error cuesta uno. Se puede ajustar el objetivo de cartas a 5, 10 o 15.
- En competitivo, un quesito permite cambiar de pista o retar un hueco distinto; tres quesitos se canjean por una carta. La opción de pista no disponible permite reemplazar una canción sin penalización por fallo técnico.

## Corregir partida

Desde Opciones, antes de colocar o tras resolver, y desde el resultado final, se pueden reasignar cartas resueltas o canjeadas y ajustar quesitos por separado. La carta inicial queda fija. El registro empieza al instalar esta versión y se guarda con la partida. Deshacer devuelve la última canción resuelta al equipo original para repetir la colocación y los retos. Restaura los saldos previos, mantiene el historial de escucha y deja la siguiente carta en el mazo. Un salto o canje posterior cierra esa posibilidad.

## Karaoke a ciegas

El micrófono del panel de reproducción abre la letra. El QR con nota musical abre una vista independiente en otro navegador. Cada móvil controla la letra con las flechas. Si hay tiempos, ▶ inicia un reloj local que se puede pausar o ajustar por frases. No hay acceso al micrófono, sincronización entre móviles ni control de YouTube Music.

Solo al solicitar karaoke, el navegador consulta [LRCLIB](https://lrclib.net/docs) por título y artista. Se requiere conexión. Se exige coincidencia normalizada de ambos y se ocultan sus palabras y cifras de cuatro dígitos en la letra. También se ocultan palabras y parejas de palabras a modo de señuelo, dando prioridad a las repeticiones. La selección es estable para la misma letra en el móvil y el QR. Se intenta ocultar alrededor del 13 % del texto. Si el título, el artista y los años ya cubren esa proporción, se mantienen ocultos sin añadir más huecos. Puede haber pistas indirectas o diferencias de versión. El QR contiene el identificador público de la letra, sin datos de la partida. Ocultar la respuesta en pantalla no impide averiguarla inspeccionando las peticiones. La letra no se guarda en el histórico ni se incluye en exportaciones.

## Histórico de partidas

En Inicio → Histórico se conservan resultados locales, con edición de integrantes y nombre de la partida, estadísticas de equipo y revancha. Se puede registrar una partida anterior manualmente. El resultado se actualiza al corregir una victoria y se retira si se reabre el juego. Reiniciar canciones no elimina partidas. La copia de datos incluye nombres y resultados, el enlace para compartir canciones no.

Los nombres son opcionales. Se pueden introducir separados por comas al editar un equipo, al finalizar o en el histórico. El ranking usa el nombre normalizado y solo cuenta partidas competitivas con ganador. Usa nombres distintos para dos personas que se llamen igual. Los tiempos incluyen descansos. Las estadísticas de turnos miden decisiones registradas, sin deducir autoría individual.

En **Ranking → Filtrar jugadores**, selecciona los nombres para comparar solo las partidas competitivas con ganador en las que participaron todos ellos, incluso en equipos distintos o con más participantes. Se recalculan también las rachas y las estadísticas por mazo. **Ver todos** recupera el ranking general.

### Recuperación local de Nochevieja

Abre la aplicación con el fragmento `#recuperar` en el mismo perfil que utilizaste para jugar. La vista no modifica datos hasta que se confirma. Compara el historial antiguo de Generación 66 con el reparto y el montón. El límite entre partidas es una estimación que exige confirmar que se jugaron exactamente dos partidas sin cambios de cartas iniciales. Sin evidencia suficiente, permite guardar solo el último marcador y las cartas conservadas. La recuperación añade la sección de histórico sin sustituir el resto del almacenamiento. El parche no puede acceder a perfiles distintos ni recuperar datos borrados.

En **Detalles y opciones → Canciones** puedes buscar por artista, título o año, ordenar por fecha de publicación y abrir el enlace disponible en YouTube Music. La posición corresponde a la lista guardada, que puede ser parcial o estimada en partidas recuperadas.

En **Estadísticas** puedes filtrar por mazo. La distribución musical incluye las cartas utilizadas con año conocido. Los aciertos por década solo consideran los turnos con año registrado. Las medias de duración usan las partidas con reloj.

## Compartir partidas

En **Histórico → Partidas**, elige **Compartir histórico completo**, **Seleccionar partidas** o **Compartir partida completa** en el resultado concreto. Esta última opción también aparece al terminar. El envío contiene nombres, resultados, estadísticas y canciones de las partidas seleccionadas. Cualquiera que tenga el enlace, QR o archivo puede leerlos. No incluye el resto del mazo ni permite continuar la partida.

Abre el enlace o usa **Histórico → Importar partidas** para pegarlo o elegir el JSON. Si el envío no cabe en un enlace, comparte el archivo (hasta 5 MB por lote). Revisa las nuevas, elige si quieres evitar que vuelvan a sonar sus canciones y confirma. El ranking se calcula en cada dispositivo. Las copias idénticas se omiten, los cambios sobre la misma partida requieren elegir qué versión conservar. Dos partidas anotadas por separado tienen identificadores distintos. Para enviar cambios posteriores, comparte otra vez.

## Compartir canciones

Al finalizar una partida nueva, pulsa **Compartir solo canciones** antes de iniciar la siguiente. Enseña el QR para que lo lean con la cámara o envía el enlace por WhatsApp. En **Mis mazos → Historial de escucha → Compartir todas las canciones usadas** se puede compartir el historial completo, que también incluye partidas antiguas. Si el enlace se abre en un navegador distinto, pégalo en la instalación que usas para jugar y pulsa **Revisar enlace**.

Se muestran los totales antes de confirmar. Solo se incorporan las canciones nuevas. Se conserva el turno actual y se evitan repeticiones en los siguientes sorteos. No se copian mazos, equipos, resultados ni la partida guardada. No hay cuentas ni sincronización en segundo plano. La aplicación registra aperturas, QR y cartas utilizadas, sin comprobar si el audio llegó a sonar.

El fragmento del enlace contiene un mapa de bits del índice fijo de grabaciones oficiales de la versión 1 y, para otras grabaciones, identificadores de vídeo en grupos de hasta 32. Comparte todas las partes cuando aparezca el selector. No se envían títulos ni artistas, pero quien tenga el enlace puede identificar canciones. El control de integridad detecta errores de copia. Solo acepta enlaces de confianza.

## Catálogo

- Legacy: 999 cartas. Reúne las 378 originales, 362 incorporaciones y las 259 canciones que antes solo estaban en Hits o Generación 66.
- Hits: 300 cartas.
- Generación 66: 368 cartas, pensadas para público español nacido alrededor de 1966.
- Gizzverse reúne 1.185 cartas tras combinar las 347 originales con Universo musical (1.120 cartas, 282 en común). La [guía de fuentes](docs/king-gizzard.md) contiene spoilers.
- Los cuatro mazos suman 2.852 entradas y 2.167 grabaciones distintas. Hits y Generación 66 comparten 137 canciones. Gizzverse comparte 17 con Legacy. El historial global evita repetirlas entre mazos.
- Los enlaces de YouTube Music se guardan en `src/data/youtube-links.js`, `src/data/king-gizzard.js` y `src/data/king-universo.js`. La disponibilidad y el inicio automático dependen del dispositivo y la cuenta.
- Se ha corregido una atribución anterior: «No te fallaré», Los Lunes Que Quedan, con referencia al álbum publicado en 2000 ([MusicBrainz](https://musicbrainz.org/release/3b0bdf81-20e7-4998-ab41-dfb4ebbf2a7d/disc/1), [edición del álbum](https://www.ultimahora.es/noticias/cultura/2000/06/13/908119/los-lunes-que-quedan-presento-el-sabado-en-palma-su-ultimo-disco.html)); se mantiene su ID anterior para no perder historial.
- Las fechas de los mazos incorporados son referencias editoriales de las publicaciones originales, no una certificación exhaustiva de todas las ediciones.
- En Mis mazos → Crear mazo, copia el prompt universal a tu modelo favorito. Pídele una selección y un archivo JSON con `name` y `tracks`. Elige el archivo, revisa el nombre, las canciones jugables y los enlaces directos, y confirma la importación. La opción manual permite pegar JSON/CSV (incluidos bloques de código) o crear un mazo vacío. No hay integración de pago ni dependencia de un proveedor de IA.
- Importa CSV (`title,artist,year,youtubeUrl`) o JSON con `tracks`, o grabaciones MusicBrainz con relaciones explícitas. Solo se importan canciones con enlace directo de YouTube. Si faltan enlaces, puedes importar el subconjunto válido o copiar instrucciones de corrección para la misma IA. Si no queda ninguna, se bloquea la importación. Los prompts evitan spoilers salvo petición expresa. La app solo comprueba el formato de los enlaces. Las cartas antiguas sin enlace se conservan para editarlas y quedan fuera de los nuevos repartos. Las que no tengan año no participan en el juego. La biblioteca permite corregir enlaces y gestionar mazos propios.

## Identidad visual: festival de todas las épocas

Hitstamina tiene una identidad inspirada en los festivales. La H de Hitstamina es el propio símbolo: un altavoz de festival con luces RGB, láseres y una silueta que estornuda; «tamina» tiene un degradado amarillo cálido. El logotipo y el icono oscuro forman una identidad coherente. El tema Escenario nocturno usa azul petróleo y luces de escenario; cada mazo recibe una identidad de acento distinta, sin perder el color del equipo durante la partida. La selección de mazos funciona como un cartel; las cartas ganadas son entradas con un estampado abstracto propio de su década y el color del equipo. Las cartas ocultas usan únicamente un estampado neutro, sin pistas del año. El diseño no utiliza carátulas ni fotografías de artistas. Los vectores de marca se generan desde `scripts/build-brand-vectors.mjs` (contornos en `scripts/brand/letterforms.json`); `scripts/render-brand-icons.py` produce los PNG a 192/512 px y un icono adaptable con margen seguro.

## Navegación y pantalla de partida

La portada permite elegir directamente el mazo y continuar a la configuración de equipos. Los nombres, colores y niveles se editan en una ventana por equipo; volver al mazo o a Mis mazos conserva la configuración en curso. El botón de ayuda (?) abre una guía de las reglas en cualquier pantalla. Los pasos mantienen las acciones principales a la vista; si hay muchos equipos o mazos, se desplaza únicamente la lista. Mis mazos tiene su propia zona desplazable para administrar canciones y copias.

La vista de turno está compactada para móvil: marcador, reproducción y línea temporal, con el QR, copia de enlace, otras líneas, retos y acciones secundarias en ventanas emergentes. Las líneas largas se recorren horizontalmente; en pantallas especialmente bajas también se puede consultar la línea desde la vista de revelación o resultado.

## Persistencia y actualización

El juego guarda mazos, enlaces, historial global y partida en localStorage (`hitsterbrainz.v3`). El nombre de esta clave y la etiqueta interna del formato de copia (`hitsterbrainz-backup`) se conservan para que los cambios de marca y ruta no eliminen partidas, historial ni copias anteriores en el mismo perfil de navegador. Si detecta datos 2.0, migra mazos personales e historial conservando los IDs; la partida de preguntas antigua no se continúa en el nuevo juego. El registro 2.0 queda intacto para recuperación y la rama `v2` permanece como referencia estable. Los historiales antiguos por mazo se unen al cargar una partida o copia; el nuevo historial reconoce IDs compartidos, MBID, enlace directo y título/artista normalizados. Eliminar un mazo o editar su enlace no borra el consumo global. Solo «Reiniciar historial global» en Mis mazos → Historial de escucha vuelve a habilitar las canciones con enlace válido en todos los mazos y cierra la partida guardada.

En Mis mazos, «Reiniciar» permite volver a jugar las canciones escuchadas solo en el mazo seleccionado. Cierra la partida guardada si pertenece a ese mazo. El histórico de partidas y las estadísticas se conservan. Al volver a usar una carta se consume en todos los mazos. Las excepciones se guardan en la copia de seguridad y son locales al dispositivo. El enlace de escuchadas sigue compartiendo el historial global.

Una carta se consume al repartirla, acceder a su enlace/QR, revelarla, saltarla o comprarla. Las restantes siguen disponibles. Solo el reinicio explícito de un mazo permite repetir. Las copias JSON no contienen audio ni credenciales. Una ventana obsoleta bloquea mutaciones hasta cargar los datos actuales.

La app funciona offline tras la primera carga completa (excepto YouTube Music). En Chrome Android, menú → instalar aplicación/añadir a pantalla de inicio. Si hay una actualización disponible, pulsa «Actualizar app» después de terminar cualquier edición. Los iconos del manifiesto se publican con URL basada en su contenido para que Chrome detecte nuevos diseños sin reinstalar; Android puede pedir que se acepte el cambio de identidad. Si instalaste la PWA desde la antigua ruta `/hitsterfy/`, abre la nueva URL desde Chrome e instala Hitstamina de nuevo. La clave de almacenamiento local se mantiene en el mismo origen; si no aparecen tus datos (por ejemplo, por usar otro navegador o perfil), restaura la copia JSON desde Mis mazos. No borres los datos de Chrome ni marques la opción de borrar datos al desinstalar la PWA antigua antes de comprobarlo.

## Desarrollo y QA

Node.js 22+, React 19/Vite, qrcode. Sin backend, cuentas ni secretos. La lógica cronológica vive en `src/timeline.js`; persistencia v3 en `src/v3state.js` y `src/v3storage.js`. La lógica y pruebas 2.0 se mantienen para compatibilidad de datos; la interfaz antigua está en la rama `v2`, no en los componentes de la app actual.

```sh
npm ci
npm run check
npm run dev
npm run preview
```

La misma puerta de calidad que ejecuta GitHub Actions se puede correr localmente
con perfiles de navegador aislados, sin solicitar audio ni abrir YouTube Music.
Después de `npm ci`, instala las dependencias de QA (CI usa Node 24 y Python 3.12):

```sh
python -m pip install -r requirements-qa.txt
python -m playwright install chromium
python -u scripts/qa.py
```

Playwright y Pillow están versionados en `requirements-qa.txt`; axe-core y jsQR son dependencias de desarrollo fijas en `package-lock.json`. No forman parte del bundle de producción. El ejecutor activa ambas comprobaciones (accesibilidad y decodificación QR), y falla si cualquier prueba falla. GitHub Pages publica `dist` desde `gh-pages`; la fuente activa está en `master` (rama principal), el alojamiento es gratuito. El repositorio y la aplicación se publican bajo `hitstamina`. La rama `v3` se conserva como referencia de la evolución de la versión 3, integrada en `master`; los nuevos cambios parten de la rama principal. Historial de mejoras 2.0: [registro técnico](https://github.com/r4f4s4n/hitstamina/blob/v2/docs/overnight-review.md).

### Refactorizaciones sin cambios visuales

Para comparar el resultado con una versión pública conocida, conserva sus archivos
estáticos como referencia antes de compilar. Utiliza nombres de carpetas nuevos
para no mezclar archivos de versiones diferentes. Estos comandos sirven tanto en
Bash como en PowerShell (ejecutar desde la raíz de la rama `master`):

```sh
git clone --single-branch --branch gh-pages https://github.com/r4f4s4n/hitstamina.git ../hitstamina-baseline-repo
git -C ../hitstamina-baseline-repo archive --format=zip --output=../hitstamina-baseline.zip HEAD
python -m zipfile -e ../hitstamina-baseline.zip ../hitstamina-baseline
python -u scripts/qa.py --baseline ../hitstamina-baseline
```

La referencia está fuera de `dist` para que la compilación no la sobrescriba.
El ejecutor incluye la comparación visual y, cuando el service worker cambia,
la actualización PWA; si no cambia, indica que no hay una actualización que
simular.

La comparación usa datos aleatorios reproducibles, cuatro tamaños de pantalla,
los cuatro mazos e inspecciona el recorrido real del juego sin solicitar música.
Se espera igualdad visual; se tolera únicamente el redondeo de antialiasing de
un nivel RGB en un máximo del 0,01% de píxeles. Las diferencias reales se guardan
en `visual-diffs/` para revisarlas. Complementa, no sustituye, las pruebas de
reglas y persistencia de `npm test` y la regresión funcional de Chromium.

Si cambia el service worker, comprueba también la actualización desde ese mismo
build anterior, simulando un despliegue en el mismo origen y verificando que
la partida e historial se conservan exactamente:

```sh
python scripts/check-pwa-upgrade.py ../hitstamina-baseline dist
```

Para aprender del proyecto o preparar una modificación, empieza por la
[guía de contribución y diseño smartphone](CONTRIBUTING.md).

Consulta la [arquitectura de la aplicación](docs/architecture.md), la [guía de estilos](docs/styles.md) y el [registro de refactorización](docs/refactor-2026-12-31.md) para ver
las decisiones, comprobaciones y tareas pendientes.
