<script lang="ts">
  import { onMount } from 'svelte';
  import CardView from './CardView.svelte';
  import { getBrowserSupabase } from '../../lib/cards/supabase';
  import { cardUrl } from '../../lib/cards/config';
  import { generateSlug, SLUG_PATTERN } from '../../lib/cards/slug';
  import type { Card, CardInput } from '../../lib/cards/types';

  let { id }: { id: string } = $props();
  const isNew = id === 'new';
  const BUCKET = 'card-photos';

  // Brand colours only (BrandKit/Colors), so every card sits with the rest of the site.
  const SWATCHES = ['#2C3A2F', '#3D352C', '#4A3326', '#5E1F28', '#5C5548', '#C9A27E', '#B5AE9C', '#D1A3A7'];

  const EMPTY: CardInput = {
    slug: '', full_name: '', job_title: '', company: 'NordStack', bio: '', address: '',
    email: '', work_email: '', phone: '', work_phone: '', website: 'https://nordstack.ch', linkedin: '',
    photo_url: null, accent: '#2C3A2F', banner: null, banner_url: null, links: [], published: true,
  };

  let form = $state<CardInput | null>(isNew ? { ...EMPTY, slug: generateSlug() } : null);
  let saving = $state(false);
  let uploading = $state(false);
  let error = $state('');
  let notice = $state('');
  let qrSvg = $state('');
  let bannerInput: HTMLInputElement;

  // Image cleanup: the files the saved card uses, and files uploaded in this editing session.
  // Files that end up unused are deleted from storage (best effort) after a save or a card delete.
  let storedUrls: (string | null)[] = [];
  const uploadedUrls = new Set<string>();

  const pathOf = (url: string | null | undefined) =>
    url?.match(new RegExp(`/${BUCKET}/([^/?#]+)$`))?.[1] ?? null;

  async function deleteUnused(keep: (string | null)[]) {
    const candidates = [...storedUrls, ...uploadedUrls];
    const paths = [...new Set(candidates.filter((u) => u && !keep.includes(u)).map(pathOf))].filter(
      (p): p is string => !!p
    );
    if (paths.length) await getBrowserSupabase().storage.from(BUCKET).remove(paths);
    for (const u of [...uploadedUrls]) if (!keep.includes(u)) uploadedUrls.delete(u);
  }

  onMount(async () => {
    if (isNew) return;
    const { data, error: err } = await getBrowserSupabase().from('cards').select('*').eq('id', id).maybeSingle();
    if (err) error = err.message;
    else if (!data) error = 'Card not found';
    else {
      const { id: _i, created_at: _c, updated_at: _u, ...rest } = data as Card;
      form = { ...rest, links: rest.links ?? [] };
      storedUrls = [rest.photo_url, rest.banner_url];
    }
  });

  // Live QR preview for the card link.
  $effect(() => {
    const slug = form?.slug;
    if (!slug || !SLUG_PATTERN.test(slug)) { qrSvg = ''; return; }
    let live = true;
    import('qrcode').then((QR) =>
      QR.toString(cardUrl(slug), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then((svg) => { if (live) qrSvg = svg; })
    );
    return () => { live = false; };
  });

  // Center-crop to w:h and downscale so images stay small and fast.
  async function resizeCover(file: File, w: number, h: number): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.max(w / bitmap.width, h / bitmap.height);
    const sw = w / scale, sh = h / scale;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, w, h);
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process image'))), 'image/jpeg', 0.85)
    );
  }

  async function uploadImage(e: Event, w: number, h: number, field: 'photo_url' | 'banner_url') {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !form) return;
    uploading = true;
    error = '';
    try {
      const blob = await resizeCover(file, w, h);
      const path = `${crypto.randomUUID()}.jpg`;
      const supabase = getBrowserSupabase();
      const { error: err } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (err) throw err;
      const publicUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      uploadedUrls.add(publicUrl);
      form[field] = publicUrl;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Upload failed';
    } finally {
      uploading = false;
      input.value = '';
    }
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (!form) return;
    error = ''; notice = '';
    if (!form.full_name.trim()) { error = 'Name is required.'; return; }
    if (!SLUG_PATTERN.test(form.slug)) { error = 'Link must be 4–40 characters: lowercase letters, numbers, dashes.'; return; }

    const payload: Record<string, unknown> = {
      ...form,
      full_name: form.full_name.trim(),
      links: form.links.filter((l) => l.label.trim() && l.url.trim()),
    };
    for (const k of ['job_title','company','bio','address','email','work_email','phone','work_phone','website','linkedin'] as const) {
      if (!((payload[k] as string | null) ?? '').trim()) payload[k] = null;
    }

    saving = true;
    const supabase = getBrowserSupabase();
    const res = isNew
      ? await supabase.from('cards').insert(payload).select('id').single()
      : await supabase.from('cards').update(payload).eq('id', id).select('id').single();
    saving = false;

    if (res.error) {
      error = res.error.code === '23505' ? 'That link is already taken. Click “Regenerate link”.' : res.error.message;
      return;
    }
    // The card is saved: delete images it no longer uses (replaced, removed or abandoned uploads).
    const keep = [form.photo_url, form.banner_url];
    await deleteUnused(keep);
    storedUrls = keep;
    if (isNew) window.location.replace(`/cards/admin/${res.data.id}`);
    else notice = 'Saved.';
  }

  async function remove() {
    if (!form || !confirm(`Delete ${form.full_name || 'this card'}? Its link will stop working. This can't be undone.`)) return;
    const { error: err } = await getBrowserSupabase().from('cards').delete().eq('id', id);
    if (err) error = err.message;
    else {
      await deleteUnused([]);
      window.location.replace('/cards/admin');
    }
  }

  function regenerate() {
    if (!form) return;
    if (!isNew && !confirm('Generating a new link breaks the old one, including any printed QR codes. Continue?')) return;
    form.slug = generateSlug();
  }
