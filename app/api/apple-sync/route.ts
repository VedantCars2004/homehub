import { productionAppleSync } from '../../../lib/apple-sync-server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = (request: Request) => productionAppleSync().status(request);
export const POST = (request: Request) => productionAppleSync().upload(request);
export const DELETE = (request: Request) => productionAppleSync().clear(request);
