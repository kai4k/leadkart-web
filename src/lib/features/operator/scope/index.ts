/**
 * Operator scope feature barrel — see api.ts for the gateway, service.ts for the enter / exit
 * flows and the BFF cookie-auth ADR for the surrounding picture. Entering a company is always
 * through EnterScopeDialog (ADR 0076 P3: a reason first).
 */
export type { EnterScopeRequest } from './api';
export type { EnterScopeTarget } from './view-models';
export { exitScopeMutation } from './queries';
export { default as EnterScopeDialog } from './components/EnterScopeDialog.svelte';
