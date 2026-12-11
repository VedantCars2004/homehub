import { externalJSON, apiError } from '../../../lib/server';
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const lat = Number(q.get('lat')),
    lon = Number(q.get('lon'));
  const units = q.get('units');
  if (
    !q.has('lat') ||
    !q.has('lon') ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180 ||
    !['fahrenheit', 'celsius'].includes(units || '')
  )
    return apiError('Invalid weather location or units.', 400);
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    temperature_unit: units!,
    wind_speed_unit: units === 'fahrenheit' ? 'mph' : 'kmh',
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily:
      'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
  });
  try {
    const data = await externalJSON('https://api.open-meteo.com/v1/forecast?' + params, 600);
    if (!data.current || !data.daily?.time || !data.hourly?.time) throw new Error();
    return Response.json(data);
  } catch {
    return apiError('Weather could not refresh. Check your connection and try again.');
  }
}
