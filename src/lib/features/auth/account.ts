/**
 * The caller's own account sections (profile, password and email, sessions), for the Settings app's account pages only.
 * They are not in the barrel: the shell and every app read the barrel for `session` and the permissions, and a Svelte
 * component module is never tree-shaken, so a barrel that carried them would load them in every app.
 */
export { default as ProfileForm } from './components/ProfileForm.svelte';
export { default as ChangePasswordForm } from './components/ChangePasswordForm.svelte';
export { default as ChangeEmailForm } from './components/ChangeEmailForm.svelte';
export { default as SessionsList } from './components/SessionsList.svelte';
