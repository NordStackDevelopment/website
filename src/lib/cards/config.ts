// Public base URL used in QR codes and vCards.
export const SITE_URL = (import.meta.env.PUBLIC_SITE_URL || 'https://nordstack.ch').replace(/\/$/, '');
export const CARDS_BASE = `${SITE_URL}/cards`;
export const cardUrl = (slug: string) => `${CARDS_BASE}/${slug}`;
