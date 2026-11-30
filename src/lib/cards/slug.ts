// No look-alike characters (0/o, 1/l/i) so links are easy to read out or type.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateSlug(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export const SLUG_PATTERN = /^[a-z0-9-]{4,40}$/;
