// Splitting an amount between members. Pure functions, no DOM.

export const SPLIT_MODES = ['equal', 'exact', 'percent', 'shares'];

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Distribute `total` cents by weights (largest remainder). Leftover cents go to
 * members picked by a hash of `seed`, so the result is stable but not always the same person.
 * @param {number} total
 * @param {Array<[string, number]>} weights
 * @returns {Record<string, number> | null}
 */
export function allocate(total, weights, seed = '') {
  const positive = weights.filter(([, w]) => w > 0);
  const sum = positive.reduce((s, [, w]) => s + w, 0);
  if (sum <= 0) return null;
  const rows = positive.map(([id, w]) => {
    const exact = (total * w) / sum;
    const base = Math.floor(exact);
    return { id, base, rem: exact - base, tie: hash(seed + id) };
  });
  const left = total - rows.reduce((s, r) => s + r.base, 0);
  [...rows]
    .sort((a, b) => b.rem - a.rem || a.tie - b.tie)
    .slice(0, left)
    .forEach((r) => r.base++);
  return Object.fromEntries(rows.map((r) => [r.id, r.base]));
}

/**
 * State of a split: is it complete, and what is left to assign.
 * values: equal → {id: 1|0}, exact → {id: cents}, percent → {id: percent}, shares → {id: weight}
 */
export function checkSplit(amount, { mode, values }) {
  const entries = Object.entries(values).filter(([, v]) => v > 0);
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  if (!entries.length) return { ok: false, left: null };
  if (mode === 'exact') return { ok: sum === amount, left: amount - sum };
  if (mode === 'percent') {
    const left = Math.round((100 - sum) * 100) / 100;
    return { ok: left === 0, left };
  }
  return { ok: amount > 0, left: 0 };
}

/** Shares in cents per member for a valid split. */
export function splitShares(amount, split, seed = '') {
  const entries = Object.entries(split.values).filter(([, v]) => v > 0);
  if (split.mode === 'exact') return Object.fromEntries(entries);
  return allocate(amount, entries, seed) ?? {};
}

/** Convert shares to another total (e.g. base currency), keeping proportions. */
export function rescale(shares, total, seed = '') {
  return allocate(total, Object.entries(shares), seed) ?? {};
}
