import { externalJSON, apiError } from '../../../lib/server';
export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get('q')?.trim();
  if (!name || name.length < 2 || name.length > 100)
    return apiError('Enter a city name of at least two characters.', 400);
  try {
    const data = await externalJSON(
      'https://geocoding-api.open-meteo.com/v1/search?' +
        new URLSearchParams({ name, count: '6', language: 'en', format: 'json' }),
      86400,
    );
    return Response.json({
      results: (data.results || []).map(
        (r: {
          name: string;
          admin1?: string;
          country: string;
          latitude: number;
          longitude: number;
        }) => ({
          name: r.name,
          region: r.admin1 || r.country,
          country: r.country,
          lat: r.latitude,
          lon: r.longitude,
        }),
      ),
    });
  } catch {
    return apiError('City search is unavailable. Try again when online.');
  }
}
