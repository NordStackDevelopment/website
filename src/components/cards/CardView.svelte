<script lang="ts">
  import type { Card } from '../../lib/cards/types';
  import { safeUrl } from '../../lib/cards/url';
  import { onMount } from 'svelte';

  type CardData = Omit<Card, 'id' | 'created_at' | 'updated_at' | 'published'>;
  let { card, preview = false }: { card: CardData; preview?: boolean } = $props();

  const initials = (name: string) =>
    name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  const telOf = (p: string | null | undefined) => (p ? p.replace(/[^\d+]/g, '') : '');
  const short = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const website = $derived(safeUrl(card.website));
  const linkedin = $derived(safeUrl(card.linkedin));
  const extra = $derived(
    (card.links ?? [])
      .map((l) => ({ label: l.label?.trim(), url: safeUrl(l.url) }))
      .filter((l): l is { label: string; url: string } => !!l.label && !!l.url)
  );
  const mainEmail = $derived(card.work_email || card.email);
  const mainTel = $derived(telOf(card.work_phone || card.phone));
  const address = $derived(card.address?.trim());
  const mapsUrl = $derived(
    address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null
  );
  // iPhones open the .vcf straight into "Add contact". Android can't, so on Android Chrome the button
  // opens the phone's share menu with the contact file; picking Contacts opens the import screen.
  // If sharing isn't possible, the button is a normal link that downloads the .vcf.
  const vcardHref = $derived(`/cards/${card.slug}/vcard`);
  let vcf = $state<File | null>(null);
  // Add ?debug=1 to the card address to see why sharing does or doesn't work on a phone.
  let debug = $state(false);
  let log = $state<string[]>([]);
  const note = (s: string) => {
    if (debug) log = [...log, s];
  };

  onMount(async () => {
    debug = new URLSearchParams(window.location.search).has('debug');
    note(`android: ${/Android/i.test(navigator.userAgent)}`);
    note(`canShare: ${typeof navigator.canShare}, share: ${typeof navigator.share}`);
    if (preview || !/Android/i.test(navigator.userAgent) || !navigator.canShare) return;
    try {
      const res = await fetch(`/cards/${card.slug}/vcard`);
      note(`fetch: ${res.status}`);
      if (!res.ok) return;
      const blob = await res.blob();
      const name =
        card.full_name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') ||
        'contact';
      // Try the usual contact file types; use the first one this browser agrees to share.
      for (const type of ['text/vcard', 'text/x-vcard', 'text/plain']) {
        const file = new File([blob], `${name}.vcf`, { type });
        const ok = navigator.canShare({ files: [file] });
        note(`canShare ${type}: ${ok}`);
        if (ok) {
          vcf = file;
          break;
        }
      }
      if (!vcf) note('no file type can be shared: using the plain download');
    } catch (err) {
      note(`prefetch error: ${(err as Error).name}: ${(err as Error).message}`);
    }
  });

  async function saveContact(e: MouseEvent) {
    if (preview) {
      e.preventDefault();
      return;
    }
    if (!vcf) {
      note('click: no shareable file, downloading');
      return; // normal link: downloads (or, on iPhone, opens) the .vcf
    }
    e.preventDefault();
    try {
      await navigator.share({ files: [vcf], title: card.full_name });
      note('share: done');
    } catch (err) {
      const name = (err as Error).name;
      note(`share error: ${name}: ${(err as Error).message}`);
      if (name !== 'AbortError' && !debug) window.location.href = vcardHref;
    }
  }
  const bannerStyle = $derived(
    card.banner_url ? `background-image: url("${card.banner_url.replace(/"/g, '%22')}")` : undefined
  );
</script>

<div class="card-wrap" style:--accent={card.accent} style:--banner={card.banner || card.accent}>
  <article class="card">
    <div class="card-banner" style={bannerStyle}></div>
    <div class="card-body">
      {#if card.photo_url}
        <img class="avatar" src={card.photo_url} alt={card.full_name} />
      {:else}
        <div class="avatar avatar-fallback" aria-hidden="true">{initials(card.full_name || '?')}</div>
      {/if}
      <h1 class="name">{card.full_name || 'Your name'}</h1>
      {#if card.job_title || card.company}
        <p class="role">{[card.job_title, card.company].filter(Boolean).join(' · ')}</p>
      {/if}
      {#if card.bio}<p class="bio">{card.bio}</p>{/if}

      <div class="actions">
        <a class="btn btn-solid" href={preview ? '#' : vcardHref} onclick={saveContact}>Save contact</a>
        {#if mainEmail}<a class="btn btn-outline" href={`mailto:${mainEmail}`}>Email</a>{/if}
        {#if mainTel}<a class="btn btn-outline" href={`tel:${mainTel}`}>Call</a>{/if}
      </div>

      {#if debug}<pre class="foot" style="white-space: pre-wrap; text-transform: none; margin-top: 16px">{log.join('\n')}</pre>{/if}

      <ul class="links">
        {#if card.work_email}
          <li><a href={`mailto:${card.work_email}`}><span>Work email</span><small>{card.work_email}</small></a></li>
        {/if}
        {#if card.email}
          <li><a href={`mailto:${card.email}`}><span>Email</span><small>{card.email}</small></a></li>
        {/if}
        {#if card.work_phone}
          <li><a href={`tel:${telOf(card.work_phone)}`}><span>Work phone</span><small>{card.work_phone}</small></a></li>
        {/if}
        {#if card.phone}
          <li><a href={`tel:${telOf(card.phone)}`}><span>Phone</span><small>{card.phone}</small></a></li>
        {/if}
        {#if address && mapsUrl}
          <li><a href={mapsUrl} target="_blank" rel="noopener noreferrer"><span>Address</span><small>{address}</small></a></li>
        {/if}
        {#if website}
          <li><a href={website} target="_blank" rel="noopener noreferrer"><span>Website</span><small>{short(website)}</small></a></li>
        {/if}
        {#if linkedin}
          <li><a href={linkedin} target="_blank" rel="noopener noreferrer"><span>LinkedIn</span><small>Connect</small></a></li>
        {/if}
        {#each extra as l}
          <li><a href={l.url} target="_blank" rel="noopener noreferrer"><span>{l.label}</span><small>{short(l.url)}</small></a></li>
        {/each}
      </ul>
    </div>
  </article>
  <p class="foot">NordStack</p>
</div>
