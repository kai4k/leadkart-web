/**
 * The pickers behind a purchase line: the catalogue's one product picker (a product reads as sku and pack, with the sale
 * rate only for a selling document) and the Purchase item picker (a medicine by search, or a packing material narrowed as
 * typed, active ones only), plus the lazy loaders of every create sheet.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inRoot } from '../../hooks/root.svelte.ts';

const seen = vi.hoisted(() => ({
	typeahead: undefined as
		| undefined
		| (() => {
				toOptions: (rows: unknown[]) => unknown[];
				noMatch: string;
				rows: (d: unknown[]) => unknown[];
		  }),
	materials: [] as unknown[],
	suppliers: [] as unknown[],
	found: [] as unknown[],
	truncated: false,
	asked: '',
	materialsPending: false,
	materialsError: false,
	productHits: [] as unknown[],
	query: ''
}));
vi.mock('#lib/hooks/use-typeahead.svelte.ts', () => ({
	createTypeahead: (opts: () => never) => {
		seen.typeahead = opts;
		return {};
	}
}));
vi.mock('#lib/features/inventory/queries.ts', () => ({ productSearchQuery: () => ({}) }));
vi.mock('#lib/features/inventory/queries', () => ({ productSearchQuery: () => ({}) }));
// the whole list is read once; `q` is Go's own search, which alone finds what is past the listed 500
const optionsRead = vi.hoisted(() => (listed: () => unknown[]) => {
	return (enabled: () => boolean = () => true, q?: () => string) => ({
		get data() {
			if (!q) return { items: listed(), truncated: seen.truncated };
			if (!enabled()) return undefined;
			seen.asked = q();
			return { items: seen.found, truncated: false };
		},
		get isPending() {
			return false;
		},
		get isFetching() {
			return seen.materialsPending;
		},
		get isError() {
			return seen.materialsError;
		}
	});
});
vi.mock('#lib/features/purchase/queries.ts', () => ({
	materialOptionsQuery: optionsRead(() => seen.materials),
	supplierOptionsQuery: optionsRead(() => seen.suppliers)
}));
vi.mock('#lib/features/purchase/queries', () => ({
	materialOptionsQuery: optionsRead(() => seen.materials),
	supplierOptionsQuery: optionsRead(() => seen.suppliers)
}));
vi.mock('#lib/features/inventory/index.ts', () => ({
	createProductPicker: () => ({
		setQuery: (q: string) => (seen.query = q),
		get options() {
			return (seen.productHits as Array<{ id: string; name: string }>).map((p) => ({
				value: p.id,
				label: p.name
			}));
		},
		get hits() {
			return seen.productHits;
		},
		loading: false,
		failed: true,
		emptyState: 'No product matches'
	})
}));

import { createProductPicker } from '#lib/features/inventory/product-picker.svelte.ts';
import { createItemPicker } from '#lib/features/purchase/item-picker.svelte.ts';
import { createSupplierPicker } from '#lib/features/purchase/supplier-picker.svelte.ts';
import { fakeProduct } from '../../../support/fake/vitest.ts';
import { SECTION_VIEWS } from '#lib/features/purchase/components/sections.ts';
import { SECTIONS } from '#lib/features/purchase/view-models.ts';

const P1 = '00000000-0000-4000-8000-0000000000f1';
const HIT = '00000000-0000-4000-8000-0000000000f2';
beforeEach(() => {
	seen.materials = [
		{ id: 'm1', name: 'Carton 5ply', unit: 'pcs', quantity_on_hand: 50, is_active: true },
		{ id: 'm2', name: 'Foil Roll', unit: 'kg', quantity_on_hand: 7, is_active: true },
		{ id: 'm3', name: 'Old Carton', unit: 'pcs', quantity_on_hand: 0, is_active: false }
	];
	seen.productHits = [
		fakeProduct({ id: HIT, name: 'Cough Syrup', gst_rate_bps: 1800, hsn_code: '3004' })
	];
	seen.suppliers = [{ id: 's1', name: 'Alpha Packers', is_active: true }];
	seen.found = [];
	seen.truncated = false;
	seen.asked = '';
	seen.materialsPending = false;
	seen.materialsError = false;
	seen.query = '';
});

describe('the item picker', () => {
	it('a medicine is found by the catalogue search, and carries its GST rate and HSN to the line', () => {
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => 'product'));
		expect(picker.options).toEqual([{ value: HIT, label: 'Cough Syrup' }]);
		expect(picker.find(HIT)).toEqual({
			kind: 'product',
			id: HIT,
			label: 'Cough Syrup',
			gstRateBps: 1800,
			hsn: '3004'
		});
		expect(picker.find('nope')).toBeUndefined();
		expect(picker.emptyState).toBe('No product matches');
		expect(picker.failed).toBe(true);
		expect(picker.loading).toBe(false);
		picker.setQuery('cou');
		expect(seen.query).toBe('cou');
		dispose();
	});

	it('a packing material is narrowed as typed, active ones only, with the stock on hand beside it', () => {
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => 'material'));
		expect(picker.options).toEqual([
			{ value: 'm1', label: 'Carton 5ply', description: '50 pcs in stock' },
			{ value: 'm2', label: 'Foil Roll', description: '7 kg in stock' }
		]);
		picker.setQuery('  FOIL ');
		expect(picker.options.map((o) => o.value)).toEqual(['m2']);
		expect(picker.find('m2')).toEqual({ kind: 'material', id: 'm2', label: 'Foil Roll' });
		// an inactive material is never offered, so it is never found
		picker.setQuery('');
		expect(picker.find('m3')).toBeUndefined();
		expect(picker.emptyState).toBe('No packing material matches');
		dispose();
	});

	it('its loading and failure follow the material list, not the catalogue, for a material line', () => {
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => 'material'));
		expect(picker.loading).toBe(false);
		expect(picker.failed).toBe(false);
		seen.materialsError = true;
		expect(picker.failed).toBe(true);
		dispose();
	});

	it('one picker serves a line that may be either, by what the kind is when it is read', () => {
		let kind: 'product' | 'material' = 'product';
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => kind));
		expect(picker.options[0]).toMatchObject({ value: HIT });
		kind = 'material';
		expect(picker.options[0]).toMatchObject({ value: 'm1' });
		dispose();
	});
});

describe('a list Go cut short', () => {
	const zeta = { id: 'z9', name: 'Zeta', unit: 'pcs', quantity_on_hand: 1, is_active: true };

	it('asks Go for a packing material past the listed ones, keeping the listed matches', () => {
		seen.truncated = true;
		seen.found = [zeta];
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => 'material'));
		picker.setQuery('ca');
		expect(picker.options.map((o) => o.value)).toEqual(['m1', 'z9']);
		expect(seen.asked).toBe('ca');
		expect(picker.find('z9')).toEqual({ kind: 'material', id: 'z9', label: 'Zeta' });
		dispose();
	});

	it('asks Go nothing while the list is whole, or under two characters', () => {
		const { value: picker, dispose } = inRoot(() => createItemPicker(() => 'material'));
		picker.setQuery('zet');
		expect(picker.options).toEqual([]);
		seen.truncated = true;
		picker.setQuery('z');
		expect(picker.options).toEqual([]);
		expect(seen.asked).toBe('');
		dispose();
	});

	it('finds a supplier past the listed ones the same way', () => {
		seen.truncated = true;
		seen.found = [{ id: 's9', name: 'Zeta Foils', is_active: true }];
		const { value: picker, dispose } = inRoot(() => createSupplierPicker());
		expect(picker.rows.map((r) => r.id)).toEqual(['s1']);
		picker.setQuery('ze');
		expect(picker.rows.map((r) => r.id)).toEqual(['s9']);
		expect(seen.asked).toBe('ze');
		expect(picker.truncated).toBe(true);
		dispose();
	});
});

describe('the catalogue product picker', () => {
	it('lists products by sku and pack size, and says the search found nothing in the catalogue’s words', () => {
		createProductPicker();
		const o = seen.typeahead!();
		expect(o.noMatch).toBe('No product matches');
		const p = fakeProduct({
			id: P1,
			name: 'Cough Syrup',
			sku: 'CS-100',
			pack_size: '100 ml',
			default_sale_rate_paise: 12500
		});
		expect(o.toOptions([p])).toEqual([
			{ value: P1, label: 'Cough Syrup', description: 'CS-100 · 100 ml' }
		]);
		expect(o.rows([p])).toEqual([p]);
	});

	it('a selling document shows the sale rate beside each product; a buying one does not', () => {
		createProductPicker({ saleRate: true });
		const p = fakeProduct({
			id: P1,
			name: 'Cough Syrup',
			sku: 'CS-100',
			pack_size: '100 ml',
			default_sale_rate_paise: 12500
		});
		expect(seen.typeahead!().toOptions([p])).toEqual([
			{ value: P1, label: 'Cough Syrup', description: expect.stringContaining('125.00') }
		]);
	});
});

describe('the create sheets', () => {
	it('every section that creates something loads its own sheet on demand', async () => {
		for (const s of SECTIONS) {
			const view = SECTION_VIEWS[s.id];
			if (!view.create) continue;
			const mod = await view.create.Sheet();
			expect(typeof mod.default, s.id).toBe('function');
		}
	});

	it('each section names its create action and the permission that allows it', () => {
		const labels = Object.fromEntries(
			SECTIONS.map((s) => [s.id, SECTION_VIEWS[s.id].create?.label])
		);
		expect(labels).toMatchObject({
			orders: 'New order',
			payables: 'Pay supplier',
			payments: 'Pay supplier',
			'job-work': 'Send to job worker'
		});
		// reorder suggestions make nothing of their own: an order is made from a suggestion's detail
		expect(labels.reorder).toBeUndefined();
		for (const s of SECTIONS) {
			const create = SECTION_VIEWS[s.id].create;
			if (create) expect(create.permission).toMatch(/^purchase\./);
		}
	});
});
