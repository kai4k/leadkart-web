/**
 * Filling a batch an import left incomplete (Task 14, `PATCH /inventory/batches/{batchId}`): the sheet names the gaps
 * and what they block, and asks only for what the batch is missing (Go's fill-only `FillBatchRequest`).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema } from '#lib/features/inventory/schemas.ts';
import { until } from '../../helpers/wait.ts';
import { batch } from './inventory-record-factories';

const sent = vi.hoisted(() => [] as unknown[]);

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	fillBatchMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: unknown) => {
			sent.push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	})
}));

const { default: FillBatchSheet } =
	await import('#lib/features/inventory/components/FillBatchSheet.svelte');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	sent.length = 0;
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const input = (name: string) => document.querySelector(`[name="${name}"]`);

describe('the batch fill sheet', () => {
	it('names what is missing and asks only for that', () => {
		const b = batchSchema.parse(
			batch({
				expiry_month: null,
				expiry_date: null,
				mrp_paise: null,
				missing_fields: [
					{ field: 'expiry_date', blocks: ['selling'] },
					{ field: 'mrp', blocks: ['quoting', 'invoicing'] }
				]
			})
		);
		component = mount(FillBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p', batch: b }
		});
		flushSync();
		expect(document.querySelector('[data-testid="missing-fields"]')?.textContent).toContain('MRP');
		expect(input('expiry_month')).not.toBeNull();
		expect(input('mrp_rupees')).not.toBeNull();
		expect(input('manufacturer_name')).toBeNull();
		expect(input('purchase_rupees')).toBeNull();
	});

	it('sends only what was filled in, for that batch of that medicine', async () => {
		const b = batchSchema.parse(
			batch({
				mrp_paise: null,
				manufacturer_name: null,
				missing_fields: [
					{ field: 'mrp', blocks: ['quoting', 'invoicing'] },
					{ field: 'manufacturer_name', blocks: [] }
				]
			})
		);
		component = mount(FillBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p-1', batch: b }
		});
		flushSync();
		const mrp = input('mrp_rupees') as HTMLInputElement;
		mrp.value = '42.50';
		mrp.dispatchEvent(new Event('input', { bubbles: true }));
		mrp.dispatchEvent(new FocusEvent('blur'));
		flushSync();
		document.querySelector<HTMLFormElement>('#batch-fill-form')!.requestSubmit();
		await until(() => expect(sent).toHaveLength(1));
		// the maker's name was left blank: it stays missing, never sent as empty
		expect(sent[0]).toEqual({ productId: 'p-1', batchId: b.id, body: { mrp_paise: 4250 } });
	});

	// lane LN (BFF 5ac): a batch landed without a number is named by its source key until the number is filled in
	it('a batch without a number asks for it, named by its row until then; the number is sent', async () => {
		const b = batchSchema.parse(
			batch({
				batch_number: null,
				source_key: 'B7',
				missing_fields: [{ field: 'batch_number', blocks: ['selling', 'invoicing'] }]
			})
		);
		component = mount(FillBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p-1', batch: b }
		});
		flushSync();
		expect(document.body.textContent).toContain('Fill in batch B7');
		const number = input('batch_number') as HTMLInputElement;
		expect(number).not.toBeNull();
		number.value = ' PCM2299 ';
		number.dispatchEvent(new Event('input', { bubbles: true }));
		number.dispatchEvent(new FocusEvent('blur'));
		flushSync();
		document.querySelector<HTMLFormElement>('#batch-fill-form')!.requestSubmit();
		await until(() => expect(sent).toHaveLength(1));
		expect(sent[0]).toEqual({ productId: 'p-1', batchId: b.id, body: { batch_number: 'PCM2299' } });
	});

	it('an opening stock that was no whole count is counted in with a stock change, quoting the file', () => {
		const b = batchSchema.parse(
			batch({
				opening_stock_pending: '2.5',
				missing_fields: [{ field: 'opening_stock', blocks: [] }]
			})
		);
		component = mount(FillBatchSheet, {
			target,
			props: { open: true, onOpenChange: () => {}, productId: 'p-1', batch: b }
		});
		flushSync();
		expect(document.querySelector('[data-testid="opening-stock-pending"]')?.textContent).toContain(
			'The file said 2.5'
		);
	});
});
