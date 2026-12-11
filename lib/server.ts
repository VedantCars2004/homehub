import 'server-only';
export async function externalJSON(url: string, revalidate: number) {
  const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('The data provider is temporarily unavailable.');
  return res.json();
}
export function apiError(message: string, status = 502) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}
