import { beforeEach, describe, expect, it, vi } from 'vitest';

const { goto, pageMock } = vi.hoisted(() => ({
	goto: vi.fn(() => Promise.resolve()),
	pageMock: {
		url: new URL('https://x.test/payments/due/abc?status=overdue'),
		state: { pane: { key: 'payment', depth: 1 } } as Record<string, unknown>
	}
}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({ page: pageMock }));

import {
	openChequeHandoff,
	readChequeHandoff,
	withoutChequeHandoff
} from '#lib/utils/cheque-handoff.ts';

const LEAD = '00000000-0000-4000-8000-000000000001';
const ORDER = '00000000-0000-4000-8000-000000000002';
const handoff = {
	customer_lead_id: LEAD,
	customer_name: 'Sharma Medicos',
	order_id: ORDER,
	amount_paise: 5_000_000
};

describe('the cheque hand-off (RCV-I13): the customer, order and amount travel in page state, never the address', () => {
	beforeEach(() => goto.mockClear());

	it('from another page: navigates to a clean address with the hand-off in the state', () => {
		openChequeHandoff('/payments/due', handoff);
		const [url, opts] = goto.mock.calls[0] as unknown as [
			string,
			{ state: Record<string, unknown>; shallow?: boolean }
		];
		expect(url).toBe('/payments/due');
		expect(url).not.toContain('Sharma');
		expect(url).not.toContain(LEAD);
		expect(url).not.toContain('5000000');
		expect(opts.shallow).toBeUndefined();
		expect(opts.state.chequeHandoff).toEqual(handoff);
	});

	it('on the page it is already on: opens in place and keeps the open record', () => {
		openChequeHandoff('/payments/due/abc?status=overdue', handoff);
		const [url, opts] = goto.mock.calls[0] as unknown as [
			string,
			{ state: Record<string, unknown>; shallow?: boolean }
		];
		expect(url).toBe('/payments/due/abc?status=overdue');
		expect(opts.shallow).toBe(true);
		expect(opts.state.pane).toEqual({ key: 'payment', depth: 1 });
		expect(opts.state.chequeHandoff).toEqual(handoff);
	});

	it('reads what the state carries, and takes only its own key off again', () => {
		expect(readChequeHandoff({ chequeHandoff: handoff })).toEqual(handoff);
		expect(withoutChequeHandoff({ chequeHandoff: handoff, pane: { key: 'p', depth: 0 } })).toEqual({
			pane: { key: 'p', depth: 0 }
		});
	});

	it('opens nothing without a real customer, and drops a bad order or amount', () => {
		expect(readChequeHandoff({})).toBeNull();
		expect(
			readChequeHandoff({ chequeHandoff: { ...handoff, customer_lead_id: 'nope' } })
		).toBeNull();
		expect(
			readChequeHandoff({
				chequeHandoff: {
					customer_lead_id: LEAD,
					customer_name: 'B',
					order_id: 'x',
					amount_paise: -5
				}
			})
		).toEqual({
			customer_lead_id: LEAD,
			customer_name: 'B',
			order_id: undefined,
			amount_paise: undefined
		});
	});
});
