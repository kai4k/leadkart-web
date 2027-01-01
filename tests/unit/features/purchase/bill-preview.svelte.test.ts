/**
 * The supplier bill form's running totals: what is asked of Go (and when), which answer is shown, and what stays on
 * screen when Go refuses. The real query on a real client; only the gateway is a stand-in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { NetworkError, ValidationError } from '#lib/api/api-errors.ts';

const gw = vi.hoisted(() => ({ previewBill: vi.fn() }));
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));
vi.mock('#lib/features/purchase/api', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));

// the mutation's options as declared, to run its failure on the same client
const made = vi.hoisted(() => ({
	save: undefined as ResourceMutationOptions<unknown, unknown> | undefined
}));
vi.mock('#lib/api/mutations.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	createResourceMutation: (options: ResourceMutationOptions<unknown, unknown>) =>
		(made.save = options)
}));

import { resourceMutationOptions, type ResourceMutationOptions } from '#lib/api/mutations.ts';
import { postBillMutation } from '#lib/features/purchase/queries.ts';
import { createBillPreview } from '#lib/features/purchase/bill-preview.svelte.ts';
import type { BillPreviewBody } from '#lib/features/purchase/schemas.ts';

/** Every ask so far, each answered (or refused) when the test says so. */
let asks: Array<{
	body: BillPreviewBody;
	answer(total: number): void;
	refuse(): void;
	fail(): void;
}> = [];
let stop: (() => void) | undefined;

beforeEach(() => {
	vi.useFakeTimers();
	asks = [];
	gw.previewBill.mockReset().mockImplementation(
		(body: BillPreviewBody) =>
			new Promise((resolve, reject) => {
				asks.push({
					body,
					answer: (total) => resolve({ total_paise: total }),
					fail: () => reject(new NetworkError(new Error('offline'))),
					refuse: () =>
						reject(
							ValidationError.fromResponse(new Response(null, { status: 422 }), {
								error: 'invalid_bill'
							})
						)
				});
			})
	);
});
afterEach(() => {
	stop?.();
	vi.useRealTimers();
});

const body = (qty: number): BillPreviewBody => ({
	supplier_id: 's',
	lines: [{ grn_id: 'g', grn_line_no: 1, qty }]
});

function start() {
	const state = $state({ body: undefined as BillPreviewBody | undefined });
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	let preview!: ReturnType<typeof createBillPreview>;
	stop = $effect.root(() => {
		preview = createBillPreview(() => state.body, { client: () => client, delayMs: 400 });
	});
	flushSync();
	return {
		preview,
		client,
		async type(next: BillPreviewBody | undefined, wait = 400) {
			state.body = next;
			flushSync();
			await vi.advanceTimersByTimeAsync(wait);
			flushSync();
		}
	};
}
const settle = async () => {
	await vi.advanceTimersByTimeAsync(1);
	flushSync();
};

describe('createBillPreview', () => {
	it('asks once for a pause in the typing, and nothing while there is no line', async () => {
		const p = start();
		await p.type(undefined);
		await p.type(body(1), 100);
		await p.type(body(12), 100);
		await p.type(body(123));
		expect(asks.map((a) => a.body)).toEqual([body(123)]);
		expect(p.preview.amounts).toBeUndefined();
		expect(p.preview.stale).toBe(false);
	});

	it('an older answer that arrives late never replaces a newer one', async () => {
		const p = start();
		await p.type(body(1));
		await p.type(body(2));
		asks[1]!.answer(200);
		await settle();
		asks[0]!.answer(100);
		await settle();
		expect(p.preview.amounts).toMatchObject({ total_paise: 200 });
		expect(p.preview.stale).toBe(false);
	});

	it('keeps the last good totals, out of date, while typing and after a refusal', async () => {
		const p = start();
		await p.type(body(1));
		asks[0]!.answer(100);
		await settle();
		await p.type(body(2), 10);
		expect(p.preview.amounts).toMatchObject({ total_paise: 100 });
		expect(p.preview.stale).toBe(true);
		expect(p.preview.failure).toBeUndefined();
		await p.type(body(3));
		asks[1]!.refuse();
		await settle();
		expect(p.preview.amounts).toMatchObject({ total_paise: 100 });
		expect(p.preview.stale).toBe(true);
		expect(p.preview.failure).toBeInstanceOf(ValidationError);
	});

	it('says the failure of what is on the form, and asks again on retry', async () => {
		const p = start();
		await p.type(body(1));
		// the form reads it from the start; svelte-query only announces what somebody reads
		expect(p.preview.failure).toBeUndefined();
		asks[0]!.fail();
		await settle();
		expect(p.preview.failure).toBeInstanceOf(NetworkError);
		p.preview.retry();
		await settle();
		expect(asks).toHaveLength(2);
		asks[1]!.answer(100);
		await settle();
		expect(p.preview.failure).toBeUndefined();
		expect(p.preview.amounts).toMatchObject({ total_paise: 100 });
	});

	it('reads the figures again after a refused save', async () => {
		const p = start();
		await p.type(body(1));
		asks[0]!.answer(100);
		await settle();
		postBillMutation();
		const save = resourceMutationOptions(p.client, made.save!);
		void save.onError(new NetworkError(new Error('refused')), {});
		await settle();
		expect(asks).toHaveLength(2);
	});

	it('drops the totals when the lines are gone', async () => {
		const p = start();
		await p.type(body(1));
		asks[0]!.answer(100);
		await settle();
		await p.type(undefined, 0);
		expect(p.preview.amounts).toBeUndefined();
	});
});
