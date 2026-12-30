// Fixed, high-contrast palette matched to the dark H!tstr identity.
// Store only palette IDs, never arbitrary CSS values from imported backups.
export const PLAYER_COLORS = Object.freeze([
  { id: 'gold', label: 'Dorado', color: '#ffda38', light: '#fff68a', shade: '#ffc400' },
  { id: 'sky', label: 'Azul cielo', color: '#8bc7ff', light: '#c3e6ff', shade: '#6db5ef' },
  { id: 'coral', label: 'Coral', color: '#ff9a94', light: '#ffd0c7', shade: '#ff8480' },
  { id: 'violet', label: 'Violeta', color: '#d7aaff', light: '#ead2ff', shade: '#bb91f5' },
  { id: 'mint', label: 'Menta', color: '#72dfbd', light: '#b9f4dc', shade: '#54c9a8' },
  { id: 'copper', label: 'Cobre', color: '#ffb268', light: '#ffddaa', shade: '#f79452' },
  { id: 'rose', label: 'Rosa', color: '#f5a9d2', light: '#ffdbed', shade: '#eb82bc' },
  { id: 'turquoise', label: 'Turquesa', color: '#72d9e7', light: '#b9f1fb', shade: '#5eb9d1' },
  { id: 'silver', label: 'Plata', color: '#d7d4ca', light: '#f5f0e2', shade: '#b6b2a8' },
  { id: 'lime', label: 'Lima', color: '#c1e886', light: '#e4f6b6', shade: '#a9d66b' },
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
