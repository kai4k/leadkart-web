import { describe, expect, it } from 'vitest';
import { invoiceCredit } from '#lib/utils/invoice-credit.ts';

describe('invoiceCredit: what an invoice holds beyond its bill', () => {
	it('is the negative balance, and nothing when the invoice owes or is square', () => {
		expect(invoiceCredit({ outstanding_paise: -25_000 })).toBe(25_000);
		expect(invoiceCredit({ outstanding_paise: 0 })).toBe(0);
		expect(invoiceCredit({ outstanding_paise: 70_000 })).toBe(0);
		expect(invoiceCredit(undefined)).toBe(0);
	});
});
