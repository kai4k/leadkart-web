/** Settling money against open bills: Go's lines from what was typed, and Go's refusal of a line back onto the form's. */
import { describe, expect, it } from 'vitest';
import { ApiError, type ValidationError } from '#lib/api/api-errors.ts';
import { settlementRefusal } from '#lib/features/credit/settlement-refusal.ts';
import { toApplications, type SettlementLine } from '#lib/utils/bill-application-lines.ts';

const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

const lines: SettlementLine[] = [
	{ kind: 'bill', id: 'a', amount_rupees: 0 },
	{ kind: 'bill', id: 'b', amount_rupees: 100 },
	{ kind: 'opening', id: 'c', amount_rupees: 0 },
	{ kind: 'opening', id: 'd', amount_rupees: 250.5 }
];

describe('toApplications', () => {
	it('sends only the lines above 0, in order, in paise, an opening as an opening', () => {
		expect(toApplications(lines)).toEqual([
			{ target_kind: 'bill', target_id: 'b', amount_paise: 10_000 },
			{ target_kind: 'opening', target_id: 'd', amount_paise: 25_050 }
		]);
	});
});

describe('settlementRefusal', () => {
	it('maps Go’s index (of the lines sent) back to the form’s line', () => {
		// lines [0, 100, 0, 250]: Go saw two lines, and refused the second: it is the form's fourth
		const out = settlementRefusal(
			refused(409, {
				error: 'exceeds_outstanding',
				errors: { 'applications[1].amount_paise': ['exceeds_outstanding'] }
			}),
			lines,
			'applications'
		) as ValidationError;
		expect(out.fields['applications.3']).toBe('exceeds_outstanding');
		expect(out.fields['applications.1']).toBeUndefined();
		expect(out.fields.applications).toBe('exceeds_outstanding');
	});

	it('a refusal on target_id marks the line too', () => {
		const out = settlementRefusal(
			refused(422, {
				error: 'target_not_open',
				errors: { 'applications[0].target_id': ['target_not_open'] }
			}),
			lines,
			'applications'
		) as ValidationError;
		expect(out.fields['applications.1']).toBe('target_not_open');
		expect(out.status).toBe(422);
	});

	it('keeps the keys under the form’s own field name', () => {
		const out = settlementRefusal(
			refused(409, {
				error: 'exceeds_outstanding',
				errors: { 'applications[1].amount_paise': ['exceeds_outstanding'] }
			}),
			lines,
			'bills'
		) as ValidationError;
		expect(Object.keys(out.fields).sort()).toEqual(['bills', 'bills.3']);
	});

	it('an error that names no line is returned as it is', () => {
		const e = refused(409, { error: 'exceeds_credit' });
		expect(settlementRefusal(e, lines, 'applications')).toBe(e);
	});
});
