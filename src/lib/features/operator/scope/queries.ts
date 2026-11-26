/**
 * TanStack Query mutations over the two context flows in `service.ts`. A mutation gives the
 * caller isPending and one toast for a failure through the global MutationCache handler.
 */
import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { INLINE_ERRORS_META } from '#lib/api/mutations.ts';
import { enterTenantContext, exitTenantContext } from './service';
import type { EnterScopeRequest } from './api';

/** Entering is asked in EnterScopeDialog, which shows a refusal itself (no toast while it observes). */
export function enterScopeMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: (req: EnterScopeRequest) => enterTenantContext(qc, req),
		meta: INLINE_ERRORS_META
	}));
}

export function exitScopeMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({ mutationFn: () => exitTenantContext(qc) }));
}
