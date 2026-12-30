/**
 * Editing a medicine (Task 14): the SKU, dosage form, pack size and HSN code are fixed once a medicine has them, so they
 * are shown, not asked for; one an import left missing is asked for, so the edit fills it (Go's fill-only
 * `UpdateProductRequest`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { product } from './inventory-record-factories';

vi.mock('#lib/features/inventory/queries.ts', () => {
	const none = () => ({ data: undefined, isError: false, isPending: false });
	return {
		categoriesQuery: none,
		scheduleClassesQuery: none,
		updateProductMutation: () => ({
			isPending: false,
			isError: false,
			error: null,
			mutate: () => {},
			mutateAsync: () => Promise.resolve(null),
			reset: () => {}
		})
	};
});

// the company's active GST rates: the product form's picker reads them from Company settings
vi.mock('#lib/features/company-settings/index.ts', () => ({
	activeGstRatesQuery: () => ({ data: undefined, isError: false, isPending: false })
}));

const { default: ProductEditSheet } =
	await import('#lib/features/inventory/components/ProductEditSheet.svelte');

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

function open(p: ReturnType<typeof product>) {
	component = mount(ProductEditSheet, {
		target,
		props: { open: true, onOpenChange: () => {}, product: p as never }
	});
	flushSync();
}
const input = (name: string) => document.querySelector(`[name="${name}"]`);

describe('the edit sheet', () => {
	it('asks for an HSN code and a pack size an import left missing', () => {
		open(product({ hsn_code: null, pack_size: null }));
		expect(input('hsn_code')).not.toBeNull();
		expect(input('pack_size')).not.toBeNull();
		expect(input('dosage_form')).toBeNull();
	});

	it('shows the ones the medicine has, never asks for them again', () => {
		open(product({ hsn_code: '30042019', pack_size: '10 x 10', dosage_form: 'Tablet' }));
		expect(input('hsn_code')).toBeNull();
		expect(input('pack_size')).toBeNull();
		expect(document.body.textContent).toContain('30042019');
	});
});
