// mulberry32, trạng thái nằm trong GameState để lõi luật là hàm thuần.
export interface HasRng { rng: number }
export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(s: HasRng, lo: number, hi: number): number {
  return lo + Math.floor(rand(s) * (hi - lo + 1));
}
export function pick<T>(s: HasRng, arr: T[]): T {
  return arr[Math.floor(rand(s) * arr.length)];
}
export function weighted<T extends string>(s: HasRng, w: Record<T, number>): T {
  const keys = Object.keys(w) as T[];
  const total = keys.reduce((a, k) => a + w[k], 0);
  let r = rand(s) * total;
  for (const k of keys) { r -= w[k]; if (r < 0) return k; }
  return keys[keys.length - 1];
}
export function shuffle<T>(s: HasRng, arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
