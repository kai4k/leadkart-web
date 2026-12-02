/**
 * Leads feature barrel: the Leads app (list + lead), the handover panel the leaver screen uses, and the lead
 * typeahead other apps (a quotation's customer) pick from. Home reads its own reminders (`home/api.ts`) and imports
 * nothing from here.
 * Everything else is imported by its path.
 */
export { HandoverLeadsPanel, handoverSummaryQuery } from './handover/index.ts';
export { createLeadPicker } from './lead-picker.svelte.ts';
export { default as LeadsApp } from './components/LeadsApp.svelte';
