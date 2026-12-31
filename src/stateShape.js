export const record = (x) => x && typeof x === 'object' && !Array.isArray(x);
export const text = (x) => (typeof x === 'string' ? x.trim() : '');
