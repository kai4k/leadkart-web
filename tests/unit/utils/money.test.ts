import { describe, expect, it } from 'vitest';
import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

describe('money: rupees a person types, paise Go stores', () => {
	it('whole paise without float drift', () => {
		expect(rupeesToPaise(12.5)).toBe(1250);
		expect(rupeesToPaise(0.29)).toBe(29); // 0.29 * 100 is 28.999999999999996
		expect(rupeesToPaise(0)).toBe(0);
	});

	it('paise back to rupees', () => {
		expect(paiseToRupees(1250)).toBe(12.5);
		expect(paiseToRupees(5)).toBe(0.05);
	});
});
