import { externalJSON, apiError } from '../../../lib/server';
// One provider request per symbol per day. The free tier offers end-of-day quotes.
const cache = new Map<string, { day: string; quote: Record<string, unknown> }>();
let budgetDay = '';
let requests = 0;
export async function GET(request: Request) {
  const symbols = (new URL(request.url).searchParams.get('symbols') || '').split(',');
  if (symbols.length === 1 && symbols[0] === '')
    return Response.json({
      configured: !!process.env.ALPHA_VANTAGE_API_KEY,
      quotes: [],
      message: 'Add a ticker to start your watchlist.',
    });
  if (
    !symbols.length ||
    symbols.length > 10 ||
    symbols.some((s) => !s || !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s))
  )
    return apiError('Enter up to ten valid ticker symbols.', 400);
  if (!process.env.ALPHA_VANTAGE_API_KEY)
    return Response.json({
      configured: false,
      quotes: [],
      message: 'Connect a free Alpha Vantage key on your deployment to see end-of-day prices.',
    });
  const today = new Date().toISOString().slice(0, 10);
  if (budgetDay !== today) {
    budgetDay = today;
    requests = 0;
  }
  const quotes: Record<string, unknown>[] = [];
  const errors: string[] = [];
  // Sequential calls also avoid a burst against the provider's free plan.
  for (const symbol of [...new Set(symbols)]) {
    const saved = cache.get(symbol);
    if (saved?.day === today) {
      quotes.push(saved.quote);
      continue;
    }
    if (requests >= 20) {
      if (saved) quotes.push(saved.quote);
      errors.push('Daily quote budget reached; saved prices are shown.');
      continue;
    }
    try {
      requests++;
      const data = await externalJSON(
        'https://www.alphavantage.co/query?' +
          new URLSearchParams({
            function: 'GLOBAL_QUOTE',
            symbol,
            apikey: process.env.ALPHA_VANTAGE_API_KEY,
          }),
        86400,
      );
      const q = data['Global Quote'];
      if (!q || !q['05. price']) {
        errors.push(`${symbol}: provider limit reached or symbol unavailable.`);
        continue;
      }
      const price = Number(q['05. price']),
        change = Number(q['09. change']),
        percent = Number(String(q['10. change percent']).replace('%', ''));
      if (![price, change, percent].every(Number.isFinite)) throw new Error();
      const quote = {
        symbol,
        price,
        change,
        percent,
        date: q['07. latest trading day'],
        fetchedAt: new Date().toISOString(),
      };
      cache.set(symbol, { day: today, quote });
      quotes.push(quote);
    } catch {
      if (saved) quotes.push(saved.quote);
      errors.push(`${symbol}: quote unavailable.`);
    }
  }
  return Response.json({
    configured: true,
    quotes,
    delay: 'End-of-day · not real-time',
    marketStatus: 'Not provided',
    message: [...new Set(errors)].join(' '),
  });
}
