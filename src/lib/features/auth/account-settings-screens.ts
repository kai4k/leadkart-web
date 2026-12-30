/**
 * The account sections (profile, password, sessions), for the account settings pages only. They are neither in the
 * barrel nor in `auth-screens.ts`: the shell and every app read the barrel, the sign-in pages read `auth-screens.ts`, and a Svelte
 * component module is never tree-shaken, so either would load their form fields and TanStack Table there too.
 */
export { default as ProfileForm } from './components/ProfileForm.svelte';
export { default as ChangePasswordForm } from './components/ChangePasswordForm.svelte';
export { default as TwoStepCard } from './components/TwoStepCard.svelte';
export { default as SessionsList } from './components/SessionsList.svelte';
