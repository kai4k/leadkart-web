/**
 * Go's one problem for an action stopped by a missing field (workbook importer): 422 `missing_field` with
 * `missing{kind, record_id, record_name, field, action}`, plus `errors{<path>: [missing_field]}` when it names a request
 * member. It replaces the per-field codes (`product_hsn_missing`, `customer_state_missing`, `company_gstin_missing`).
 * A caller matches the class, never the message.
 */
import { describe, expect, it } from 'vitest';
import {
	ApiError,
	describeError,
	MissingFieldError,
	ValidationError
} from '#lib/api/api-errors.ts';

const problem = (body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status: 422 }), body);

const MISSING = {
	kind: 'product',
	record_id: '00000000-0000-4000-8000-000000000001',
	record_name: 'NEMOCIN 500 INJ',
	field: 'hsn_code',
	action: 'quoting'
};

describe('422 missing_field', () => {
	it('is a MissingFieldError naming the record, the field and the action', () => {
		const e = problem({ error: 'missing_field', missing: MISSING });
		expect(e).toBeInstanceOf(MissingFieldError);
		expect((e as MissingFieldError).missing).toEqual(MISSING);
	});

	it('keeps the request member it names, so a form says it on the line', () => {
		const e = problem({
			error: 'missing_field',
			missing: MISSING,
			errors: { 'items[1].product_id': ['missing_field'] }
		});
		expect(e).toBeInstanceOf(ValidationError);
		expect((e as ValidationError).fields['items[1].product_id']).toBe('missing_field');
	});

	it('speaks fixed copy, never Go’s text', () => {
		const e = problem({ error: 'missing_field', missing: MISSING, message: 'add hsn_code to x' });
		expect(describeError(e)).not.toContain('hsn_code');
		expect(describeError(e)).toMatch(/missing/i);
	});

	it('a body without a usable `missing` is a plain validation refusal', () => {
		const e = problem({ error: 'missing_field', missing: { kind: 'product' } });
		expect(e).not.toBeInstanceOf(MissingFieldError);
		expect(e).toBeInstanceOf(ValidationError);
	});
});
