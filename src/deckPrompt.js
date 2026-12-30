// Portable prompt: no model-specific APIs, credentials or provider lock-in.
export const DECK_PROMPT = `Quiero crear un mazo de canciones para HitsterBrainz, un juego de ordenar canciones cronológicamente.

Primero conversa conmigo: pregúntame qué temática, géneros, épocas, país/idioma, público y número de canciones quiero, solo si aún no te lo he indicado. Sugiere mejoras y permite que afine la selección antes de generar el archivo definitivo.

Para elaborar el mazo:
- Elige canciones reales y reconocibles para el público y tema acordados, con variedad de artistas y años. Evita duplicados, versiones en directo, karaoke, mezclas y remasterizaciones cuando no sean la versión pedida.
- Consulta MusicBrainz (https://musicbrainz.org) cuando tengas acceso a la web o a su API. Usa el identificador de la grabación (MBID) y el año de la primera publicación de ESA grabación, no el año de una reedición/remasterización. Contrasta los datos dudosos con fuentes fiables. Respeta las restricciones de la API. Si no puedes consultar una fuente, no afirmes haberlo hecho.
- Si conoces un enlace directo comprobado de la canción correcta en YouTube Music, inclúyelo como https://music.youtube.com/watch?v=ID_REAL. No inventes IDs, enlaces ni MBIDs. Si no puedes comprobar un enlace directo o MBID, usa null. La app buscará la canción por título y artista si no hay enlace directo. No descargues ni adjuntes audio.
- Si no puedes determinar un año fiable, excluye esa canción. Si no puedes alcanzar el tamaño solicitado con canciones fiables, explícame cuántas has conseguido antes de exportar.

Cuando confirmemos la selección, entrega un único archivo descargable .json, codificado en UTF-8. Debe contener exclusivamente JSON válido, con esta estructura exacta (los textos que empiezan por "..." son ilustrativos, no son canciones reales):

{
  "name": "...nombre del mazo...",
  "tracks": [
    {
      "title": "...título real...",
      "artist": "...artista real...",
      "year": 1990,
      "mbid": null,
      "youtubeUrl": null
    }
  ]
}

name: nombre del mazo, máximo 70 caracteres.
tracks: una entrada por canción, de 1 a 5000 (archivo máximo 2 MB).
title y artist: cadenas no vacías; conserva las grafías originales.
year: número entero de cuatro cifras de la publicación original.
mbid: UUID real de la grabación de MusicBrainz o null.
youtubeUrl: enlace directo de la grabación correcta o null.
No incluyas campos adicionales, metadatos de conversación, comentarios, letras, audio, texto explicativo ni identificadores id propios. No uses bloques de Markdown dentro del archivo. Si no puedes adjuntar archivos, proporciona únicamente el JSON completo en un bloque de código para que pueda copiarlo e importarlo manualmente.

El objetivo es que pueda cargar ese archivo directamente en HitsterBrainz sin editarlo.`;
