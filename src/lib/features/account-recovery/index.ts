/**
 * Account recovery by an admin (ADR 0078): change someone's sign-in email, or reset their password with a one-time
 * temporary password. Shared by the Team app (a company admin) and the People app (LeadKart staff); each hands in its
 * own gateway calls and cache keys (`RecoveryTarget`).
 */
export type { TemporaryPassword } from './schemas';
export type { RecoveryReach, RecoveryTarget, ResetCompany } from './types';
export { default as AccountRecoveryActions } from './components/AccountRecoveryActions.svelte';
export { loadResetPasswordDialog } from './lazy';
