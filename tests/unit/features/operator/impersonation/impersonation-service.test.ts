/**
 * Starting and stopping a session move the context the BFF acts in: each is followed with `changeScopeContext`
 * (the fingerprint the BFF answered is the one the layout is expected to commit; the other tabs are told), then the
 * operator lands where the new actor works.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	order: [] as string[],
	startImpersonation: vi.fn(),
	endImpersonation: vi.fn(),
	goto: vi.fn((_to: string, _opts?: unknown) => Promise.resolve()),
	changeScopeContext: vi.fn()
}));
vi.mock('#lib/features/operator/impersonation/api.ts', () => ({
	startImpersonation: h.startImpersonation,
	endImpersonation: h.endImpersonation
}));
vi.mock('$app/navigation', () => ({ goto: h.goto }));
vi.mock('$app/paths', () => ({ resolve: (route: string) => route.replace('/(app)', '') }));
vi.mock('#lib/api/operator-scope.ts', () => ({ changeScopeContext: h.changeScopeContext }));

import {
	startImpersonating,
	stopImpersonating
} from '#lib/features/operator/impersonation/service.ts';

const qc = {} as QueryClient;
const REQUEST = {
	target_tenant_id: '00000000-0000-4000-8000-000000000101',
	reason: 'Investigating support ticket #LK-1234',
	duration_minutes: 30
};

beforeEach(() => {
	vi.clearAllMocks();
	h.order = [];
	h.changeScopeContext.mockImplementation(async (_qc: unknown, change: () => Promise<string>) => {
		h.order.push(`change:${await change()}`);
	});
	h.goto.mockImplementation((to: string) => {
		h.order.push(`goto:${to}`);
		return Promise.resolve();
	});
});

describe('startImpersonating', () => {
	it('follows the fingerprint the BFF answered, then lands on the company Home', async () => {
		h.startImpersonation.mockResolvedValue({ scope_context: 'fp-session' });
		await startImpersonating(qc, REQUEST);
		expect(h.startImpersonation).toHaveBeenCalledExactlyOnceWith(REQUEST);
		expect(h.order).toEqual(['change:fp-session', 'goto:/home']);
	});

	it('a refused start moves nothing and lands nowhere (the dialog shows the refusal)', async () => {
		const refused = new Error('tenant_not_active');
		h.startImpersonation.mockRejectedValue(refused);
		await expect(startImpersonating(qc, REQUEST)).rejects.toBe(refused);
		expect(h.goto).not.toHaveBeenCalled();
	});
});

describe('stopImpersonating', () => {
	it('ends the session it was given, follows the new fingerprint, then lands on the Companies app', async () => {
		h.endImpersonation.mockResolvedValue('fp-operator');
		await stopImpersonating(qc, 'S1');
		expect(h.endImpersonation).toHaveBeenCalledExactlyOnceWith('S1');
		expect(h.order).toEqual(['change:fp-operator', 'goto:/operator/tenants']);
		expect(h.goto).toHaveBeenCalledWith('/operator/tenants', { replace: true });
	});

	it('a failed end stays in the session (no landing)', async () => {
		h.endImpersonation.mockRejectedValue(new Error('boom'));
		await expect(stopImpersonating(qc, 'S1')).rejects.toThrow('boom');
		expect(h.goto).not.toHaveBeenCalled();
	});
});
