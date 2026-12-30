// Night-stage palette: softer lighting gels, separated hues, and readable card ink.
// Keep IDs stable for existing games and backups.
// Store only palette IDs, never arbitrary CSS values from imported backups.
export const PLAYER_COLORS = Object.freeze([
  { id: 'gold', ink: '#755209', label: 'Dorado', color: '#f1d58b', light: '#f9e4b7', shade: '#e7c77a' },
  { id: 'sky', ink: '#244c9d', label: 'Azul real', color: '#79aafa', light: '#a7c7ff', shade: '#719dec' },
  { id: 'coral', ink: '#a02d3c', label: 'Rojo', color: '#ff7a83', light: '#ffb0ac', shade: '#f8707b' },
  { id: 'violet', ink: '#653c94', label: 'Morado', color: '#bf91f9', light: '#d7baff', shade: '#b789eb' },
  { id: 'mint', ink: '#175c37', label: 'Verde', color: '#57d6a0', light: '#97e7bb', shade: '#4ec795' },
  { id: 'copper', ink: '#8c420b', label: 'Naranja', color: '#ffa36b', light: '#ffc6a1', shade: '#ef9562' },
  { id: 'rose', ink: '#8d2968', label: 'Fucsia', color: '#f398d9', light: '#fbc1e9', shade: '#e68acc' },
  { id: 'turquoise', ink: '#116173', label: 'Cian', color: '#6adceb', light: '#a0e9f2', shade: '#61cbdc' },
  { id: 'silver', ink: '#55575f', label: 'Plata', color: '#d5dee4', light: '#edf3f5', shade: '#c5cfd7' },
  { id: 'lime', ink: '#466014', label: 'Lima', color: '#b6da70', light: '#d2eba1', shade: '#a9cd62' },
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
