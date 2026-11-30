<script lang="ts">
  import { onMount } from 'svelte';
  import { getBrowserSupabase } from '../../lib/cards/supabase';
  import { cardUrl } from '../../lib/cards/config';
  import type { Card } from '../../lib/cards/types';

  let { email }: { email: string } = $props();
  let cards = $state<Card[] | null>(null);
  let error = $state('');
  let copied = $state('');

  onMount(async () => {
    const { data, error: err } = await getBrowserSupabase()
      .from('cards')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) error = err.message;
    else cards = (data ?? []) as Card[];
  });

  async function copy(slug: string) {
    await navigator.clipboard.writeText(cardUrl(slug));
    copied = slug;
    setTimeout(() => (copied = ''), 1500);
  }
</script>

      <main class="admin">
        <div class="bar">
          <h1>Business cards</h1>
          <div class="right">
            <span class="muted">{email}</span>
            <button class="abtn" onclick={() => getBrowserSupabase().auth.signOut()}>Sign out</button>
            <a class="abtn primary" href="/cards/admin/new">New card</a>
          </div>
        </div>
        {#if error}<p class="err" role="alert">{error}</p>{/if}
        {#if cards === null && !error}<p class="muted">Loading cards…</p>{/if}
        {#if cards?.length === 0}
          <div class="panel"><p class="muted" style="margin:0">No cards yet. Create the first one.</p></div>
        {/if}
        <div class="rows">
          {#each cards ?? [] as c (c.id)}
            <div class="row">
              <div class="who"><b>{c.full_name}</b><span class="muted">{c.job_title || '—'}</span></div>
              <code>/cards/{c.slug}</code>
              {#if !c.published}<span class="pill">Unpublished</span>{/if}
              <button class="abtn" onclick={() => copy(c.slug)}>{copied === c.slug ? 'Copied' : 'Copy link'}</button>
              <a class="abtn" href={`/cards/${c.slug}`} target="_blank" rel="noreferrer">View</a>
              <a class="abtn" href={`/cards/admin/${c.id}`}>Edit</a>
            </div>
          {/each}
        </div>
      </main>
