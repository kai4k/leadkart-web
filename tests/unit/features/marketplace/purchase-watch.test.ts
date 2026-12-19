import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseDto } from '#lib/api/generated/openapi-zod.ts';
import { createPurchaseWatch } from '#lib/features/marketplace/purchase-watch.svelte.ts';
import { purchaseSchema, type Purchase } from '#lib/features/marketplace/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const buy = (over: Partial<Purchase>): Purchase =>
	purchaseSchema.parse({ ...fake(PurchaseDto), ...over });
let pending: Purchase;
let confirmedUnlinked: Purchase;
let owned: Purchase;
let failed: Purchase;

beforeEach(() => {
	vi.useFakeTimers();
	pending = buy({ state: 'pending', crm_lead_id: null, failure_code: null });
	confirmedUnlinked = buy({ state: 'confirmed', crm_lead_id: null, failure_code: null });
	owned = buy({
		state: 'confirmed',
		crm_lead_id: '00000000-0000-4000-8000-000000000009',
		failure_code: null
	});
	failed = buy({ state: 'failed', crm_lead_id: null, failure_code: 'lead_sold_out' });
});
afterEach(() => vi.useRealTimers());

describe('the purchase watch', () => {
	it('waits for the CRM lead, not just for confirmed', async () => {
		const read = vi
			.fn()
			.mockResolvedValueOnce(pending)
			.mockResolvedValueOnce(confirmedUnlinked)
			.mockResolvedValueOnce(owned);
		const onDone = vi.fn();
		const w = createPurchaseWatch({ read, onDone });
		w.start('p1', pending);
		expect(w.state).toBe('watching');
		await vi.advanceTimersByTimeAsync(1500);
		expect(w.purchase?.state).toBe('pending');
		await vi.advanceTimersByTimeAsync(1500);
		expect(w.purchase?.state).toBe('confirmed');
		expect(w.state).toBe('watching');
		await vi.advanceTimersByTimeAsync(1500);
		expect(w.state).toBe('settled');
		expect(w.purchase?.crm_lead_id).toBe(owned.crm_lead_id);
		expect(onDone).toHaveBeenCalledOnce();
		await vi.advanceTimersByTimeAsync(10_000);
		expect(read).toHaveBeenCalledTimes(3);
	});

	it('stops at a failure and says which', async () => {
		const w = createPurchaseWatch({ read: vi.fn().mockResolvedValue(failed) });
		w.start('p1', pending);
		await vi.advanceTimersByTimeAsync(1500);
		expect(w.state).toBe('settled');
		expect(w.purchase?.failure_code).toBe('lead_sold_out');
	});

	it('gives up after 20 seconds, still confirming', async () => {
		const read = vi.fn().mockResolvedValue(pending);
		const w = createPurchaseWatch({ read });
		w.start('p1', pending);
		await vi.advanceTimersByTimeAsync(21_000);
		expect(w.state).toBe('timed-out');
		const calls = read.mock.calls.length;
		await vi.advanceTimersByTimeAsync(10_000);
		expect(read).toHaveBeenCalledTimes(calls);
	});

	it('keeps trying through a failed read', async () => {
		const read = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(owned);
		const w = createPurchaseWatch({ read });
		w.start('p1', null);
		await vi.advanceTimersByTimeAsync(3000);
		expect(w.state).toBe('settled');
	});

	it('stops on leave, and a read in flight is dropped', async () => {
		let release: (p: Purchase) => void = () => {};
		const read = vi.fn().mockReturnValue(new Promise<Purchase>((r) => (release = r)));
		const w = createPurchaseWatch({ read });
		w.start('p1', pending);
		await vi.advanceTimersByTimeAsync(1500);
		w.stop();
		release(owned);
		await vi.advanceTimersByTimeAsync(5000);
		expect(w.state).toBe('idle');
		expect(read).toHaveBeenCalledTimes(1);
	});
});
