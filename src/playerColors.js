// Fixed, high-contrast palette matched to the dark H!tstr identity.
// Keep IDs stable for existing games and backups; new colours use more saturated, separated hues.
// Store only palette IDs, never arbitrary CSS values from imported backups.
export const PLAYER_COLORS = Object.freeze([
  { id: 'gold', label: 'Dorado', color: '#ffda38', light: '#fff68a', shade: '#ffc400' },
  { id: 'sky', label: 'Azul real', color: '#6496ff', light: '#9ab8ff', shade: '#5886ef' },
  { id: 'coral', label: 'Rojo', color: '#ff6d73', light: '#ffa5a1', shade: '#ef636b' },
  { id: 'violet', label: 'Morado', color: '#b782f5', light: '#d3afff', shade: '#a47ae8' },
  { id: 'mint', label: 'Verde', color: '#27cc78', light: '#85e9a6', shade: '#25b96b' },
  { id: 'copper', label: 'Naranja', color: '#ff9a42', light: '#ffc281', shade: '#f18c31' },
  { id: 'rose', label: 'Fucsia', color: '#ff78ca', light: '#fdaee3', shade: '#e96ab8' },
  { id: 'turquoise', label: 'Cian', color: '#39d6ee', light: '#8deaff', shade: '#21bfdc' },
  { id: 'silver', label: 'Plata', color: '#d7d4ca', light: '#f5f0e2', shade: '#b6b2a8' },
  { id: 'lime', label: 'Lima', color: '#a8e83a', light: '#d4fa83', shade: '#99d22c' },
].map(Object.freeze));

export function playerColor(id, fallbackIndex = 0) {
  return PLAYER_COLORS.find((c) => c.id === id) || PLAYER_COLORS[fallbackIndex % PLAYER_COLORS.length];
}

export function playerTheme(id, fallbackIndex = 0) {
  const { color, light, shade } = playerColor(id, fallbackIndex);
  return { '--player-color': color, '--player-light': light, '--player-shade': shade };
}

// Reserve valid explicit selections first, then recover missing, old or
// duplicate colours with distinct available choices in stable palette order.
export function assignPlayerColors(players) {
  const reserved = new Set();
  const ids = players.map((p) => {
    if (!PLAYER_COLORS.some((c) => c.id === p.color) || reserved.has(p.color)) return null;
    reserved.add(p.color);
    return p.color;
  });
  return players.map((p, i) => {
    const color = ids[i] || PLAYER_COLORS.find((c) => !reserved.has(c.id))?.id || playerColor(null, i).id;
    reserved.add(color);
    return { ...p, color };
  });
}
