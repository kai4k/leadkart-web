/**
 * Starting and stopping an impersonation session: THE two flows (the Companies app's dialog, the banner). The BFF
 * holds the session's scoped token, so each call moves the context the BFF acts in, exactly like entering or leaving
 * an operator scope: it is followed with `changeScopeContext` (drop what nothing shows, re-run the (app) layout with
 * the capabilities Go answers to the new Bearer, reset what is mounted, tell the other tabs, which reload) and then
 * the operator lands where the new actor works.
 */
import type { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { changeScopeContext } from '#lib/api/operator-scope.ts';
import * as api from './api';
import type { CreateImpersonationSessionRequest } from './types';

/** Open a session and act as the company: its Home is the landing. */
export async function startImpersonating(
	qc: QueryClient,
	req: CreateImpersonationSessionRequest
): Promise<void> {
	await changeScopeContext(qc, async () => (await api.startImpersonation(req)).scope_context);
	await goto(resolve('/(app)/home'));
}

/** End the held session (the id the banner showed when clicked) and act as the operator again. */
export async function stopImpersonating(qc: QueryClient, sessionId: string): Promise<void> {
	await changeScopeContext(qc, () => api.endImpersonation(sessionId));
	await goto(resolve('/(app)/operator/tenants'), { replace: true });
}
