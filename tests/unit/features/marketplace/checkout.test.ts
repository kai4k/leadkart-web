import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/errors.ts';
import { createCommandIds } from '#lib/utils/command-ids.ts';
import {
	lineOutcomes,
	sendCheckout,
	sendPurchase,
	settledLine
} from '#lib/features/marketplace/checkout.ts';

describe('the outcomes of a checkout answer', () => {
	it('one outcome per line in order: requested with its purchase, refused with a sentence', () => {
		const out = lineOutcomes([
			{ lead_id: 'a', result: 'requested', purchase_id: 'p-a' },
			{ lead_id: 'b', result: 'lead_sold_out' },
			{ lead_id: 'c', result: 'daily_cap_reached' }
		]);
		expect(out[0]).toEqual({ leadId: 'a', kind: 'requested', purchaseId: 'p-a' });
		expect(out[1]).toMatchObject({ leadId: 'b', kind: 'refused', code: 'lead_sold_out' });
		expect(out[2]).toMatchObject({ kind: 'refused', code: 'daily_cap_reached' });
		for (const o of out.slice(1)) expect(o.kind === 'refused' && o.text).toBeTruthy();
	});

	it('purchase_pending means the buy is going through: requested, never a refusal', () => {
		const [o] = lineOutcomes([{ lead_id: 'a', result: 'purchase_pending' }]);
		expect(o).toMatchObject({ kind: 'requested' });
	});

	it('a line Go answered for good leaves the cart; a refusal for today stays', () => {
		const out = lineOutcomes([
			{ lead_id: 'a', result: 'requested', purchase_id: 'p' },
			{ lead_id: 'b', result: 'lead_sold_out' },
			{ lead_id: 'c', result: 'already_owned' },
			{ lead_id: 'd', result: 'lead_not_found' },
			{ lead_id: 'e', result: 'allowance_exhausted' },
			{ lead_id: 'f', result: 'daily_cap_reached' }
		]);
		expect(out.map(settledLine)).toEqual([true, true, true, true, false, false]);
	});
});

describe('one command id per request', () => {
	const lost = (sent: string[]) => (_body: unknown, commandId: string) => {
		sent.push(commandId);
		return Promise.reject(new ApiError(504));
	};

	it('a cart sent again after a lost answer carries the same id; another cart or owner never does', async () => {
		const ids = createCommandIds();
		const sent: string[] = [];
		const send = vi.fn(lost(sent));
		for (const body of [
			{ lead_ids: ['a', 'b'] },
			{ lead_ids: ['a', 'b'] },
			{ lead_ids: ['a'] },
			{ lead_ids: ['a', 'b'], assign_to_membership_id: 'm' }
		])
			await expect(sendCheckout(body, ids, send)).rejects.toBeInstanceOf(ApiError);
		expect(sent[1]).toBe(sent[0]);
		expect(new Set(sent).size).toBe(3);
	});

	it('one buy: the same id until a success drops it', async () => {
		const ids = createCommandIds();
		const sent: string[] = [];
		const body = { lead_id: 'lead-1' };
		await expect(sendPurchase(body, ids, lost(sent))).rejects.toBeInstanceOf(ApiError);
		const ok = (_b: unknown, c: string) => {
			sent.push(c);
			return Promise.resolve({ id: 'p', purchase: null });
		};
		await sendPurchase(body, ids, ok);
		await sendPurchase(body, ids, ok);
		expect(sent[1]).toBe(sent[0]);
		expect(sent[2]).not.toBe(sent[0]);
	});
});
