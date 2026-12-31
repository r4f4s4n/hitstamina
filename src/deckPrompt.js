const RULES = `Sin spoilers desde la primera respuesta. Solo si te lo pido expresamente, revela lo que te haya solicitado. En propuestas, ejemplos, incidencias y correcciones, evita títulos, artistas, álbumes, enlaces, años asociados a canciones y pistas que permitan identificarlas. Habla de cantidades, décadas, géneros, idiomas y dificultad. Comprueba que los subtotales suman el tamaño acordado.

Para elaborar el mazo:
- Elige canciones reales y reconocibles para el público y tema acordados, con variedad de artistas y años. Evita duplicados, versiones en directo, karaoke, mezclas y remasterizaciones cuando no sean la versión pedida.
- Consulta MusicBrainz (https://musicbrainz.org) cuando tengas acceso a la web o a su API. Usa el identificador de la grabación (MBID) y el año de la primera publicación de ESA grabación, no el año de una reedición/remasterización. Contrasta los datos dudosos con fuentes fiables. Respeta las restricciones de la API. Si no puedes consultar una fuente, no afirmes haberlo hecho.
- Cada canción debe tener un enlace directo comprobado de YouTube Music a esa grabación. Prioriza el audio oficial de estudio. No inventes IDs, enlaces ni MBIDs. Solo mbid puede ser null. No descargues ni adjuntes audio.
- Si no puedes verificar el enlace de una canción, sustitúyela por otra equivalente con enlace comprobado. Antes de exportar, revisa todas las filas. Rechaza enlaces vacíos, de búsqueda, de listas y marcadores de ejemplo. Si no puedes verificar ninguno, avísame sin generar el archivo.
- Si no puedes determinar un año fiable, excluye esa canción. Si no puedes alcanzar el tamaño solicitado con canciones fiables, explícame cuántas has conseguido y espera mi confirmación antes de exportar un mazo más corto.

Cuando confirmemos la selección, entrega un único archivo descargable .json, codificado en UTF-8. Debe contener exclusivamente JSON válido, con esta estructura exacta (los textos que empiezan por "..." son ilustrativos, no son canciones reales):

{
  "name": "...nombre del mazo...",
  "tracks": [
    {
      "title": "...título real...",
      "artist": "...artista real...",
      "year": 1990,
      "mbid": null,
      "youtubeUrl": "https://music.youtube.com/watch?v=...ID_REAL..."
    }
  ]
}

name: nombre del mazo, máximo 70 caracteres.
tracks: una entrada por canción, de 1 a 5000 (archivo máximo 2 MB).
title y artist: cadenas no vacías; conserva las grafías originales.
year: número entero de cuatro cifras de la publicación original.
mbid: UUID real de la grabación de MusicBrainz o null.
youtubeUrl: obligatorio, https://music.youtube.com/watch?v= seguido del identificador real de 11 caracteres.
No incluyas campos adicionales, metadatos de conversación, comentarios, letras, audio, texto explicativo ni identificadores id propios. No uses bloques de Markdown dentro del archivo. Si no puedes adjuntar archivos, avísame del riesgo de spoilers y pide permiso antes de mostrar el JSON. Solo si acepto, proporciona el JSON completo en un bloque de código para que pueda copiarlo e importarlo manualmente.

El objetivo es que pueda cargar ese archivo directamente en Hitstamina sin editarlo.`;

// Portable prompt: no model-specific APIs, credentials or provider lock-in.
export const DECK_PROMPT = `Quiero crear un mazo de canciones para Hitstamina, un juego de ordenar canciones cronológicamente.

Primero conversa conmigo: pregúntame qué temática, géneros, épocas, país/idioma, público y número de canciones quiero, solo si aún no te lo he indicado. Sugiere mejoras y permite que afine la selección antes de generar el archivo definitivo.

${RULES}`;

export function correctionPrompt(total, missingLinks) {
  return `Corrige el último mazo de Hitstamina de esta conversación. De ${total} entradas, ${missingLinks} carecen de enlace directo válido. Si no dispones del archivo original, pídeme que lo adjunte.
Mantén el nombre, el número de canciones, la temática y el reparto acordados. Conserva las canciones con enlaces correctos. Completa o corrige los enlaces restantes y sustituye solo las canciones que no puedas resolver por otras equivalentes. Devuélveme el archivo completo corregido, sin enumerar los cambios.

${RULES}`;
}
