/**
 * A record's gaps (`MissingFieldsTray`), fetched when a record that has some is drawn (its code stays out of the record
 * pages' first chunk): the one loader every page hands its `LazyComponent` (a lead, a supplier, the company profile).
 */
export const loadMissingFieldsTray = () => import('./MissingFieldsTray.svelte');

/**
 * The reason-asking confirmation (`ReasonConfirmDialog`), fetched when it is first opened: the loader every
 * `LazyComponent` that asks a reason is handed (marking a lead lost, cancelling a reminder).
 */
export const loadReasonConfirmDialog = () => import('./ReasonConfirmDialog.svelte');
