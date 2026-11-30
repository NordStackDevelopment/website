import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { getPublishedCard } from '../../../lib/cards/getCard';
import { cardUrl } from '../../../lib/cards/config';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const card = await getPublishedCard(params.slug ?? '');
  if (!card) return new Response('Not found', { status: 404 });

  const svg = await QRCode.toString(cardUrl(card.slug), {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    // Brand ink on bone, so printed QR codes match the NordStack palette.
    color: { dark: '#1E1B18', light: '#E6DFD0' },
  });
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' },
  });
};
