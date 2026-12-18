import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/errors.ts';
import { createCommandIds } from '#lib/utils/command-ids.ts';
import { runCheckout, settledLine, sendPurchase } from '#lib/features/marketplace/checkout.ts';

const refuse = (code: string) => new ApiError(409, undefined, code);

describe('checkout', () => {
	it('reports each line', async () => {
		const buy = vi.fn((leadId: string) => {
			if (leadId === 'b') return Promise.reject(refuse('lead_sold_out'));
			return Promise.resolve({ id: `p-${leadId}` });
		});
		const out = await runCheckout(['a', 'b', 'c'], buy);
		expect(out.map((o) => o.kind)).toEqual(['requested', 'refused', 'requested']);
		expect(out[1]).toMatchObject({ kind: 'refused', code: 'lead_sold_out' });
		expect(buy).toHaveBeenCalledTimes(3);
	});

	it('ends the run at an account refusal: the rest are not tried', async () => {
		const buy = vi.fn((leadId: string) =>
			leadId === 'b'
				? Promise.reject(refuse('allowance_exhausted'))
				: Promise.resolve({ id: leadId })
		);
		const out = await runCheckout(['a', 'b', 'c', 'd'], buy);
		expect(out.map((o) => o.kind)).toEqual(['requested', 'refused', 'skipped', 'skipped']);
		// nothing was sent for the skipped lines
		expect(buy).toHaveBeenCalledTimes(2);
	});

	it('a line is settled (leaves the cart) once Go answered it for good', async () => {
		const out = await runCheckout(['a', 'b', 'd', 'c', 'e'], (leadId) => {
			if (leadId === 'b') return Promise.reject(refuse('lead_sold_out'));
			if (leadId === 'c') return Promise.reject(refuse('daily_cap_reached'));
			if (leadId === 'd') return Promise.reject(refuse('lead_not_found'));
			return Promise.resolve({ id: leadId });
		});
		// a requested; b finished by Go; d no longer listed; c refused for the day; e not tried
		expect(out.map(settledLine)).toEqual([true, true, true, false, false]);
	});

	it('streams each line as it lands, so the cart is true after every line', async () => {
		const seen: string[] = [];
		await runCheckout(
			['a', 'b'],
			(l) => Promise.resolve({ id: l }),
			(o) => seen.push(o.leadId)
		);
		expect(seen).toEqual(['a', 'b']);
	});

	it('stops at the next line when told to; the lines not sent are marked stopped', async () => {
		const stop = new AbortController();
		const buy = vi.fn((leadId: string) => {
			if (leadId === 'b') stop.abort();
			return Promise.resolve({ id: leadId });
		});
		const out = await runCheckout(['a', 'b', 'c', 'd'], buy, undefined, stop.signal);
		expect(out.map((o) => o.kind)).toEqual(['requested', 'requested', 'stopped', 'stopped']);
		expect(buy).toHaveBeenCalledTimes(2);
		expect(out.map(settledLine)).toEqual([true, true, false, false]);
	});

	it('purchase_pending means the buy is going through: the line is requested, never a refusal', async () => {
		const out = await runCheckout(['a'], () => Promise.reject(refuse('purchase_pending')));
		expect(out[0]).toMatchObject({ kind: 'requested' });
		expect(settledLine(out[0]!)).toBe(true);
	});
});

describe('one command id per lead', () => {
	it('a retry after a lost answer carries the same id; a success drops it', async () => {
		const ids = createCommandIds();
		const sent: string[] = [];
		const lost = (_lead: string, commandId: string) => {
			sent.push(commandId);
			return Promise.reject(new ApiError(504));
		};
		await expect(sendPurchase('lead-1', ids, lost)).rejects.toBeInstanceOf(ApiError);
		await expect(sendPurchase('lead-1', ids, lost)).rejects.toBeInstanceOf(ApiError);
		expect(sent[0]).toBe(sent[1]);
		await sendPurchase('lead-1', ids, (_l, c) => {
			sent.push(c);
			return Promise.resolve({ id: 'p', purchase: null });
		});
		expect(sent[2]).toBe(sent[0]);
		await sendPurchase('lead-1', ids, (_l, c) => {
			sent.push(c);
			return Promise.resolve({ id: 'p', purchase: null });
		});
		expect(sent[3]).not.toBe(sent[0]);
	});

	it('another lead never reuses the id', async () => {
		const ids = createCommandIds();
		const seen: string[] = [];
		const ok = (_l: string, c: string) => {
			seen.push(c);
			return Promise.resolve({ id: 'p', purchase: null });
		};
		await sendPurchase('a', ids, ok);
		await sendPurchase('b', ids, ok);
		expect(seen[0]).not.toBe(seen[1]);
	});
});
