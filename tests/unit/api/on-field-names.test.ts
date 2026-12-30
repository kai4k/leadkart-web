/** A field Go names by its own word is said again under the form's name, with the code it had. */
import { describe, expect, it } from 'vitest';
import { ApiError, ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { onFieldNames } from '#lib/api/on-field.ts';

const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

describe('onFieldNames', () => {
	it('renames the named fields and keeps the others, the status and the code', () => {
		const err = refused(422, {
			error: 'validation_failed',
			errors: { paid_on: ['before_money'], reference: ['payment_duplicate_reference'] }
		});
		const out = onFieldNames(err, { paid_on: 'refunded_on' });
		expect(out).toBeInstanceOf(ValidationError);
		expect((out as ValidationError).fields).toEqual({
			refunded_on: 'before_money',
			reference: 'payment_duplicate_reference'
		});
		expect((out as ValidationError).code).toBe('validation_failed');
		expect((out as ValidationError).status).toBe(422);
	});

	it('passes through what names none of them, and what is not a field refusal', () => {
		const other = refused(422, { error: 'validation_failed', errors: { notes: ['too_long'] } });
		expect(onFieldNames(other, { paid_on: 'refunded_on' })).toBe(other);
		const conflict = refused(409, { error: 'order_settling' });
		expect(conflict).toBeInstanceOf(ConflictError);
		expect(onFieldNames(conflict, { paid_on: 'refunded_on' })).toBe(conflict);
		const lost = new Error('lost');
		expect(onFieldNames(lost, { paid_on: 'refunded_on' })).toBe(lost);
	});
});
