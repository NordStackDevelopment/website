<script lang="ts">
  import TeamGate from './TeamGate.svelte';
  import CardEditor from './CardEditor.svelte';
  let { id }: { id: string } = $props();
</script>

<TeamGate>
  {#snippet children()}
    <CardEditor {id} />
  {/snippet}
</TeamGate>
