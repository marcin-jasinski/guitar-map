<script lang="ts">
  /** Favorites panel: save the current view, then load / rename / delete (spec §8), or copy a link to it (TICKET-034). */
  import { tick } from 'svelte';
  import { encodeView } from './share';
  import { SOFT_CAP, addFavorite, store, type Favorite } from './store.svelte';

  let {
    snapshot,
    onLoad,
  }: { snapshot: () => Omit<Favorite, 'id' | 'name'>; onLoad: (f: Favorite) => void } = $props();

  /** What the last action has to say. One value, so every new action replaces it. */
  type Message = { kind: 'warning'; text: string } | { kind: 'copied' } | { kind: 'link'; link: string };
  let message = $state<Message | null>(null);
  let linkInput = $state<HTMLInputElement>();

  function save() {
    const text = addFavorite(snapshot());
    message = text ? { kind: 'warning', text } : null;
  }

  async function copyLink() {
    message = null;
    const link = location.origin + location.pathname + encodeView(snapshot());
    try {
      await navigator.clipboard.writeText(link);
      message = { kind: 'copied' };
    } catch {
      // Refused, or no clipboard at all (the page is not on https): copy by hand.
      message = { kind: 'link', link };
      await tick();
      linkInput?.focus();
      linkInput?.select();
    }
  }
</script>

<h3>Favorites</h3>
<div class="row">
  <button onclick={save}>★ Save this view</button>
  <button onclick={copyLink}>Copy link</button>
</div>
{#if message?.kind === 'warning'}
  <p class="warn" role="status">⚠ {message.text}</p>
{:else if message?.kind === 'copied'}
  <p class="muted" role="status">Link copied.</p>
{:else if message?.kind === 'link'}
  <p class="muted" role="status">The link could not be copied automatically. Copy it from here:</p>
  <input class="link" readonly value={message.link} aria-label="Link to this view" bind:this={linkInput} />
{/if}

<ul>
  {#each store.favorites as fav (fav.id)}
    <li>
      <button class="load" onclick={() => { message = null; onLoad(fav); }} title="Load this view">{fav.name}</button>
      <button
        class="x" aria-label="Rename {fav.name}"
        onclick={() => {
          message = null;
          const next = prompt('Rename favorite', fav.name);
          if (next?.trim()) fav.name = next.trim();
        }}>✎</button
      >
      <button
        class="x" aria-label="Delete {fav.name}"
        onclick={() => {
          message = null;
          store.favorites = store.favorites.filter((f) => f.id !== fav.id);
        }}>×</button
      >
    </li>
  {/each}
</ul>
{#if !store.favorites.length}
  <p class="muted">Nothing saved yet. Up to about {SOFT_CAP} fit comfortably.</p>
{/if}

<style>
  ul { list-style: none; margin: 10px 0 0; padding: 0; }
  li { display: flex; gap: 4px; align-items: stretch; margin-bottom: 4px; }
  .load {
    flex: 1; text-align: left; font-size: 0.76rem; line-height: 1.3;
    padding: 5px 8px; min-width: 0;
  }
  .link { width: 100%; margin-top: 6px; }
</style>
