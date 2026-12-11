import { XMLParser } from 'fast-xml-parser';
import { apiError } from '../../../lib/server';
const feeds: Record<string, string> = {
  general: 'https://feeds.bbci.co.uk/news/rss.xml',
  technology: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
  business: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  finance: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  science: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  sports: 'https://feeds.bbci.co.uk/sport/rss.xml',
};
function decode(value: string) {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '\"', apos: "'" };
  return value.replace(/&([a-z]+|#\d+|#x[\da-f]+);/gi, (original, entity: string) => {
    if (named[entity]) return named[entity];
    const code = entity.startsWith('#x')
      ? parseInt(entity.slice(2), 16)
      : entity.startsWith('#')
        ? Number(entity.slice(1))
        : NaN;
    return Number.isInteger(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : original;
  });
}
function text(value: unknown): string {
  return decode(typeof value === 'string' ? value : '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, 500);
}
function https(value: unknown) {
  try {
    const u = new URL(decode(String(value)));
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}
export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get('category') || 'general';
  if (!feeds[category]) return apiError('Unknown news category.', 400);
  try {
    const res = await fetch(feeds[category], {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error();
    const xml = await res.text();
    if (xml.length > 2_000_000) throw new Error();
    const parsed = new XMLParser({
      ignoreAttributes: false,
      processEntities: false,
      htmlEntities: false,
    }).parse(xml);
    const raw = parsed.rss?.channel?.item;
    const items = (Array.isArray(raw) ? raw : raw ? [raw] : [])
      .slice(0, 20)
      .map((item: Record<string, unknown>) => {
        const media = item['media:thumbnail'] as
          Record<string, unknown> | Record<string, unknown>[] | undefined;
        const thumb = Array.isArray(media) ? media[0] : media;
        return {
          title: text(item.title),
          url: https(item.link),
          published: text(item.pubDate),
          publisher: category === 'sports' ? 'BBC Sport' : 'BBC News',
          image: thumb ? https(thumb['@_url']) : '',
        };
      })
      .filter((item: { title: string; url: string }) => item.title && item.url);
    if (!items.length) throw new Error();
    return Response.json({ items, source: 'BBC RSS', fetchedAt: new Date().toISOString() });
  } catch {
    return apiError('Headlines could not refresh. Cached stories remain available when saved.');
  }
}
