import { appIconResponse } from '@/lib/pwa/appIcon';

const SIZES = new Set([192, 512]);

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const n = Number(size);
  if (!SIZES.has(n)) return new Response('Not Found', { status: 404 });
  return appIconResponse(n);
}
