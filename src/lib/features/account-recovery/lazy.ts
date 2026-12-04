/**
 * The one temporary-password dialog, fetched when first opened (its code stays out of the apps' shared chunk): a reset
 * (`AccountRecoveryActions`) and the reactivation of a leaver (`mode="reactivate"`, drawn by the Team app's member pane)
 * are the same dialog.
 */
export const loadResetPasswordDialog = () => import('./components/ResetPasswordDialog.svelte');
