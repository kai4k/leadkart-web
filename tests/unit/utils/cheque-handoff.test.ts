import { describe, expect, it } from 'vitest';
import {
	chequeHandoffHref,
	readChequeHandoff,
	withoutChequeHandoff
} from '#lib/utils/cheque-handoff.ts';

const LEAD = '00000000-0000-4000-8000-000000000001';
const ORDER = '00000000-0000-4000-8000-000000000002';

describe('the cheque hand-off (RCV-I13)', () => {
	it('round-trips the customer, the order and the amount through the address', () => {
		const href = chequeHandoffHref('/payments/due', {
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			order_id: ORDER,
			amount_paise: 5_000_000
		});
		expect(href.startsWith('/payments/due?')).toBe(true);
		expect(readChequeHandoff(new URL(href, 'https://x.test').searchParams)).toEqual({
			customer_lead_id: LEAD,
			customer_name: 'Sharma Medicos',
			order_id: ORDER,
			amount_paise: 5_000_000
		});
	});

	it('keeps the filters already in the address, and takes only its own keys off again', () => {
		const href = chequeHandoffHref('/payments/due/abc?status=overdue', {
			customer_lead_id: LEAD,
			customer_name: 'A'
		});
		expect(href).toContain('status=overdue');
		const search = href.slice(href.indexOf('?'));
		expect(withoutChequeHandoff(search)).toBe('?status=overdue');
		expect(withoutChequeHandoff('?cheque_for=x')).toBe('');
	});

	it('opens nothing for an address that is not a real customer, and drops a bad order or amount', () => {
		expect(readChequeHandoff(new URLSearchParams('cheque_for=nope'))).toBeNull();
		expect(readChequeHandoff(new URLSearchParams(''))).toBeNull();
		expect(
			readChequeHandoff(
				new URLSearchParams(`cheque_for=${LEAD}&cheque_order=x&cheque_amount=-5&cheque_name=B`)
			)
		).toEqual({
			customer_lead_id: LEAD,
			customer_name: 'B',
			order_id: undefined,
			amount_paise: undefined
		});
	});
});
