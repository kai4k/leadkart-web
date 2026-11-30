import { describe, expect, it } from 'vitest';
import { ApiError, ConflictError } from '../../../src/lib/api/errors';
import { creditReasonLine } from '../../../src/lib/features/orders/credit-copy';

const answer = (body: unknown, status = 409) =>
	ApiError.fromResponse(new Response(null, { status }), body as never);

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
			limitPaise: 100_000
		});
	});

	it('drops reasons it does not know, and a hold with none is not a hold it can show', () => {
		expect((answer({ error: 'credit_hold', reasons: ['bogus'] }) as ConflictError).creditHold).toBe(
			undefined
		);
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
