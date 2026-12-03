export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function waveSize(wave) { return 5 + wave * 3; }
export function enemyStats(wave, kind = 'normal') {
  return { health: (kind === 'brute' ? 4 : 2) + Math.floor((wave - 1) / 4), speed: (kind === 'fast' ? 92 : kind === 'brute' ? 39 : 58) + Math.min(wave * 1.5, 25), radius: kind === 'brute' ? 19 : kind === 'fast' ? 11 : 14 };
}
export function normalized(x, y) { const length = Math.hypot(x, y); return length ? {x: x / length, y: y / length} : {x: 0, y: 0}; }
