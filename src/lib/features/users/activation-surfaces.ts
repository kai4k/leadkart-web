/**
 * Bringing switched-off members back (ADR 0079), fetched as ONE lazy chunk when first needed: the Team list's
 * "Activate members" sheet and the member pane's single Activate both load it, so neither the Team page nor the shared
 * chunks carry it. The activation itself (`createActivation`) comes with it.
 */
export { createActivation } from './activation.svelte.ts';
export { default as ActivateMembersSheet } from './components/ActivateMembersSheet.svelte';
export { default as ActivationResultDialog } from './components/ActivationResultDialog.svelte';
