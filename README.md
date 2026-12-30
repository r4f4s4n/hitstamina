# HitsterBrainz 2.0 — modo enlace Qobuz

**[Abrir la aplicación](https://r4f4s4n.github.io/hitsterfy/)** · GitHub Pages · 2.0.0

Juego de adivinanzas musicales para jugar en casa. HitsterBrainz no reproduce, descarga ni aloja música: abre la pista elegida en Qobuz si dispone de enlace directo; si no, permite que el DJ busque la canción en la aplicación oficial. Hace falta acceso de reproducción válido en Qobuz para escuchar canciones completas. No requiere cuenta propia en HitsterBrainz ni credenciales de Qobuz.

## Uso

1. Elige **Hits**, el mazo predeterminado, **HitsterBrainz Legacy** o **Generación 1966**. En **Mis mazos** también puedes crear un mazo vacío o importar CSV/JSON. El mazo de prueba incluye cuatro enlaces directos de referencia.
2. Selecciona 10, 20, 50 canciones o el mazo completo e inicia la partida. Se barajan solo las pistas todavía no utilizadas, sin repetición entre partidas del mismo mazo.
3. Pulsa **Abrir en Qobuz** si existe un enlace directo, o **Preparar en modo DJ** si todavía no está asociado. El QR de Legacy abre una pantalla privada para el DJ con el texto que puede copiar en el buscador de Qobuz; el juego no revela esa información al resto. Los enlaces pueden copiarse, compartirse o escanearse desde otro móvil. La aplicación oficial puede mostrar los metadatos: lo ideal es que maneje la reproducción una persona distinta de quien adivina.
4. **Revelar** muestra título, artista y año disponible. Marca acertada o fallada y avanza. Abrir, copiar, compartir, mostrar el QR, revelar o saltar consume la pista: como la reproducción es externa, HitsterBrainz no puede comprobar si se ha reproducido realmente. La partida, los mazos y el historial de cada mazo se guardan en el almacenamiento local del navegador. En Mis mazos, el contador muestra cuántas quedan y el botón Reiniciar canciones reproducidas borra únicamente el historial del mazo seleccionado (y cierra su partida actual, si existe). Si se han usado todas, es necesario reiniciarlo para volver a jugar. Puedes **Finalizar partida** antes de agotar las rondas: conserva el resultado de las rondas terminadas, y las pistas no utilizadas siguen disponibles. Solo se conserva la última partida o resumen, no un archivo de partidas antiguas.

En la biblioteca puedes consultar el catálogo con búsqueda por título, artista y año, filtros por década y estado, y progreso por mazo. Los mazos personales se pueden renombrar y editar sin perder el historial ni cerrar una partida válida; los cambios que invalidan una partida guardada requieren confirmación. El botón **Aa** aumenta el tamaño del texto y recuerda tu preferencia en este navegador.

## HitsterBrainz Legacy

Selección editorial de **378 éxitos, 1924–2026**; rock, pop, disco, soul, hip hop, baile, música española y latinoamericana. Es una selección propia, no una copia del orden de una clasificación. La lista se mantiene en [legacy.tsv](src/data/legacy.tsv), con [95 identificadores de grabación MusicBrainz](src/data/legacy-mbids.json) asociados mediante enlaces de las series públicas consultadas. Las demás canciones contienen un enlace de búsqueda a MusicBrainz, no un MBID confirmado. Se ofrecen años editoriales de referencia (primera publicación conocida de la versión elegida, incluida la publicación en álbum anterior al sencillo); no se ha certificado individualmente cada año con la API. 

Las fuentes de selección incluyen las series públicas de MusicBrainz para [500 Greatest Songs of All Time, 2021](https://musicbrainz.org/series/355b26c9-001e-4728-852e-82b4379adb82), [edición previa](https://musicbrainz.org/series/b3484a66-a4de-444d-93d3-c99a73656905), [Billboard década 2010](https://musicbrainz.org/series/b729432c-0b19-41b0-8198-6c2007d88924), [2024](https://musicbrainz.org/series/e9de3362-6f0b-4b5c-b339-7449a08fa10c), [2025](https://musicbrainz.org/series/cfaee72b-2d3e-40a3-a8fd-f4b5846b4be9) y [2026](https://musicbrainz.org/series/0b2630ba-50f3-4b3f-a4c2-e6c5e44d4228); se consultaron también páginas de ediciones de repertorio antiguo y español. La API devolvía HTTP 403 en el entorno de creación del catálogo. No hay links Qobuz de Legacy certificados todavía: se usa modo DJ para poder jugar sin inventar IDs de pistas, mientras se completa la correspondencia.

Actualización: edita las fuentes y ejecuta `node scripts/build-legacy.mjs` para regenerar los datos de la app; el mazo se incorpora por defecto y el estado anterior del juego se conserva.

## Hits

Mazo de acceso rápido, seleccionado por facilidad de reconocimiento: **259 canciones** (194 de Legacy y 65 adicionales). La selección se mantiene en `src/data/hits-selection.txt` y `src/data/hits-extra.tsv`; se regenera mediante `node scripts/build-hits.mjs`. Cada mazo mantiene su propio historial; una canción que pertenezca a ambos puede aparecer una vez en cada mazo. Hits también usa el modo DJ para las pistas sin enlace directo confirmado. Los años adicionales son referencias editoriales pendientes de contrastar individualmente.

## Generación 1966

Mazo diseñado para una persona nacida alrededor de 1966 y criada en España. Prioriza canciones de radio, pop español, canción melódica, rumba, disco y música internacional muy conocida aquí, especialmente los años setenta, ochenta y noventa; añade algunos clásicos anteriores y de principios de los 2000. Es una selección editorial propia, orientada a la familiaridad, no un ranking. Las fuentes de contexto incluyen [la colección histórica de LOS40](https://los40.com/los40/2006/10/09/actualidad/1160344800_286737.html), [los temas de los ochenta de LOS40 Classic](https://los40.com/los40/2022/01/14/los40classic/1642156912_166621.html), [la música de los 60 de RTVE](https://www.rtve.es/play/noticias/20190215/azucar-moreno-maria-parrado-del-rio-cantan-temas-mas-importantes-anos-60/1884964.shtml) y [el archivo español de Eurovisión](https://www.rtve.es/play/noticias/20200512/mejor-cancion-espana-historia-festival-eurovision/2013886.shtml). Los años son referencias editoriales, no verificados individualmente contra todas las ediciones.

El mazo contiene **334 canciones**, tiene historial independiente y mantiene el modo DJ para pistas sin enlace Qobuz directo confirmado. Se mantiene en `src/data/generacion-selection.txt` y `src/data/generacion-extra.tsv`; recompila su módulo con `node scripts/build-generacion.mjs`.

## Instalación como PWA

En Android, abre la URL publicada en Chrome, abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Si Chrome ofrece un botón de instalación, también puedes usarlo. El icono abre HitsterBrainz como aplicación independiente; no requiere Play Store ni APK. Los datos se guardan en localStorage de ese navegador. No se sincronizan entre dispositivos y se pierden al borrar los datos del sitio. El shell y el modo DJ pueden abrirse sin conexión tras la primera carga completa, pero reproducir en Qobuz requiere conexión y una cuenta válida. Si hay una actualización pendiente, la app ofrece **Actualizar app**; termina las ediciones antes de pulsarlo. Los archivos de la nueva versión se comprueban antes de instalarse. Las pestañas desactualizadas muestran un aviso y bloquean cambios hasta cargar el estado guardado.

## Copias de seguridad locales

En **Mis mazos → Copia de seguridad**, descarga un JSON versionado con tus mazos propios, historial de canciones utilizadas y partida guardada. No incluye credenciales, audio ni una copia de los catálogos oficiales; esos catálogos se cargan desde la versión instalada. Para recuperar tus datos, abre la app en el navegador de destino, importa el archivo (máximo 5 MB), revisa las cantidades y confirma la restauración. Se sustituye el estado local actual, por lo que conviene descargar antes una copia del dispositivo de destino. Un archivo inválido no modifica los datos existentes. El acceso a Qobuz y la reproducción siguen siendo externos.

## Importar mazos

El formato CSV es `title,artist,year,url` (también admite punto y coma, tabulador y valores entrecomillados). El año es opcional: si no se ha verificado se deja vacío y el juego indica que no se conoce. Enlaces válidos: enlaces de pista HTTPS `open.qobuz.com/track/...`, `play.qobuz.com/track/...` y enlaces del reproductor `play.qobuz.com/album/...?track=...`. Los enlaces de playlists completas todavía no se pueden importar automáticamente.

También se permite un JSON con `tracks` o una lista de objetos equivalentes. Exportaciones de Soundiiz con título, artista, `platform=qobuz` y un `trackId` o una URL válida se pueden importar sin transformación; las exportaciones CSV/JSON pueden requerir su plan de pago. Si solo tienes una lista de títulos, añade sus enlaces directos obtenidos por la función Compartir de Qobuz. Las filas inválidas y duplicadas se muestran antes de crear el mazo.

Los años del CSV son los facilitados por el usuario o por la exportación (`releasedDate`), no años originales verificados automáticamente: revisa los remasters cuando sea importante. Puedes corregir los datos en **Mis mazos**. La aplicación no hace scraping del catálogo ni consulta APIs privadas.

## Mazos públicos de MusicBrainz y ListenBrainz

[MusicBrainz](https://musicbrainz.org/doc/About/Data_License) ofrece metadatos abiertos, no grabaciones. [ListenBrainz](https://listenbrainz.readthedocs.io/en/latest/users/api/playlist.html) además tiene listas públicas de grabaciones. El identificador de MusicBrainz **no** es el de Qobuz: solo aceptamos enlaces explícitos de streaming de pistas (no enlaces a álbumes, enlaces caducados ni IDs deducidos). La cobertura depende de las aportaciones de la comunidad; el resultado puede ser pequeño o incluso vacío. La primera fecha de publicación de la grabación, cuando está disponible, se usa como referencia de año, no como garantía de la fecha de la composición original.

Puedes pegar en el importador un JSON obtenido de la API de MusicBrainz con grabaciones y las relaciones URL (`inc=artist-credits+url-rels`), o generar un mazo JSON con el script de mantenimiento, sin una clave de Qobuz:

```sh
# Lista pública de ListenBrainz: sustituye URL por el enlace a la lista
node scripts/import-musicbrainz.mjs --playlist URL --out mi-mazo.json
# Lista de MBIDs de grabación (texto, un ID o URL de MusicBrainz por línea)
node scripts/import-musicbrainz.mjs --recordings grabaciones.txt --out mi-mazo.json
# Búsqueda MusicBrainz de grabaciones; expresión Lucene y límite
node scripts/import-musicbrainz.mjs --query 'artist:"ABBA"' --limit 50 --out abba.json
```

El script consulta únicamente las APIs públicas de metadatos, identificándose y espaciando las peticiones a MusicBrainz (más de un segundo entre ellas). El informe `*.report.json` lista los elementos omitidos. Importa el JSON de mazo resultante en **Mis mazos**; no importes el informe. No sobrescribe archivos ni omite silenciosamente errores HTTP. El juego sigue siendo estático: el script se ejecuta fuera del navegador al preparar mazos. No recupera audio ni llama a la API de Qobuz.

## Ejecutar y probar

```sh
npm ci
npm run check  # pruebas unitarias + compilación de producción
npm run dev
npm run preview
```

Node.js 22+ (CI usa 24). React 19 + Vite, `qrcode` generado en el navegador; sin Supabase, Spotify, backend ni peticiones de audio. No almacenar claves en variables `VITE_*`.

### Regresión de navegador (opcional)

El script de pruebas abre la compilación local bajo `/hitsterfy/` en tres resoluciones (320×640, 390×844 y 1280×900), con perfiles temporales. Comprueba el juego, QR y DJ, puntuación, cierre anticipado, no repetición, conflicto entre pestañas, shell offline, copia y restauración, importación de mazos y renombrado. No requiere cuenta de Qobuz ni contacta con sus servicios. No añade dependencias a la aplicación ni a su alojamiento.

Instalación y ejecución desde la raíz del repositorio (Python 3 y Playwright, únicamente para las pruebas):

```sh
python -m pip install playwright
python -m playwright install chromium
npm run check
python scripts/smoke-browser.py
```

El [registro de revisión](docs/overnight-review.md) detalla las mejoras y sus verificaciones.

## Despliegue

GitHub Pages (alojamiento actual, sin coste añadido): compila con `npm run build` y publica `dist` desde la rama `gh-pages` (carpeta raíz y archivo `.nojekyll`); los paths son relativos y la PWA funciona bajo el subdirectorio del repositorio.

Cloudflare Workers Static Assets: vincula GitHub y la rama `v2`, configura `npm run build` y `npx wrangler deploy` con el plan Free. El archivo `wrangler.jsonc` apunta al directorio `dist` y habilita el fallback de SPA. También se puede alojar el resultado de `npm run build` en cualquier alojamiento estático. No se ha configurado una cuenta de Cloudflare desde el repositorio.

El flujo de CI ejecuta `npm ci`, las pruebas y el build. El directorio `dist` queda fuera de Git. La rama original `master` conserva la 0.1.0; cualquier secreto de Spotify anteriormente publicado debe rotarse o revocarse independientemente de esta versión. No se ha reescrito el historial.

## Fuentes de los enlaces de prueba

Metadatos y enlaces públicos de MusicBrainz (datos de referencia, no se ha recuperado audio):

- [Sensiz Isınmaz](https://musicbrainz.org/release/a60b22dc-e5a2-471c-aed3-a7a8a76f50f1/open_edits)
- [Kaybettim Yirmilerimde](https://musicbrainz.org/release/12d0e4cb-0a7a-471f-9b48-a14b6881dcfc/open_edits)
- [Güz Defteri](https://musicbrainz.org/release/37f70fe8-b8a8-4411-ab42-9176c4c91678/open_edits)
- [Sing](https://musicbrainz.org/release/b3c6dd3e-9773-4119-9b51-01194f49e5ad/open_edits)

La disponibilidad en España y la apertura en tu aplicación móvil dependen de Qobuz, y no se han certificado con una cuenta autenticada. Proyecto independiente, no afiliado ni certificado por Qobuz.
