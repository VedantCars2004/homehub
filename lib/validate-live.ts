// Browser caches are untrusted input just like network responses.
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const strings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const numbers = (v: unknown) => Array.isArray(v) && v.every(finite);
export function validLiveData(url: string, data: unknown): boolean {
  if (!object(data)) return false;
  if (url.startsWith('/api/weather')) {
    const c = data.current,
      d = data.daily,
      h = data.hourly;
    if (!object(c) || !object(d) || !object(h)) return false;
    if (
      ![
        'temperature_2m',
        'apparent_temperature',
        'relative_humidity_2m',
        'weather_code',
        'wind_speed_10m',
        'is_day',
      ].every((k) => finite(c[k]))
    )
      return false;
    if (typeof data.timezone !== 'string' || !finite(data.utc_offset_seconds)) return false;
    for (const [record, keys] of [
      [d, ['time', 'sunrise', 'sunset']],
      [h, ['time']],
    ] as const)
      if (!keys.every((k) => strings(record[k]) && (record[k] as string[]).length > 0))
        return false;
    for (const [record, keys] of [
      [
        d,
        [
          'temperature_2m_max',
          'temperature_2m_min',
          'weather_code',
          'precipitation_probability_max',
        ],
      ],
      [h, ['temperature_2m', 'precipitation_probability', 'weather_code']],
    ] as const)
      if (
        !keys.every(
          (k) =>
            numbers(record[k]) &&
            (record[k] as number[]).length === (record.time as string[]).length,
        )
      )
        return false;
    return (
      (d.sunrise as string[]).length === (d.time as string[]).length &&
      (d.sunset as string[]).length === (d.time as string[]).length
    );
  }
  if (url.startsWith('/api/news'))
    return (
      Array.isArray(data.items) &&
      data.items.every(
        (item) =>
          object(item) &&
          ['title', 'url', 'published', 'publisher', 'image'].every(
            (k) => typeof item[k] === 'string',
          ) &&
          /^https:\/\//.test(item.url as string),
      )
    );
  if (url.startsWith('/api/stocks'))
    return (
      typeof data.configured === 'boolean' &&
      Array.isArray(data.quotes) &&
      data.quotes.every(
        (q) =>
          object(q) &&
          typeof q.symbol === 'string' &&
          ['price', 'change', 'percent'].every((k) => finite(q[k])) &&
          typeof q.date === 'string',
      )
    );
  return true;
}
