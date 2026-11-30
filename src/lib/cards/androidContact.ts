import type { Card } from './types';

const clean = (v: string | null | undefined) => (v ?? '').replace(/[\r\n]+/g, ' ').trim();

/**
 * An Android "intent:" link that opens the Contacts app's new-contact screen, already filled in.
 * Android Chrome never opens a downloaded .vcf by itself, but it does follow intent links that a
 * visitor taps. If the phone can't handle it, Chrome opens `fallbackUrl` (the .vcf download).
 * Field names and numbers are Android's ContactsContract.Intents.Insert extras
 * (phone types: 2 mobile, 3 work; email types: 1 home, 2 work; postal type: 1 home).
 */
export function androidContactIntent(card: Card, fallbackUrl: string): string {
  const parts: string[] = [];
  const add = (key: string, value: string | null | undefined, kind: 'S' | 'i' = 'S') => {
    const v = clean(value);
    if (v) parts.push(`${kind}.${key}=${encodeURIComponent(v)}`);
  };

  add('name', card.full_name);
  add('company', card.company);
  add('job_title', card.job_title);

  // Main phone: mobile if there is one, otherwise the work phone.
  const phone = clean(card.phone) || clean(card.work_phone);
  const secondPhone = clean(card.phone) && clean(card.work_phone) ? clean(card.work_phone) : '';
  add('phone', phone);
  if (phone) add('phone_type', clean(card.phone) ? '2' : '3', 'i');
  add('secondary_phone', secondPhone);
  if (secondPhone) add('secondary_phone_type', '3', 'i');

  // Main email: work if there is one, otherwise the personal one.
  const email = clean(card.work_email) || clean(card.email);
  const secondEmail = clean(card.work_email) && clean(card.email) ? clean(card.email) : '';
  add('email', email);
  if (email) add('email_type', clean(card.work_email) ? '2' : '1', 'i');
  add('secondary_email', secondEmail);
  if (secondEmail) add('secondary_email_type', '1', 'i');

  add('postal', card.address);
  if (clean(card.address)) add('postal_type', '1', 'i');
  add('notes', [clean(card.bio), clean(card.website), clean(card.linkedin)].filter(Boolean).join('\n'));

  parts.push(`S.browser_fallback_url=${encodeURIComponent(fallbackUrl)}`);
  return `intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.dir/contact;${parts.join(';')};end`;
}
