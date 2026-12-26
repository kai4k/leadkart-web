import { describe, expect, it } from 'vitest';
import { lineOutcomes, settledLine } from '#lib/features/marketplace/checkout.ts';
import { CheckoutLineDto } from '#lib/api/generated/openapi-zod.ts';
import { fake, type Overrides } from '../../../support/fake/vitest.ts';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [A, B, C, D, E, F, P] = [id(1), id(2), id(3), id(4), id(5), id(6), id(7)];
const fakeLine = (line: Overrides<typeof CheckoutLineDto>) => fake(CheckoutLineDto, line);

describe('the outcomes of a checkout answer', () => {
	it('one outcome per line in order: requested with its purchase, refused with a sentence', () => {
		const out = lineOutcomes([
			fakeLine({ lead_id: A, result: 'requested', purchase_id: P }),
			fakeLine({ lead_id: B, result: 'lead_sold_out' }),
			fakeLine({ lead_id: C, result: 'daily_cap_reached' })
		]);
		expect(out[0]).toEqual({ leadId: A, kind: 'requested', purchaseId: P });
		expect(out[1]).toMatchObject({ leadId: B, kind: 'refused', code: 'lead_sold_out' });
		expect(out[2]).toMatchObject({ kind: 'refused', code: 'daily_cap_reached' });
		for (const o of out.slice(1)) expect(o.kind === 'refused' && o.text).toBeTruthy();
	});

	it('purchase_pending means the buy is going through: requested, never a refusal', () => {
		const [o] = lineOutcomes([fakeLine({ lead_id: A, result: 'purchase_pending' })]);
		expect(o).toMatchObject({ kind: 'requested' });
	});

	// a retry with another assignee is answered `purchase_pending`: the line must not read as this press's request
	it('a line an earlier request already holds is marked so; one requested now is not', () => {
		const [pending, now] = lineOutcomes([
			fakeLine({ lead_id: A, result: 'purchase_pending' }),
			fakeLine({ lead_id: B, result: 'requested', purchase_id: P })
		]);
		expect(pending).toMatchObject({ earlier: true });
		expect(now).not.toHaveProperty('earlier');
	});

	it('a line Go answered for good leaves the cart; a refusal for today stays', () => {
		const out = lineOutcomes([
			fakeLine({ lead_id: A, result: 'requested', purchase_id: P }),
			fakeLine({ lead_id: B, result: 'lead_sold_out' }),
			fakeLine({ lead_id: C, result: 'already_owned' }),
			fakeLine({ lead_id: D, result: 'lead_not_found' }),
			fakeLine({ lead_id: E, result: 'allowance_exhausted' }),
			fakeLine({ lead_id: F, result: 'daily_cap_reached' })
		]);
		expect(out.map(settledLine)).toEqual([true, true, true, true, false, false]);
	});
});
