/** `onLines`: Go's refusal of a line of a list, said on the line the person typed it on. */
import { describe, expect, it } from 'vitest';
import { ApiError, ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { onLines } from '#lib/api/on-field.ts';

const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

describe('onLines', () => {
	it('a 409 line refusal is a field error, with the sent index mapped back to the form line', () => {
		const e = refused(409, {
			error: 'exceeds_outstanding',
			errors: { 'applications[1].amount_paise': ['exceeds_outstanding'] }
		});
		expect(e).toBeInstanceOf(ConflictError);
		const out = onLines(e, 'applications', (i) => [2, 5][i]) as ValidationError;
		expect(out).toBeInstanceOf(ValidationError);
		expect(out.fields).toEqual({
			applications: 'exceeds_outstanding',
			'applications.5': 'exceeds_outstanding'
		});
		expect(out.code).toBe('exceeds_outstanding');
		expect(out.status).toBe(409);
	});

	it('a 422 keeps its status and code, and a refusal on target_id marks the line too', () => {
		const e = refused(422, {
			error: 'target_not_open',
			errors: { 'applications[0].target_id': ['target_not_open'] }
		});
		const out = onLines(e, 'applications') as ValidationError;
		expect(out.fields).toEqual({
			applications: 'target_not_open',
			'applications.0': 'target_not_open'
		});
		expect(out.status).toBe(422);
		expect(out.code).toBe('target_not_open');
	});

	it('a 409 that names no line is returned as it is', () => {
		const e = refused(409, { error: 'already_reversed' });
		expect(onLines(e, 'applications')).toBe(e);
	});
});
