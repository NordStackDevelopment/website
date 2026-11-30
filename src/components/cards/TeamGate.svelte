<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { getBrowserSupabase } from '../../lib/cards/supabase';

  let { children }: { children: Snippet<[string]> } = $props();

  type State =
    | { status: 'loading' }
    | { status: 'signedout' }
    | { status: 'denied'; email: string }
    | { status: 'ready'; email: string };

  let state = $state<State>({ status: 'loading' });
  let email = $state('');
  let sent = $state(false);
  let busy = $state(false);
  let error = $state('');

  onMount(() => {
    const supabase = getBrowserSupabase();
    let cancelled = false;
    async function check() {
      const { data } = await supabase.auth.getSession();
      const who = data.session?.user.email;
      if (!who) {
        if (!cancelled) state = { status: 'signedout' };
        return;
      }
      const { data: ok, error: err } = await supabase.rpc('is_team_member');
      if (cancelled) return;
      state = !err && ok === true ? { status: 'ready', email: who } : { status: 'denied', email: who };
    }
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => check());
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = '';
    const { error: err } = await getBrowserSupabase().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/cards/admin` },
    });
    busy = false;
    if (err) error = err.message;
    else sent = true;
  }

  const signOut = () => getBrowserSupabase().auth.signOut();
</script>

{#if state.status === 'loading'}
  <main class="admin"><p class="muted" role="status">Loading…</p></main>
{:else if state.status === 'signedout'}
  <main class="admin">
    <form class="panel login form" onsubmit={submit}>
      <h1>Cards</h1>
      <p class="muted">Team sign-in. We'll email you a one-time link.</p>
      {#if sent}
        <p class="ok" role="status">Check your inbox for the sign-in link.</p>
      {:else}
        <label>
          Work email
          <input type="email" required bind:value={email} placeholder="you@nordstack.ch" />
        </label>
        <button class="abtn primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a link'}</button>
        {#if error}<p class="err" role="alert">{error}</p>{/if}
      {/if}
    </form>
  </main>
{:else if state.status === 'denied'}
  <main class="admin">
    <div class="panel login form">
      <h1>No access</h1>
      <p class="muted">
        {state.email} is signed in but isn't on the team list. Add this address to <code>team_members</code>.
      </p>
      <button class="abtn" onclick={signOut}>Sign out</button>
    </div>
  </main>
{:else}
  {@render children(state.email)}
{/if}
