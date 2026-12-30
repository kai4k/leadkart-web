/**
 * Leads feature barrel: what other features use from Leads: the lead typeahead (a quotation's or a cheque's
 * customer). The app itself is `leads-screens.ts` (its own pages) and a leaver's leads are `lead-handover-exports.ts` (the Team pages). Home
 * reads its own reminders (`home/api.ts`) and imports nothing from here.
 * Everything else is imported by its path.
 */
/** A receipt's Share goes to its customer's mobile. */
export { leadDetailQuery } from './queries';
export { createLeadPicker } from './lead-picker.svelte.ts';
export { leadSearchParams } from './lead-search-params.ts';
