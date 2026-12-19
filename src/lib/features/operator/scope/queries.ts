/**
 * TanStack Query mutations over the two context flows in `service.ts`. A mutation gives the
 * caller isPending and one toast for a failure through the global MutationCache handler.
 */
import { createContextChangeMutation } from '#lib/api/mutations.ts';
import { enterTenantContext, exitTenantContext } from './service';
import type { EnterScopeRequest } from './api';
import type { ScopeLanding } from './view-models';

/** One entry: what the BFF is sent, and where the entry lands in the scope tree. */
export interface EnterScopeVariables {
	request: EnterScopeRequest;
	landing: ScopeLanding;
}

/** Entering is asked in EnterScopeDialog, which shows a refusal itself (no toast while it observes). */
export function enterScopeMutation() {
	return createContextChangeMutation(
		(qc, { request, landing }: EnterScopeVariables) => enterTenantContext(qc, request, landing),
		{ ownStepUp: true }
	);
}

export function exitScopeMutation() {
	return createContextChangeMutation((qc) => exitTenantContext(qc));
}
