<script lang="ts">
  import TeamGate from './TeamGate.svelte';
  import CardTable from './CardTable.svelte';
</script>

<TeamGate>
  {#snippet children(email)}
    <CardTable {email} />
  {/snippet}
</TeamGate>
