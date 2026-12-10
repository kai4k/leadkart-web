/**
 * Filling a batch an import left incomplete (Task 14, `PATCH /inventory/batches/{batchId}`): the sheet names the gaps
 * and what they block, and asks only for what the batch is missing (Go's fill-only `FillBatchRequest`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { batchSchema } from '#lib/features/inventory/schemas.ts';
import { batch } from './factories';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	fillBatchMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: () => Promise.resolve(null),
		reset: () => {}
	})
}));

const { default: FillBatchSheet } =
	await import('#lib/features/inventory/components/FillBatchSheet.svelte');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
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
});
