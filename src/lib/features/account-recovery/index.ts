/**
 * Account recovery by an admin (ADR 0078): change someone's sign-in email, or reset their password with a one-time
 * temporary password. Shared by the Team app (a company admin) and the People app (LeadKart staff); each hands in the
 * mutation for its own routes.
 */
export type { TemporaryPassword } from './schemas';
export { changeEmailMutation, resetPasswordMutation } from './queries';
export { default as AccountRecoveryActions } from './components/AccountRecoveryActions.svelte';
