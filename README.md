# Hitsterfy 2.0 — modo enlace Qobuz

Juego de adivinanzas musicales para jugar en casa. Hitsterfy no reproduce, descarga ni aloja música: abre la pista elegida en el reproductor oficial de Qobuz. Hace falta acceso de reproducción válido en Qobuz para escuchar canciones completas. No requiere cuenta propia en Hitsterfy ni credenciales de Qobuz.

## Uso

1. En **Mis mazos**, crea un mazo importando CSV/JSON o añadiendo canciones manualmente. El mazo de prueba incluye cuatro enlaces de referencia; sirve para comprobar el funcionamiento, no es una colección de grandes éxitos.
2. Inicia la partida. Se barajan todas las pistas sin repetir una durante la misma partida (incluidas las saltadas).
3. Pulsa **Abrir en Qobuz**, copia el enlace, compártelo o escanea el código QR desde otro móvil. La aplicación oficial puede mostrar los metadatos: lo ideal es que maneje la reproducción una persona distinta de quien adivina.
4. **Revelar** muestra título, artista y año disponible. Marca acertada o fallada y avanza. Saltar también consume la pista. La partida y los mazos se conservan en el almacenamiento local de ese navegador.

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
npm test
npm run dev
npm run build
npm run preview
```

Node.js 22+ (CI usa 24). React 19 + Vite, `qrcode` generado en el navegador; sin Supabase, Spotify, backend ni peticiones de audio. No almacenar claves en variables `VITE_*`.

## Despliegue

Cloudflare Workers Static Assets: vincula GitHub y la rama `v2`, configura `npm run build` y `npx wrangler deploy` con el plan Free. El archivo `wrangler.jsonc` apunta al directorio `dist` y habilita el fallback de SPA. También se puede alojar el resultado de `npm run build` en cualquier alojamiento estático. No se ha configurado una cuenta de Cloudflare desde el repositorio.

El flujo de CI ejecuta `npm ci`, las pruebas y el build. El directorio `dist` queda fuera de Git. La rama original `master` conserva la 0.1.0; cualquier secreto de Spotify anteriormente publicado debe rotarse o revocarse independientemente de esta versión. No se ha reescrito el historial.

## Fuentes de los enlaces de prueba

Metadatos y enlaces públicos de MusicBrainz (datos de referencia, no se ha recuperado audio):

- [Sensiz Isınmaz](https://musicbrainz.org/release/a60b22dc-e5a2-471c-aed3-a7a8a76f50f1/open_edits)
- [Kaybettim Yirmilerimde](https://musicbrainz.org/release/12d0e4cb-0a7a-471f-9b48-a14b6881dcfc/open_edits)
- [Güz Defteri](https://musicbrainz.org/release/37f70fe8-b8a8-4411-ab42-9176c4c91678/open_edits)
- [Sing](https://musicbrainz.org/release/b3c6dd3e-9773-4119-9b51-01194f49e5ad/open_edits)

La disponibilidad en España y la apertura en tu aplicación móvil dependen de Qobuz, y no se han certificado con una cuenta autenticada. Proyecto independiente, no afiliado ni certificado por Qobuz.
