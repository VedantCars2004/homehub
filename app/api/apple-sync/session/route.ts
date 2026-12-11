import { productionAppleSync } from '../../../../lib/apple-sync-server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = (request: Request) => productionAppleSync().pair(request);
export const DELETE = (request: Request) => productionAppleSync().unpair(request);
