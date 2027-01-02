/**
 * Blocking (recalling) a batch (PBI-95): `POST /inventory/batches/{batchId}/block` and `/unblock`, each under its own
 * permission, with a reason. A blocked batch says so, with why, and is not offered a release from quarantine.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema, type Batch } from '#lib/features/inventory/schemas.ts';
import { batchStatus, movementOptions } from '#lib/features/inventory/view-models.ts';
import { until } from '../../helpers/wait.ts';
import { batch, product } from './inventory-record-factories';

const h = vi.hoisted(() => ({ batches: [] as unknown[], sent: [] as unknown[] }));
const list = vi.hoisted(() => () => ({
	items: [],
	state: 'empty',
	hasNextPage: false,
	isFetchingNextPage: false,
	truncated: false,
	query: { isPending: false, isError: false, error: null, refetch: () => {} },
	sentinelRef: null,
	rootRef: null,
	loadMore: () => {}
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	fefoBatchesQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		data: h.batches,
		refetch: () => {}
	}),
	batchesList: () => list(),
	batchLedger: () => list(),
	blockBatchMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutateAsync: (v: unknown) => {
			h.sent.push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	})
}));
vi.mock('#lib/components/data/RowActionsMenu.svelte', async () => ({
	default: (await import('../../stubs/CaptureRowActions.svelte')).default
}));
for (const c of ['MoveStockDialog', 'LedgerTable', 'FillBatchSheet', 'CorrectBatchSheet'])
	vi.doMock(`#lib/features/inventory/components/${c}.svelte`, async () => ({
		default: (await import('../../stubs/Empty.svelte')).default
	}));

const { default: BatchesSection } =
	await import('#lib/features/inventory/components/BatchesSection.svelte');

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.sent.length = 0;
});

const free = batchSchema.parse(batch({ batch_number: 'OK-1' }));
const held = batchSchema.parse(
	batch({
		id: '00000000-0000-4000-8000-000000000b02',
		batch_number: 'BAD-2',
		blocked: true,
		block_reason: 'Maker recall',
		sellable: false,
		quantity_on_hand: 10,
		quantity_quarantined: 4
	})
);

function render(batches: Batch[], canBlock: boolean, canUnblock: boolean) {
	h.batches = batches;
	component = mount(BatchesSection, {
		target: document.body.appendChild(document.createElement('div')),
		props: { product: product(), mode: 'fefo', canManage: false, canBlock, canUnblock }
	});
	flushSync();
}
const action = (number: string, id: string) =>
	document.querySelector<HTMLButtonElement>(`[data-row="batch ${number}"][data-action="${id}"]`);

async function send(number: string, id: string, reason: string) {
	action(number, id)!.click();
	flushSync();
	const field = document.querySelector<HTMLTextAreaElement>('[name="reason"]')!;
	field.value = reason;
	field.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
	document.querySelector<HTMLFormElement>('#batch-block-form')!.requestSubmit();
	await until(() => expect(h.sent).toHaveLength(1));
	return h.sent[0] as Record<string, unknown>;
}

describe('a blocked batch', () => {
	it('is marked, with why, and gets no release from quarantine', () => {
		expect(batchStatus(held, new Date())).toEqual({ label: 'Blocked', variant: 'danger' });
		expect(movementOptions(held).map((o) => o.value)).not.toContain('release_quarantine');
		render([free, held], false, false);
		const row = [...document.querySelectorAll('tr')].find((tr) =>
			tr.textContent?.includes('BAD-2')
		);
		expect(row?.textContent).toContain('Blocked');
		expect(row?.textContent).toContain('Maker recall');
	});

	it('block and unblock are each offered only with their own permission', () => {
		render([free, held], false, false);
		expect(action('OK-1', 'block')).toBeNull();
		expect(action('BAD-2', 'unblock')).toBeNull();
		unmount(component!);
		document.body.innerHTML = '';
		render([free, held], true, false);
		expect(action('OK-1', 'block')?.textContent).toBe('Block (recall)');
		expect(action('BAD-2', 'block')).toBeNull();
		expect(action('BAD-2', 'unblock')).toBeNull();
		unmount(component!);
		document.body.innerHTML = '';
		render([free, held], false, true);
		expect(action('OK-1', 'block')).toBeNull();
		expect(action('BAD-2', 'unblock')?.textContent).toBe('Unblock');
	});

	it('blocking sends the reason', async () => {
		render([free], true, true);
		const sent = await send('OK-1', 'block', 'Maker recall');
		expect(sent).toMatchObject({
			productId: free.product_id,
			batchId: free.id,
			change: 'block',
			reason: 'Maker recall'
		});
		expect(sent.commandId).toBeTruthy();
	});

	it('unblocking sends the reason', async () => {
		render([held], true, true);
		expect(await send('BAD-2', 'unblock', 'Cleared by maker')).toMatchObject({
			batchId: held.id,
			change: 'unblock',
			reason: 'Cleared by maker'
		});
	});
});
