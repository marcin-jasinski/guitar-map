<script lang="ts">
  /** The scales that hold all of a chord's tones, each opening on the Scale tab (TICKET-038). */
  import { describeContent, type Content } from './store.svelte';
  import { menuRoot, scalesFor } from './theory';

  let { root, type, onOpen }: { root: string; type: string; onOpen: (c: Content) => void } = $props();

  const FIRST = 5;
  let all = $state(false);
  // A chord sent from a progression may have a root no scale can be stored with, such as C♭.
  let scales = $derived(
    scalesFor(root, type).map((scale): Content => ({ kind: 'scale', root: menuRoot(root), scale, degree: null })),
  );
</script>

<h3 id="scales-that-fit">Scales that fit</h3>
{#if scales.length}
  <ul aria-labelledby="scales-that-fit">
    {#each all ? scales : scales.slice(0, FIRST) as scale}
      <li><button onclick={() => onOpen(scale)}>{describeContent(scale)}</button></li>
    {/each}
  </ul>
  {#if !all && scales.length > FIRST}
    <button class="all" onclick={() => (all = true)}>Show all {scales.length}</button>
  {/if}
{:else}
  <p class="muted">No scale here holds every note of this chord.</p>
{/if}

<style>
  ul { list-style: none; margin: 6px 0 0; padding: 0; }
  li { margin-bottom: 4px; }
  li button { width: 100%; text-align: left; }
  .all { width: 100%; }
</style>
