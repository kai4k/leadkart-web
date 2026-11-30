/**
 * Leads feature barrel: the Leads app (list + lead), the reminders that remind me (Home's rep card draws them), the
 * handover panel the leaver screen uses, and the lead typeahead other apps (a quotation's customer) pick from.
 * Everything else is imported by its path.
 */
export { HandoverLeadsPanel, handoverSummaryQuery } from './handover/index.ts';
export { createLeadPicker } from './lead-picker.svelte.ts';
export { myRemindersQuery } from './queries';
export { myReminderRows, stageLabel, type MyReminderRow } from './view-models';
export { default as LeadsApp } from './components/LeadsApp.svelte';
