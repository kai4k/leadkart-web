import { describe, expect, it } from 'vitest';
import { balanceText } from '#lib/utils/balance-text.ts';

describe('balanceText', () => {
	it('says what is owed, what is in credit, or nothing', () => {
		expect(balanceText(4500_00)).toBe('Owes ₹4,500.00');
		expect(balanceText(-200_00)).toBe('In credit ₹200.00');
		expect(balanceText(0)).toBe('Owes nothing');
	});
});
