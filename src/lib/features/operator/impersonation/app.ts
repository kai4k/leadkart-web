/**
 * The "act as a member" dialog, for the Companies app only (the directory and the scope's profile section). It is not
 * in the barrel: the shell reads the barrel for the banner on every page, and a Svelte component module is never
 * tree-shaken, so a barrel that carried the dialog would load it in every app.
 */
export { default as ImpersonateModal } from './components/ImpersonateModal.svelte';
