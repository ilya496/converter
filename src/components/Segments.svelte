<script lang="ts" generics="T extends string">
  /** A row of choices of which exactly one is on. */
  let { name, value = $bindable(), options, label }: { name: string; value: T; options: (readonly [T, string])[]; label: string } = $props();
</script>

<fieldset>
  <legend class="sr">{label}</legend>
  {#each options as [v, text] (v)}
    <label><input type="radio" {name} value={v} checked={v === value} onchange={() => (value = v)} /><span>{text}</span></label>
  {/each}
</fieldset>

<style>
  fieldset { display: flex; flex-wrap: wrap; gap: var(--s2); }
  label { position: relative; cursor: pointer; }
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
  span { display: grid; place-items: center; min-height: 2.75rem; padding: 0 1rem; border: 1px solid var(--edge); border-radius: var(--r); font-weight: 650; }
  @media (max-width: 40rem) { fieldset { gap: 0.35rem; } span { padding: 0 0.7rem; } }
  label:hover span { border-color: var(--ink); background: var(--well); }
  input:checked + span { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  input:focus-visible + span { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 2px; }
</style>
