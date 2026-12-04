/**
 * The enter-a-company dialog, for the pieces that render it (the Companies and People apps; the command palette reads
 * it through the operator barrel). It is not in the scope barrel: the context banner reads that barrel for the exit,
 * and a Svelte component module is never tree-shaken, so a barrel that carried the dialog would load it there too.
 */
export { default as EnterScopeDialog } from './components/EnterScopeDialog.svelte';