</script>

<main class="admin">
  {#if !form}
    {#if error}<p class="err" role="alert">{error}</p>{:else}<p class="muted" role="status">Loading…</p>{/if}
    <a class="abtn" href="/cards/admin">← All cards</a>
  {:else}
    <div class="bar">
      <h1>{isNew ? 'New card' : form.full_name || 'Edit card'}</h1>
      <div class="right"><a class="abtn" href="/cards/admin">← All cards</a></div>
    </div>

    <div class="editor">
      <form class="form panel" onsubmit={save}>
        <label>Full name *<input bind:value={form.full_name} required /></label>
        <div class="grid2">
          <label>Job title<input bind:value={form.job_title} /></label>
          <label>Company<input bind:value={form.company} /></label>
        </div>
        <label>Short bio ({(form.bio ?? '').length}/300)<textarea bind:value={form.bio} maxlength="300"></textarea></label>
        <label>Address<input bind:value={form.address} placeholder="Bahnhofstrasse 1, 8001 Zürich, Switzerland" /></label>
        <div class="grid2">
          <label>Work email<input type="email" bind:value={form.work_email} /></label>
          <label>Email (personal)<input type="email" bind:value={form.email} /></label>
        </div>
        <div class="grid2">
          <label>Work phone<input bind:value={form.work_phone} placeholder="+41 44 123 45 67" /></label>
          <label>Phone (mobile)<input bind:value={form.phone} placeholder="+41 79 123 45 67" /></label>
        </div>
        <div class="grid2">
          <label>Website<input bind:value={form.website} /></label>
          <label>LinkedIn URL<input bind:value={form.linkedin} /></label>
        </div>

        <div>
          <span class="sub">Extra links</span>
          <div class="form" style="margin-top:8px">
            {#each form.links as l, i}
              <div class="linkrow">
                <input placeholder="Label (e.g. Book a call)" aria-label="Link label" bind:value={l.label} />
                <input placeholder="https://…" aria-label="Link address" bind:value={l.url} />
                <button type="button" class="abtn" aria-label="Remove link" onclick={() => form && (form.links = form.links.filter((_, j) => j !== i))}>✕</button>
              </div>
            {/each}
            {#if form.links.length < 8}
              <button type="button" class="abtn" onclick={() => form && (form.links = [...form.links, { label: '', url: '' }])}>+ Add link</button>
            {/if}
          </div>
        </div>

        <label>
          Profile photo (shown as a circle)
          <input type="file" accept="image/jpeg,image/png,image/webp" onchange={(e) => uploadImage(e, 512, 512, 'photo_url')} />
          {#if uploading}<span class="muted" role="status">Uploading…</span>{/if}
        </label>
        {#if form.photo_url}
          <button type="button" class="abtn" onclick={() => form && (form.photo_url = null)}>Remove photo</button>
        {/if}

        <div class="form">
          <span class="sub">Look</span>
          <div>
            <span class="muted">Banner</span>
            <div style="margin:8px 0 12px">
              <div class="seg">
                <button type="button" class:on={!form.banner_url} aria-pressed={!form.banner_url} onclick={() => form && (form.banner_url = null)}>Colour</button>
                <button type="button" class:on={!!form.banner_url} aria-pressed={!!form.banner_url} onclick={() => !form?.banner_url && bannerInput.click()}>Photo</button>
              </div>
              <input bind:this={bannerInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onchange={(e) => uploadImage(e, 1200, 400, 'banner_url')} />
            </div>
            {#if form.banner_url}
              <div class="form">
                <div class="bannerthumb" style:background-image={`url("${form.banner_url}")`}></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="abtn" onclick={() => bannerInput.click()}>Replace photo</button>
                  <button type="button" class="abtn" onclick={() => form && (form.banner_url = null)}>Use a colour instead</button>
                </div>
                <span class="muted">Wide images work best (3:1). It is cropped to fit.</span>
              </div>
            {:else}
              <div class="swatches">
                {#each SWATCHES as c}
                  <button type="button" class="swatch" class:on={(form.banner ?? form.accent).toLowerCase() === c.toLowerCase()} aria-label={`Banner colour ${c}`} style:background={c} onclick={() => form && (form.banner = c)}></button>
                {/each}
              </div>
              {#if form.banner}
                <button type="button" class="abtn" style="margin-top:8px" onclick={() => form && (form.banner = null)}>Match accent colour</button>
              {/if}
            {/if}
          </div>
          <div>
            <span class="muted">Accent colour (initials circle)</span>
            <div class="swatches" style="margin-top:8px">
              {#each SWATCHES as c}
                <button type="button" class="swatch" class:on={form.accent.toLowerCase() === c.toLowerCase()} aria-label={`Accent colour ${c}`} style:background={c} onclick={() => form && (form.accent = c)}></button>
              {/each}
            </div>
          </div>
        </div>

        <label style="display:flex;gap:10px;align-items:center">
          <input type="checkbox" bind:checked={form.published} />
          Published (anyone with the link can view)
        </label>

        <div>
          <span class="sub">Card link</span>
          <div class="sluglink" style="margin-top:8px">
            <code>{cardUrl(form.slug)}</code>
            <button type="button" class="abtn" onclick={regenerate}>Regenerate link</button>
          </div>
        </div>

        {#if error}<p class="err" role="alert">{error}</p>{/if}
        {#if notice}<p class="ok" role="status">{notice}</p>{/if}

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="abtn primary" disabled={saving || uploading}>{saving ? 'Saving…' : isNew ? 'Create card' : 'Save changes'}</button>
          {#if !isNew}
            <a class="abtn" href={`/cards/${form.slug}`} target="_blank" rel="noreferrer">Open card</a>
            <button type="button" class="abtn danger" onclick={remove}>Delete</button>
          {/if}
        </div>
      </form>

      <div>
        <div class="preview"><CardView card={form} preview /></div>
        {#if qrSvg}
          <div class="panel" style="margin-top:16px;text-align:center">
            <div class="qrbox">{@html qrSvg}</div>
            <p class="muted" style="margin:8px 0 0">
              QR code{#if !isNew} · <a href={`/cards/${form.slug}/qr`} download={`${form.slug}-qr.svg`}>download SVG</a>{/if}
            </p>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</main>
