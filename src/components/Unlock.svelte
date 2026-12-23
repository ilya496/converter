<script lang="ts">
  /** Asks for the password of a PDF. It is used here and nowhere else. */
  import Icon from './Icon.svelte';
  let { name, wrong = false, open, leave }: { name: string; wrong?: boolean; open: (password: string) => void; leave: () => void } = $props();
  const id = $props.id();
  let password = $state('');
</script>

<form onsubmit={(e) => { e.preventDefault(); open(password); }}>
  <Icon name="lock" />
  <label for={id}><b>{name}</b> {wrong ? 'did not open with that password. Try again:' : 'needs its password:'}</label>
  <!-- svelte-ignore a11y_autofocus -->
  <input {id} type="password" bind:value={password} autocomplete="off" autofocus required />
  <button class="btn small ink">Open</button>
  <button class="btn small bare" type="button" onclick={leave}>Leave it out</button>
</form>

<style>
  form { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); padding: var(--s3) var(--s4); background: var(--card); border: 1px solid var(--edge); border-radius: var(--r); overflow-wrap: anywhere; }
  input { min-height: 2.5rem; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); }
</style>
