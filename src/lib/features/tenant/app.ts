/**
 * The company profile sections (contact, display preferences, profile, security, statutory), for the Settings pages
 * only. They are not in the barrel: the Companies app reads the barrel for a company's status, and a Svelte component
 * module is never tree-shaken, so a barrel that carried the sections would load them there too.
 */
export { default as TenantContactForm } from './components/TenantContactForm.svelte';
export { default as TenantDisplayPreferencesForm } from './components/TenantDisplayPreferencesForm.svelte';
export { default as TenantProfileForm } from './components/TenantProfileForm.svelte';
export { default as TenantSecurityForm } from './components/TenantSecurityForm.svelte';
export { default as TenantStatutoryForm } from './components/TenantStatutoryForm.svelte';
export { default as DrugLicencesPanel } from './components/DrugLicencesPanel.svelte';
