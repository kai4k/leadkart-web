/**
 * Entering and leaving an operator's tenant context: THE two flows, used by the tenants list,
 * the command palette, the scope layout (the session guard shares the exit through
 * `leaveTenantContext`). Each: change the scope cookie through the BFF, then follow it with
 * `changeScopeContext` (drop what nothing shows, re-run the (app) layout load, reset what is
 * mounted, tell the other tabs; the order is documented there) and navigate. The URL never
 * carries the tenant slug; the cookie does.
 */
import type { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { changeScopeContext } from '#lib/api/operator-scope.ts';
import * as api from './api';
import type { ScopeLanding } from './view-models';

/** Enter with the reason the operator gave (EnterScopeDialog asks for it), then land; the URL carries neither. */
export async function enterTenantContext(
	qc: QueryClient,
	req: api.EnterScopeRequest,
	landing: ScopeLanding
): Promise<void> {
	await changeScopeContext(qc, () => api.enterScope(req));
	await goto(resolve(landing));
}

export async function exitTenantContext(qc: QueryClient): Promise<void> {
	await changeScopeContext(qc, () => api.exitScope());
	await goto(resolve('operator/tenants'), { replace: true });
}
