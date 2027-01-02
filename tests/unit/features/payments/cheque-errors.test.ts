import {
	type ApiErrorBody,
	ApiError,
	ConflictError,
	describeError,
	ValidationError
} from '#lib/api/api-errors.ts';
import { describe, expect, it } from 'vitest';
import { codeCopy } from '#lib/api/code-copy.ts';
import { onField } from '#lib/api/on-field.ts';
import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';

const answer = (status: number, body: ApiErrorBody) =>
	ApiError.fromResponse(new Response(null, { status }), body);

describe('the cheque register error copy (RCV-I2, I3, I4, I6, I13)', () => {
	it('has the words for each code', () => {
		expect(codeCopy('cheque_allocation_fixed')).toContain('cleared');
		expect(codeCopy('bounce_charge_needs_order')).toContain('Pick the order');
		expect(codeCopy('invalid_date')).toContain('after today');
		expect(codeCopy('cheque_payment_use_register')).toContain('cheque register');
		expect(codeCopy('credit_override_denied')).toContain('credit override');
		expect(codeCopy('credit_terms_need_manage')).toContain('credit manager');
	});

	it('names the draft slip a cheque is on, in the error and in the toast line', () => {
		const err = answer(409, { error: 'cheque_on_open_slip', slip_number: 'DS-0007' });
		expect(err).toBeInstanceOf(ConflictError);
		expect(err.message).toContain('DS-0007');
		expect(describeError(err)).toContain('DS-0007');
		expect(describeError(err)).not.toContain('{slip}');
	});

	it('says nothing of a slip when the body has none', () => {
		expect(answer(409, { error: 'version_conflict' }).copyValues).toBeUndefined();
	});
});

describe('onField: a coded refusal lands on the field it is about', () => {
	it('wraps a coded 422 as a field error carrying the catalogue key, and keeps the code for the banner', () => {
		const err = answer(422, { error: 'bounce_charge_needs_order' });
		const out = onField(err, { bounce_charge_needs_order: 'charged_order_id' });
		expect(out).toBeInstanceOf(ValidationError);
		expect((out as ValidationError).fields).toEqual({
			charged_order_id: 'form.errors.bounceChargeNeedsOrder'
		});
		expect((out as ValidationError).code).toBe('bounce_charge_needs_order');
		expect(fieldErrorCopy('form.errors.bounceChargeNeedsOrder')).toContain('Pick the order');
	});

	it('wraps a 403 too (credit terms need the credit manager)', () => {
		const out = onField(answer(403, { error: 'credit_terms_need_manage' }), {
			credit_terms_need_manage: 'credit_terms_days'
		});
		expect((out as ValidationError).fields.credit_terms_days).toBe(
			'form.errors.creditTermsNeedManage'
		);
		expect(fieldErrorCopy('form.errors.creditTermsNeedManage')).toContain('credit manager');
	});

	it('has a form line for every code a cheque form puts on a field', () => {
		for (const key of [
			'invalidDate',
			'chequeDuplicate',
			'bounceChargeNeedsOrder',
			'chequePaymentUseRegister',
			'creditTermsNeedManage',
			'allocationOver',
			'chequeSetRunsOut'
		]) {
			expect(fieldErrorCopy(`form.errors.${key}`), key).not.toBe(fieldErrorCopy('nope'));
		}
	});

	it('passes anything else through unchanged', () => {
		const other = answer(422, { error: 'something_else' });
		expect(onField(other, { invalid_date: 'received_on' })).toBe(other);
		const plain = new Error('x');
		expect(onField(plain, { invalid_date: 'received_on' })).toBe(plain);
		const withFields = answer(422, { error: 'invalid_date', errors: { on: ['bad'] } });
		expect(onField(withFields, { invalid_date: 'received_on' })).toBe(withFields);
		expect(onField(answer(422, { error: 'toString' }), {})).toBeInstanceOf(ValidationError);
	});
});
