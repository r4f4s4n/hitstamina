// The names are deliberately kept separate from the "Equipo" display prefix.
export const TEAM_NAMES = Object.freeze([
  'Sin-fonía',
  'Pata Negra',
  'Los Paco de Lujo',
  'Las Sostenido',
  'Los Bemoles',
  'ABBArrasadoras',
  'The Rolling Tonos',
  'Los Pink Floyds',
  'Los Don Omelette',
  'King Gizzard & The Quiz Wizard',
  'Los One Hit Wonders',
  'Las Tirititran',
  'Las Gasolineras',
  'Nosolomusica',
  'Del 40 al 1',
  'Creedence Beer Revival',
  'Los Bon Jovis',
  'Red Hot Chili Players',
  'Barroco',
  'Cuatro Estacionados',
  'Daft Drunks',
  'The Chemical Cuñados',
  'Afterhour',
  'Sin Sync',
  'Boiler Roommates',
  'Los Héroes del Sábado',
  'Los Cayetanos',
  'Postureo Sonoro',
  'Máquina Total',
  'Caribe Mix',
  'Aserejés',
  'Waka Waka',
  'Las Nancys Rubias',
  'Las Sarandongas',
  'Las Pantojas Mecánicas',
  'Las Yurenas del Espacio',
  'Las Sonia y Selena',
  'Las Ladillas Rusas',
  'Los Vengaboys',
  'Camela Sound System',
  'Politonos',
]);

export const cleanTeamName = (name) => String(name ?? '').trim().replace(/^equipo(?:\s+|$)/i, '').trim().slice(0, 40);
export const teamNameKey = (name) => cleanTeamName(name).normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('es');
// Backwards-compatible display of existing matches without altering their saved names.
const displayName = (name) => cleanTeamName(name).replace(/^jugador\s+(\d+)$/i, '$1');
export const teamShortLabel = (name) => displayName(name) || 'Equipo';
export const teamLabel = (name) => {
  const clean = displayName(name);
  return clean ? `Equipo ${clean}` : 'Equipo';
};
export const availableTeamNames = (used = []) => {
  const keys = new Set(used.map(teamNameKey));
  return TEAM_NAMES.filter((name) => !keys.has(teamNameKey(name)));
};
export function randomTeamName(used = [], random = Math.random) {
  const names = availableTeamNames(used);
  return names[Math.min(names.length - 1, Math.floor(random() * names.length))] || '';
}
export function resolveTeamNames(names, random = Math.random) {
  const cleaned = names.map(cleanTeamName);
  const keys = cleaned.filter(Boolean).map(teamNameKey);
  if (new Set(keys).size !== keys.length) throw Error('Cada equipo debe tener un nombre distinto.');
  // Reserve every explicit name before filling any blank ones.
  const used = cleaned.filter(Boolean);
  return cleaned.map((name) => {
    if (name) return name;
    const next = randomTeamName(used, random);
    used.push(next);
    return next;
  });
}
