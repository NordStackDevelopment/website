import type { APIRoute } from 'astro';
import { getPublishedCard } from '../../../lib/cards/getCard';
import { buildVCard } from '../../../lib/cards/vcard';
import { cardUrl } from '../../../lib/cards/config';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const card = await getPublishedCard(params.slug ?? '');
  if (!card) return new Response('Not found', { status: 404 });

  const filename =
    card.full_name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'contact';

  return new Response(buildVCard(card, cardUrl(card.slug)), {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}.vcf"`,
      'Cache-Control': 'no-store',
    },
  });
};
