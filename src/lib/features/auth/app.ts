/**
 * The sign-in page's form and the company picker, for the `(auth)` pages only.
 * It is not in the barrel: the shell and every app read the barrel for `session` and the permissions, and a Svelte
 * component module is never tree-shaken, so a barrel that carried the form would load it in every app.
 */
export { default as SigninForm } from './components/SigninForm.svelte';
export { default as CompanyPicker } from './components/CompanyPicker.svelte';
