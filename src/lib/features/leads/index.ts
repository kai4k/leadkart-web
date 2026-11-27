/**
 * Leads feature barrel: the Leads app (list + lead), the reminders card Home shows, the handover panel the leaver
 * screen uses, and the lead typeahead other apps (a quotation's customer) pick from. Everything else is imported by
 * its path.
 */
export { HandoverLeadsPanel } from './handover/index.ts';
export { createLeadPicker } from './lead-picker.svelte.ts';
export { stageLabel } from './view-models';
export { default as LeadsApp } from './components/LeadsApp.svelte';
export { default as MyReminders } from './components/MyReminders.svelte';
