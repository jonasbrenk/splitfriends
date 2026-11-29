// Daily exchange rates (150+ currencies, incl. PEN) from a free open dataset, with a mirror as fallback.
// Cached at the edge per day; the app only ever talks to this Worker.

const SOURCES = [
  (d) => `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/eur.min.json`,
  (d) => `https://${d}.currency-api.pages.dev/v1/currencies/eur.min.json`,
];

async function fetchRates(date) {
  for (const url of SOURCES) {
    try {
      const r = await fetch(url(date), { cf: { cacheTtl: 3600 } });
      if (!r.ok) continue;
      const data = await r.json();
      if (!data?.eur?.pen) continue;
      // Keep the 3-letter ISO codes only, upper case: units per 1 EUR.
      const eur = {};
      for (const [k, v] of Object.entries(data.eur)) if (/^[a-z]{3}$/.test(k) && v > 0) eur[k.toUpperCase()] = v;
      return { date: data.date, eur };
    } catch {
      /* next source */
    }
  }
  return null;
}

/** GET /api/rates?date=YYYY-MM-DD (missing or future: latest). */
export async function rates(request, ctx) {
  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 10);
  let date = url.searchParams.get('date') ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today || date < '2024-03-02') date = 'latest';

  const cache = caches.default;
  const key = new Request(`${url.origin}/api/rates/${date}${date === 'latest' ? `-${today}` : ''}`);
  const hit = await cache.match(key);
  if (hit) return hit;

  const data = (await fetchRates(date)) ?? (date !== 'latest' ? await fetchRates('latest') : null);
  if (!data) return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503, headers: { 'content-type': 'application/json' } });
  const res = new Response(JSON.stringify(data), {
    headers: {
      'content-type': 'application/json',
      'cache-control': date === 'latest' ? 'public, max-age=21600' : 'public, max-age=2592000, immutable',
    },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
