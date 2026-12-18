import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/errors.ts';
import { leftInCart, runCheckout } from '#lib/features/marketplace/checkout.ts';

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
		const buy = vi.fn((leadId: string) => {
			if (leadId === 'b') return Promise.reject(refuse('allowance_exhausted'));
			return Promise.resolve({ id: leadId });
		});
		const out = await runCheckout(['a', 'b', 'c', 'd'], buy);
		expect(out.map((o) => o.kind)).toEqual(['requested', 'refused', 'skipped', 'skipped']);
		expect(buy).toHaveBeenCalledTimes(2);
	});

	it('leaves in the cart what the buyer can still act on', async () => {
		const out = await runCheckout(['a', 'b', 'c', 'd'], (leadId) => {
			if (leadId === 'b') return Promise.reject(refuse('lead_sold_out'));
			if (leadId === 'c') return Promise.reject(refuse('daily_cap_reached'));
			return Promise.resolve({ id: leadId });
		});
		// a requested; b finished by Go; c refused for the day; d not tried
		expect(leftInCart(out)).toEqual(['c', 'd']);
	});

	it('streams each line as it lands', async () => {
		const seen: string[] = [];
		await runCheckout(
			['a', 'b'],
			(l) => Promise.resolve({ id: l }),
			(o) => seen.push(o.leadId)
		);
		expect(seen).toEqual(['a', 'b']);
	});
});
