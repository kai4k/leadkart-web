/** A step-up refusal of a read raises the client's own signal (the company banner shows it) instead of a toast. */
import { describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(), invalidate: vi.fn() }));

import { ApiError, StepUpRequiredError } from '#lib/api/errors.ts';
import { createQueryClient, stepUpSignalOf } from '#lib/api/query-client.ts';

const refusal = () =>
	ApiError.fromResponse(new Response(null, { status: 403 }), { error: 'step_up_required' });

describe('step_up_required', () => {
	it('is its own AuthError class', () => {
		expect(refusal()).toBeInstanceOf(StepUpRequiredError);
	});

	it('QueryCache sets stepUpSignalOf(client) on StepUpRequiredError and shows no toast', async () => {
		const client = createQueryClient();
		await client
			.fetchQuery({ queryKey: ['x'], queryFn: () => Promise.reject(refusal()), retry: false })
			.catch(() => undefined);
		expect(stepUpSignalOf(client).needed).toBe(true);
		expect(toast.error).not.toHaveBeenCalled();
	});

	it('two clients keep separate signals', () => {
		const one = createQueryClient();
		const two = createQueryClient();
		stepUpSignalOf(one).raise();
		expect(stepUpSignalOf(one).needed).toBe(true);
		expect(stepUpSignalOf(two).needed).toBe(false);
		stepUpSignalOf(one).clear();
		expect(stepUpSignalOf(one).needed).toBe(false);
	});
});
