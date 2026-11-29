/**
 * The "pick an item" state a line's typeahead needs: a medicine (searched in the catalogue as the person types, two
 * characters or more) or a packing material (the company's few materials, narrowed as typed). Call it while a component
 * initialises (it creates queries). The kind is read reactively, so one picker serves a line that may be either.
 */
import { createQuery } from '@tanstack/svelte-query';
import { _ } from 'svelte-i18n';
import { get } from 'svelte/store';
import { listProducts } from '#lib/features/inventory/index.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import { materialOptionsQuery, purchaseKeys } from './queries';

export interface PickedItem {
	kind: 'product' | 'material';
	id: string;
	label: string;
	/** a starting rate in rupees (0 when unknown: the buyer types the supplier's rate) */
	rateRupees: number;
}

const PRODUCT_HITS = 12;

export function createItemPicker(getKind: () => 'product' | 'material') {
	let typed = $state('');
	const products = createQuery(() => ({
		queryKey: [...purchaseKeys.all, 'product-search', typed.trim()],
		queryFn: async ({ signal }) =>
			(await listProducts({ search: typed.trim(), page_size: PRODUCT_HITS }, signal)).items,
		enabled: getKind() === 'product' && searchReady(typed),
		staleTime: 30_000
	}));
	const materials = materialOptionsQuery(() => getKind() === 'material');

	const hits = $derived.by((): Array<PickedItem & { description: string }> => {
		if (getKind() === 'product')
			return (products.data ?? []).map((p) => ({
				kind: 'product',
				id: p.id,
				label: p.name,
				rateRupees: 0,
				description: `${p.sku} · ${p.pack_size}`
			}));
		const q = typed.trim().toLowerCase();
		return (materials.data ?? [])
			.filter((m) => m.is_active && (q === '' || m.name.toLowerCase().includes(q)))
			.map((m) => ({
				kind: 'material',
				id: m.id,
				label: m.name,
				rateRupees: 0,
				description: `${m.quantity_on_hand} ${m.unit} in stock`
			}));
	});
	const options = $derived(
		hits.map((h) => ({ value: h.id, label: h.label, description: h.description }))
	);

	return {
		setQuery(q: string): void {
			typed = q;
		},
		get options() {
			return options;
		},
		/** the item an option stands for */
		find(id: string): PickedItem | undefined {
			return hits.find((h) => h.id === id);
		},
		get loading() {
			return getKind() === 'product' ? products.isFetching : materials.isFetching;
		},
		get failed() {
			return getKind() === 'product' ? products.isError : materials.isError;
		},
		get emptyState() {
			if (getKind() === 'material') return 'No packing material matches';
			return searchReady(typed) ? 'No medicine matches' : get(_)('common.typeAtLeastTwo');
		}
	};
}
