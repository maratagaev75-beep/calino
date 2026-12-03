export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function enemyStats(wave, kind = 'normal') {
  return { health: (kind === 'brute' ? 5 : 2) + Math.floor((wave - 1) / 4), speed: (kind === 'fast' ? 92 : kind === 'brute' ? 39 : 58) + Math.min(wave * 1.5, 25), radius: kind === 'brute' ? 19 : kind === 'fast' ? 11 : 14 };
}
export function normalized(x, y) { const length = Math.hypot(x, y); return length ? {x: x / length, y: y / length} : {x: 0, y: 0}; }
export function tokensForLevel(level) { return 5 + (level - 1) * 2; }
export function progressPercent(tokens, level) { return Math.min(100, Math.floor(tokens / tokensForLevel(level) * 100)); }
// Distance from the enemy's centre to a sword's blade segment.
export function swordHits(enemy, player, angle, inner = 42, outer = 86) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const x = enemy.x - player.x, y = enemy.y - player.y;
  const along = clamp(x * ux + y * uy, inner, outer);
  return Math.hypot(x - ux * along, y - uy * along) <= enemy.radius + 5;
}
