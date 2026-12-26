import { loadPlace } from '@/lib/data-server';
import { idFromSlug } from '@/lib/ids';

// Send only the labels, not a full detail bucket per search suggestion.
export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get('ids')?.split(',') ?? [];
  if (!ids.length || ids.length > 5 || ids.some((id) => idFromSlug(id) !== id))
    return Response.json({}, { status: 400 });
  const entries = await Promise.all(ids.map(async (id) => [id, (await loadPlace(id))?.location ?? '']));
  return Response.json(Object.fromEntries(entries), { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
