// Money helpers. All amounts are integer cents.

const NAMES = new Intl.DisplayNames('de', { type: 'currency' });
export const currencyName = (c) => NAMES.of(c);

/** All current ISO currencies with a German name, sorted by name. */
export const CURRENCIES = Intl.supportedValuesOf('currency')
  .filter((c) => NAMES.of(c) !== c)
  .sort((a, b) => NAMES.of(a).localeCompare(NAMES.of(b), 'de'));

const cache = new Map();
/** Short local symbols ("S/", "€", "$"). A bare "$" is kept for USD only; other dollars/pesos show the code. */
function formatter(currency) {
  if (!cache.has(currency)) {
    const narrow = new Intl.NumberFormat('de-DE', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
    const sym = narrow.formatToParts(0).find((p) => p.type === 'currency')?.value;
    const ambiguous = sym === '$' && currency !== 'USD';
    cache.set(currency, ambiguous ? new Intl.NumberFormat('de-DE', { style: 'currency', currency, currencyDisplay: 'code' }) : narrow);
  }
  return cache.get(currency);
}

/** 1234 → "12,34 €". With sign: "+12,34 €" / "−12,34 €". */
export function formatMoney(cents, currency, { sign = false } = {}) {
  const text = formatter(currency).format(Math.abs(cents) / 100);
  if (!sign || cents === 0) return cents < 0 && !sign ? `−${text}` : text;
  return `${cents > 0 ? '+' : '−'}${text}`;
}

/** 1234 → "+12,34", −1234 → "−12,34" (no currency). */
export function formatSigned(cents) {
  const t = formatAmount(Math.abs(cents));
  return cents > 0 ? `+${t}` : cents < 0 ? `−${t}` : t;
}

const plain = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 1234 → "12,34" */
export function formatAmount(cents) {
  return plain.format(cents / 100);
}

export function currencySymbol(currency) {
  const part = formatter(currency).formatToParts(0).find((p) => p.type === 'currency');
  return part ? part.value : currency;
}

/** "12,5" / "12.50" / "1.234,56" → cents, or null if not a positive amount. */
export function parseAmount(input) {
  let s = String(input).replace(/[\s€$]/g, '');
  if (!s) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    const dec = lastComma > lastDot ? ',' : '.';
    s = s.split(dec === ',' ? '.' : ',').join('').replace(dec, '.');
  } else if (lastComma >= 0) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d*\.?\d{0,2}$/.test(s) || s === '.') return null;
  const cents = Math.round(parseFloat(s) * 100);
  return Number.isFinite(cents) ? cents : null;
}
