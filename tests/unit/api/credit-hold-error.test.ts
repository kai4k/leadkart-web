import type { ApiErrorBody } from '#lib/api/api-errors.ts';
import { describe, expect, it } from 'vitest';
import { ApiError, ConflictError } from '../../../src/lib/api/api-errors';
import { ChequeInHandDto } from '../../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../../support/fake/vitest.ts';
import { creditReasonLine } from '../../../src/lib/features/orders/credit-copy';

const answer = (body: ApiErrorBody, status = 409) =>
	ApiError.fromResponse(new Response(null, { status }), body);

describe('409 credit_hold', () => {
	it('carries why the confirm stopped and the position judged', () => {
		const err = answer({
			error: 'credit_hold',
			reasons: ['over_limit', 'overdue'],
			exposure_paise: 150_000,
			limit_paise: 100_000
		});
		expect(err).toBeInstanceOf(ConflictError);
		expect((err as ConflictError).creditHold).toEqual({
			reasons: ['over_limit', 'overdue'],
			exposurePaise: 150_000,
			limitPaise: 100_000,
			creditToApplyPaise: 0
		});
	});

	it('drops reasons it does not know, and a hold with none is not a hold it can show', () => {
		expect((answer({ error: 'credit_hold', reasons: ['bogus'] }) as ConflictError).creditHold).toBe(
			undefined
		);
		// @ts-expect-error a reason that is not a string: the reader must drop it
		const partial = answer({ error: 'credit_hold', reasons: ['on_hold', 7] }) as ConflictError;
		expect(partial.creditHold?.reasons).toEqual(['on_hold']);
		expect(partial.creditHold?.exposurePaise).toBe(0);
	});

	it('is only read for that code', () => {
		expect(
			(answer({ error: 'duplicate_phone', reasons: ['on_hold'] }) as ConflictError).creditHold
		).toBe(undefined);
	});
});

describe('the words of a credit hold', () => {
	it('reads the reasons as one sentence', () => {
		expect(creditReasonLine(['over_limit', 'overdue', 'on_hold'])).toBe(
			'Over the credit limit, has an invoice overdue, on a manual hold'
		);
	});
});

describe('the credit hold after apply credit', () => {
	it('keeps a negative exposure (a customer in credit) and the credit to apply it already counts', () => {
		const err = answer({
			error: 'credit_hold',
			reasons: ['on_hold'],
			exposure_paise: -500,
			limit_paise: 100_000,
			credit_to_apply_paise: 900
		}) as ConflictError;
		expect(err.creditHold).toMatchObject({ exposurePaise: -500, creditToApplyPaise: 900 });
	});
});

describe('409 order_has_cheques_in_hand', () => {
	const held = fake(ChequeInHandDto, {
		id: '00000000-0000-4000-8000-000000000001',
		number: '004512',
		amount_paise: 5_000_000,
		status: 'in_hand'
	});
	it('lists the cheques still with the company', () => {
		const err = answer({
			error: 'order_has_cheques_in_hand',
			cheques: [
				held,
				{ ...held, status: 'bogus' },
				{ ...held, id: 'not-a-uuid' },
				{ ...held, status: 'deposited', number: '' }
			]
		}) as ConflictError;
		expect(err.chequesInHand).toEqual([
			{ id: held.id, number: '004512', amountPaise: 5_000_000, status: 'in_hand' }
		]);
	});

	it('is only read for that code', () => {
		const err = answer({ error: 'duplicate_phone', cheques: [held] }) as ConflictError;
		expect(err.chequesInHand).toBeUndefined();
	});
});
