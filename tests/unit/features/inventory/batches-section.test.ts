/**
 * A medicine's batches (Task 14): a batch an import left incomplete is marked "Missing details", and its row offers
 * "Fill in missing details" to a stock manager, which opens the fill sheet for that batch. A complete batch, or a
 * reader, is offered no fill.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema, type Batch } from '#lib/features/inventory/schemas.ts';
import { batch, product } from './inventory-record-factories';

const h = vi.hoisted(() => ({ batches: [] as unknown[] }));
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
	batchLedger: () => list()
}));
vi.mock('#lib/components/data/RowActionsMenu.svelte', async () => ({
	default: (await import('../../stubs/CaptureRowActions.svelte')).default
}));
vi.mock('#lib/features/inventory/components/FillBatchSheet.svelte', async () => ({
	default: (await import('../../stubs/CaptureFillBatch.svelte')).default
}));
for (const c of ['MoveStockDialog', 'LedgerTable'])
	vi.doMock(`#lib/features/inventory/components/${c}.svelte`, async () => ({
		default: (await import('../../stubs/Empty.svelte')).default
	}));

const { default: BatchesSection } =
	await import('#lib/features/inventory/components/BatchesSection.svelte');

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const gap = batchSchema.parse(
	batch({
		batch_number: 'GAP-1',
		mrp_paise: null,
		missing_fields: [{ field: 'mrp', blocks: ['invoicing'] }]
	})
);
const whole = batchSchema.parse(
	batch({ id: '00000000-0000-4000-8000-000000000a02', batch_number: 'OK-2', missing_fields: [] })
);

function render(batches: Batch[], canManage: boolean) {
	h.batches = batches;
	component = mount(BatchesSection, {
		target: document.body.appendChild(document.createElement('div')),
		props: { product: product(), mode: 'fefo', canManage, canBlock: false, canUnblock: false }
	});
	flushSync();
}
const rowOf = (number: string) =>
	[...document.querySelectorAll('tr')].find((tr) => tr.textContent?.includes(number));
const fillOf = (number: string) =>
	document.querySelector<HTMLButtonElement>(`[data-row="batch ${number}"][data-action="fill"]`);

describe('a batch an import left incomplete', () => {
	it('is marked "Missing details"; a complete one is not', () => {
		render([gap, whole], false);
		expect(rowOf('GAP-1')?.textContent).toContain('Missing details');
		expect(rowOf('OK-2')?.textContent).not.toContain('Missing details');
	});

	it('offers a stock manager "Fill in missing details" on that batch alone, and it opens the sheet for it', () => {
		render([gap, whole], true);
		expect(fillOf('OK-2')).toBeNull();
		const fill = fillOf('GAP-1')!;
		expect(fill.textContent).toBe('Fill in missing details');
		fill.click();
		flushSync();
		const sheet = document.querySelector<HTMLElement>('[data-testid="fill-batch"]')!;
		expect(sheet.dataset.batch).toBe('GAP-1');
		expect(sheet.dataset.open).toBe('true');
	});

	it('offers no fill to a reader', () => {
		render([gap], false);
		expect(fillOf('GAP-1')).toBeNull();
	});
});
