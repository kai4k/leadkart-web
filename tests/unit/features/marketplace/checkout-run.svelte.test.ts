import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import { createCheckoutRun } from '#lib/features/marketplace/checkout-run.svelte.ts';
import type { LineOutcome } from '#lib/features/marketplace/checkout.ts';

const requested = (leadId: string): LineOutcome => ({
	kind: 'requested',
	leadId,
	purchaseId: undefined
});
const soldOut = (leadId: string): LineOutcome => ({
	kind: 'refused',
	leadId,
	code: 'allowance_exhausted',
	text: 'x'
});

function setup(answer: () => Promise<LineOutcome[]>) {
	let company = 'c1';
	const removed: string[] = [];
	const send = vi.fn(answer);
	const run = createCheckoutRun({
		ids: () => ['a', 'b'],
		send,
		remove: (id) => removed.push(id),
		company: () => company
	});
	return { run, send, removed, switchCompany: () => (company = 'c2') };
}

describe('createCheckoutRun', () => {
	it('sends the whole cart once, with the chosen member, and removes the settled lines', async () => {
		const t = setup(() => Promise.resolve([requested('a'), soldOut('b')]));
		const first = t.run.start('m1');
		void t.run.start('m1');
		expect(t.run.running).toBe(true);
		await first;
		expect(t.send).toHaveBeenCalledTimes(1);
		expect(t.send).toHaveBeenCalledWith({ lead_ids: ['a', 'b'], assign_to_membership_id: 'm1' });
		expect(t.removed).toEqual(['a']);
		expect(t.run.outcomes).toHaveLength(2);
		expect(t.run.running).toBe(false);
	});

	it('names no member when none was picked', async () => {
		const t = setup(() => Promise.resolve([]));
		await t.run.start('');
		expect(t.send).toHaveBeenCalledWith({ lead_ids: ['a', 'b'] });
	});

	it('a refusal of the whole cart is one sentence and the cart stays', async () => {
		const t = setup(() => Promise.reject(new ApiError(409, undefined, 'allowance_exhausted')));
		await t.run.start();
		expect(t.run.refusal).toBeTruthy();
		expect(t.run.refusal).not.toContain('may already');
		expect(t.run.outcomes).toBeNull();
		expect(t.removed).toEqual([]);
	});

	it('a lost or failed answer says some leads may already be requested', async () => {
		const t = setup(() => Promise.reject(new ApiError(500)));
		await t.run.start();
		expect(t.run.refusal).toContain('may already');
		t.run.clear();
		expect(t.run.refusal).toBeNull();
	});

	it('an answer for the company that was left touches nothing', async () => {
		const t = setup(() => Promise.resolve([requested('a')]));
		const done = t.run.start();
		t.switchCompany();
		await done;
		expect(t.removed).toEqual([]);
		expect(t.run.outcomes).toBeNull();
	});
});
