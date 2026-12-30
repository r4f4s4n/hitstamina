// Fixed palette: vivid card swatches plus accessible ink for light paper.
// Keep IDs stable for existing games and backups; new colours use more saturated, separated hues.
// Store only palette IDs, never arbitrary CSS values from imported backups.
export const PLAYER_COLORS = Object.freeze([
  { id: 'gold', ink: '#755209', label: 'Dorado', color: '#ffda38', light: '#fff68a', shade: '#ffc400' },
  { id: 'sky', ink: '#244c9d', label: 'Azul real', color: '#6496ff', light: '#9ab8ff', shade: '#5886ef' },
  { id: 'coral', ink: '#a02d3c', label: 'Rojo', color: '#ff6d73', light: '#ffa5a1', shade: '#ef636b' },
  { id: 'violet', ink: '#653c94', label: 'Morado', color: '#b782f5', light: '#d3afff', shade: '#a47ae8' },
  { id: 'mint', ink: '#175c37', label: 'Verde', color: '#27cc78', light: '#85e9a6', shade: '#25b96b' },
  { id: 'copper', ink: '#8c420b', label: 'Naranja', color: '#ff9a42', light: '#ffc281', shade: '#f18c31' },
  { id: 'rose', ink: '#8d2968', label: 'Fucsia', color: '#ff78ca', light: '#fdaee3', shade: '#e96ab8' },
  { id: 'turquoise', ink: '#116173', label: 'Cian', color: '#39d6ee', light: '#8deaff', shade: '#21bfdc' },
  { id: 'silver', ink: '#55575f', label: 'Plata', color: '#d7d4ca', light: '#f5f0e2', shade: '#b6b2a8' },
  { id: 'lime', ink: '#466014', label: 'Lima', color: '#a8e83a', light: '#d4fa83', shade: '#99d22c' },
].map(Object.freeze));

export function playerColor(id, fallbackIndex = 0) {
  return PLAYER_COLORS.find((c) => c.id === id) || PLAYER_COLORS[fallbackIndex % PLAYER_COLORS.length];
}

export function playerTheme(id, fallbackIndex = 0) {
  const { color, light, shade, ink } = playerColor(id, fallbackIndex);
  return { '--player-color': color, '--player-light': light, '--player-shade': shade, '--player-ink': ink };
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
