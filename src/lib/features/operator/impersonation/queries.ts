/**
 * TanStack Query over the impersonation flows (`service.ts`) and the one read the banner makes: the operator's open
 * sessions, for the held one's reason and expiry. The held session itself is never read here: it is the capabilities'
 * `impersonation` (Go answers it only to the session's own token, which the BFF sends), in the (app) layout's data.
 */
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { INLINE_ERRORS_META } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { listImpersonationSessions } from './api';
import { startImpersonating, stopImpersonating } from './service';
import type { CreateImpersonationSessionRequest } from './types';

const impersonationKeys = {
	sessions: () => [...queryRoots.impersonation, 'sessions'] as const
};

/** The operator's open sessions, read only while one is held (the list goes out with the operator's own token). */
export function impersonationSessionsQuery(held: () => boolean) {
	return createQuery(() => ({
		queryKey: impersonationKeys.sessions(),
		queryFn: ({ signal }) => listImpersonationSessions(signal),
		enabled: held()
	}));
}

/** The dialog shows a refusal itself (no toast while it observes). */
export function startImpersonationMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: (req: CreateImpersonationSessionRequest) => startImpersonating(qc, req),
		meta: INLINE_ERRORS_META
	}));
}

/** The banner shows a refusal itself, beside the button that tries again. */
export function stopImpersonationMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: (sessionId: string) => stopImpersonating(qc, sessionId),
		meta: INLINE_ERRORS_META
	}));
}
