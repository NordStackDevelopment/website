<script lang="ts">
  import type { Card } from '../../lib/cards/types';
  import { onMount } from 'svelte';
  import { safeUrl } from '../../lib/cards/url';
  import { androidContactIntent } from '../../lib/cards/androidContact';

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
  // iPhones open the .vcf straight into "Add contact". Android can't, so there the button opens the
  // Contacts app's new-contact screen with the details filled in (the .vcf stays as a fallback).
  let isAndroid = $state(false);
  onMount(() => {
    isAndroid = /Android/i.test(navigator.userAgent);
  });
  const vcardHref = $derived(`/cards/${card.slug}/vcard`);
  const saveHref = $derived(
    preview
      ? '#'
      : isAndroid
        ? androidContactIntent(card as Card, new URL(vcardHref, window.location.origin).href)
        : vcardHref
  );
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
        <a
          class="btn btn-solid"
          href={saveHref}
          onclick={preview ? (e) => e.preventDefault() : undefined}
        >Save contact</a>
        {#if mainEmail}<a class="btn btn-outline" href={`mailto:${mainEmail}`}>Email</a>{/if}
        {#if mainTel}<a class="btn btn-outline" href={`tel:${mainTel}`}>Call</a>{/if}
      </div>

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
