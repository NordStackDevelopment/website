import type { Card } from "./types";
import { safeUrl } from "./url";

function esc(v: string): string {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

// Strip anything that could inject extra vCard lines.
function clean(v: string | null | undefined): string {
  return (v ?? "").replace(/[\r\n]+/g, " ").trim();
}

export function buildVCard(card: Card, pageUrl: string): string {
  const name = clean(card.full_name);
  const parts = name.split(/\s+/);
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0] ?? "";

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(last)};${esc(first)};;;`,
    `FN:${esc(name)}`,
  ];
  if (clean(card.company)) lines.push(`ORG:${esc(clean(card.company))}`);
  if (clean(card.job_title)) lines.push(`TITLE:${esc(clean(card.job_title))}`);
  if (clean(card.phone)) lines.push(`TEL;TYPE=CELL:${esc(clean(card.phone))}`);
  if (clean(card.work_phone)) lines.push(`TEL;TYPE=WORK,VOICE:${esc(clean(card.work_phone))}`);
  if (clean(card.email)) lines.push(`EMAIL;TYPE=INTERNET,HOME:${esc(clean(card.email))}`);
  if (clean(card.work_email)) lines.push(`EMAIL;TYPE=INTERNET,WORK:${esc(clean(card.work_email))}`);
  const website = safeUrl(card.website);
  const linkedin = safeUrl(card.linkedin);
  if (website) lines.push(`URL:${website}`);
  if (linkedin) lines.push(`URL:${linkedin}`);
  if (clean(card.address)) lines.push(`ADR;TYPE=WORK:;;${esc(clean(card.address))};;;;`);
  if (clean(card.bio)) lines.push(`NOTE:${esc(clean(card.bio))}`);
  lines.push(`URL;TYPE=card:${pageUrl}`);
  lines.push("END:VCARD");
  return lines.join("\r\n") + "\r\n";
}
