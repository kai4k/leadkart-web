/**
 * Changing a batch's stock: a batch an import landed without its opening stock (a fraction, lane LN) quotes what the
 * file said, so the count taken in is the counted one; any change counts the stock in and clears the gap (Go).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema } from '#lib/features/inventory/schemas.ts';
import { batch } from './inventory-record-factories';

const h = vi.hoisted(() => ({ error: null as unknown }));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	allBatchesQuery: () => ({ data: undefined }),
	logMovementMutation: () => ({
		isPending: false,
		get isError() {
			return h.error !== null;
		},
		get error() {
			return h.error;
		},
		mutate: () => {},
		mutateAsync: () => Promise.resolve(null),
		reset: () => {}
	}),
	requestStockChangeMutation: () => ({ error: null, reset: () => {} })
}));

const { default: MoveStockDialog } =
	await import('#lib/features/inventory/components/MoveStockDialog.svelte');

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
afterEach(() => {
	h.error = null;
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const pending = () => document.querySelector('[data-testid="opening-stock-pending"]');

function render(overrides: Record<string, unknown>) {
	component = mount(MoveStockDialog, {
		target: document.body.appendChild(document.createElement('div')),
		props: { open: true, onOpenChange: () => {}, batch: batchSchema.parse(batch(overrides)) }
	});
	flushSync();
}

describe('the stock change dialog', () => {
	it('quotes the opening stock the file had, while the batch waits to be counted in', () => {
		render({
			opening_stock_pending: '2.5',
			missing_fields: [{ field: 'opening_stock', blocks: [] }]
		});
		expect(pending()?.textContent).toContain('The file said 2.5');
	});

	it('quotes nothing for a batch whose stock was counted', () => {
		render({ opening_stock_pending: null, missing_fields: [] });
		expect(pending()).toBeNull();
	});
});

describe('a stock change Go refuses for a missing field', () => {
	it('names the batch and what to fill (422 missing_field)', async () => {
		const { ApiError } = await import('#lib/api/api-errors.ts');
		h.error = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'missing_field',
			missing: {
				kind: 'batch',
				record_id: '00000000-0000-4000-8000-000000000002',
				record_name: 'B7',
				field: 'batch_number',
				action: 'selling'
			}
		});
		render({ batch_number: null, source_key: 'B7' });
		expect(document.querySelector('[data-testid="missing-field"]')?.textContent).toContain('B7');
	});
});

describe('a change of the count needs a second person', () => {
	it('stock in is asked for, not saved', () => {
		render({});
		expect(document.body.textContent).toContain('Ask for approval');
		expect(document.body.textContent).not.toContain('Save change');
	});

	it('the button asks for approval, and no reference is taken', () => {
		// expired, all of it held: writing it off is the first thing offered
		render({
			past_printed_expiry: true,
			quantity_available: 0,
			quantity_quarantined: 10
		});
		expect(document.body.textContent).toContain('Ask for approval');
		expect(document.body.textContent).not.toContain('Save change');
		expect(document.querySelector('[name="source_reference"]')).toBeNull();
	});
});
