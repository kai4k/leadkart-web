/**
 * Operator scope feature barrel — see api.ts for the gateway, service.ts for the enter / exit
 * flows and the BFF cookie-auth ADR for the surrounding picture. Entering a company is always
 * through `createEnterScope().start(company)`, rendered by EnterScopeDialog (ADR 0076 P3: a
 * reason first, for any company but the operator's own). The dialog is reached through `operator-scope-screens.ts`
 * (or the operator barrel): the context banner reads this barrel for the exit only.
 */
export type { EnterScopeRequest } from './api';
export type { EnterScopeTarget, ScopeLanding } from './view-models';
export { createEnterScope, type EnterScope } from './enter-scope.svelte.ts';
export { exitScopeMutation } from './queries';
