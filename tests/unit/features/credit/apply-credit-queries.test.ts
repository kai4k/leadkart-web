/**
 * Applying and undoing credit (a write that answers its source in one of three shapes): the side's whole root is read
 * again, the toast says how much was set against how many bills, and a refusal that says the credit or a bill moved reads
 * the figures again too.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { ApplicationLineDto } from '#lib/api/generated/index.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { ApiError, ValidationError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast }));
const gw = vi.hoisted(() => ({ applyCredit: vi.fn(), reverseApplication: vi.fn() }));
vi.mock('#lib/features/credit/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));
vi.mock('#lib/features/credit/api', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));

import { applyCreditMutation, reverseApplicationMutation } from '#lib/features/credit/queries.ts';

const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});
const run = (m: unknown, vars: unknown) =>
	(m as MutationObserver<unknown, Error, never>).mutate(vars as never);

const req = () => ({
	party_id: 'p',
	source_kind: 'payment',
	source_id: 's',
	applications: [
		fake(ApplicationLineDto, {
			target_kind: 'invoice',
			target_id: '00000000-0000-4000-8000-00000000000a',
			amount_paise: 30_000
		}),
		fake(ApplicationLineDto, {
			target_kind: 'opening',
			target_id: '00000000-0000-4000-8000-00000000000b',
			amount_paise: 10_000
		})
	]
});

describe('apply credit', () => {
	it('sends the body with its command id, reads the side again and says how much went against how many bills', async () => {
		gw.applyCredit.mockResolvedValue(undefined);
		const body = req();
		await run(applyCreditMutation('supplier'), { req: body, commandId: 'c1' });
		expect(gw.applyCredit).toHaveBeenCalledWith('supplier', body, 'c1');
		expect(invalidated).toEqual([['purchase'], ['home']]);
		expect(toast.success).toHaveBeenCalledWith('₹400.00 set against 2 bills', undefined);
	});

	it('a customer’s credit reads payments, orders and Home again', async () => {
		gw.applyCredit.mockResolvedValue(undefined);
		await run(applyCreditMutation('customer'), { req: req(), commandId: 'c1' });
		expect(invalidated).toEqual([['payments'], ['orders'], ['home']]);
	});

	it('a refusal that says something moved reads the figures again; a mistake of the form does not', async () => {
		gw.applyCredit.mockRejectedValue(refused(409, { error: 'source_not_credit' }));
		await run(applyCreditMutation('supplier'), { req: req(), commandId: 'c1' }).catch(() => {});
		expect(invalidated).toEqual([['purchase'], ['home']]);
		invalidated.length = 0;
		gw.applyCredit.mockRejectedValue(new ValidationError({ applications: 'x' }, 422));
		await run(applyCreditMutation('supplier'), { req: req(), commandId: 'c2' }).catch(() => {});
		expect(invalidated).toEqual([]);
	});
});

describe('undo an application', () => {
	it('sends the reason and reads the side again', async () => {
		gw.reverseApplication.mockResolvedValue(undefined);
		await run(reverseApplicationMutation('supplier'), {
			id: 'x',
			reason: 'wrong bill',
			commandId: 'c3'
		});
		expect(gw.reverseApplication).toHaveBeenCalledWith('supplier', 'x', 'wrong bill', 'c3');
		expect(invalidated).toEqual([['purchase'], ['home']]);
		expect(toast.success).toHaveBeenCalledWith('Undone', undefined);
	});

	it('already_reversed reads the figures again', async () => {
		gw.reverseApplication.mockRejectedValue(refused(409, { error: 'already_reversed' }));
		await run(reverseApplicationMutation('supplier'), { id: 'x', reason: 'again' }).catch(() => {});
		expect(invalidated).toEqual([['purchase'], ['home']]);
	});
});
