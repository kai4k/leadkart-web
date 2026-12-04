/**
 * The sign-in pages' forms (sign in, forgot and reset password, confirm an email change), for the `(auth)` pages only.
 * They are not in the barrel: the shell and every app read the barrel for `session` and the permissions, and a Svelte
 * component module is never tree-shaken, so a barrel that carried the forms would load them in every app.
 */
export { default as ConfirmEmailChangeView } from './components/ConfirmEmailChangeView.svelte';
export { default as ForgotPasswordForm } from './components/ForgotPasswordForm.svelte';
export { default as ResetPasswordForm } from './components/ResetPasswordForm.svelte';
export { default as SigninForm } from './components/SigninForm.svelte';
