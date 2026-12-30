// Abstract, original poster textures for revealed dates only. The theme
// never uses an unrevealed song's year, genre, artist or artwork.
export function festivalEra(year) {
  if (!Number.isInteger(year)) return 'neutral';
  if (year < 1950) return 'deco';
  if (year < 1960) return 'rock';
  if (year < 1970) return 'psychedelia';
  if (year < 1980) return 'disco';
  if (year < 1990) return 'new-wave';
  if (year < 2000) return 'grunge';
  if (year < 2010) return 'digital';
  if (year < 2020) return 'indie';
  return 'future';
}
