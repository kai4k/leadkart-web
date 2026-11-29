import { describe, expect, it } from 'vitest';
import { bpsToPercent, paiseToRupees, percentToBps, rupeesToPaise } from '#lib/utils/money.ts';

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

describe('rates: percent a person types, basis points Go stores', () => {
	it('whole basis points without float drift', () => {
		expect(percentToBps(25)).toBe(2500);
		expect(percentToBps(20.5)).toBe(2050);
		expect(percentToBps(0.29)).toBe(29);
	});
	it('basis points back to percent', () => {
		expect(bpsToPercent(2050)).toBe(20.5);
		expect(bpsToPercent(10_000)).toBe(100);
	});
});
