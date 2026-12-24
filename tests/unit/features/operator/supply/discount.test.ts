import { describe, expect, it } from 'vitest';
import { fake } from '../../../../support/fake/vitest.ts';
import { DiscountRuleDto } from '#lib/api/generated/contract/platform.ts';
import { editDiscountSchema } from '#lib/features/operator/supply/schemas.ts';
import { editDiscountBody, editDiscountValues } from '#lib/features/operator/supply/view-models.ts';

describe('the volume discount form', () => {
	it('reads basis points as percentages and writes them back', () => {
		const rule = fake(DiscountRuleDto, { per_share_bps: 525, cap_bps: 3000 });
		const values = { ...editDiscountValues(rule), reason: ' pilot ' };
		expect(values.per_share).toBe('5.25');
		expect(editDiscountBody(values)).toEqual({
			per_share_bps: 525,
			cap_bps: 3000,
			reason: 'pilot'
		});
	});

	it.each(['', '51', '-1', '5.255', 'x'])('refuses %j', (per_share) => {
		expect(editDiscountSchema.safeParse({ per_share, cap: '30', reason: 'r' }).success).toBe(false);
	});
});
