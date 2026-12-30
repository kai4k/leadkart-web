/**
 * The company settings sections (business rules, bank accounts, GST rates), for the settings pages only. They are not in the
 * barrel: Payments reads the barrel for the bank accounts, and a Svelte component module is never tree-shaken, so a
 * barrel that carried the sections would load them there too.
 */
export { default as CompanySettingsPanel } from './components/CompanySettingsPanel.svelte';
export { default as BankAccountsPanel } from './components/BankAccountsPanel.svelte';
export { default as GstRatesPanel } from './components/GstRatesPanel.svelte';
export { default as DrugSchedulesPanel } from './components/DrugSchedulesPanel.svelte';
export { default as DocumentSettingsPanel } from './components/DocumentSettingsPanel.svelte';
