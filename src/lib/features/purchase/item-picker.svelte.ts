/**
 * The "pick an item" state a line's typeahead needs: a medicine (the catalogue's ONE product picker, searched as the
 * person types, two characters or more) or a packing material (the company's few materials, narrowed as typed). Call it
 * while a component initialises (it creates queries). The kind is read reactively, so one picker serves a line that may
 * be either.
 */
import { createProductPicker } from '#lib/features/inventory/index.ts';
import { materialOptionsQuery } from './queries';

export interface PickedItem {
	kind: 'product' | 'material';
	id: string;
	label: string;
	/** the catalogue's GST rate and HSN for a medicine (a return carries them to Go) */
	gstRateBps?: number;
	hsn?: string;
}

export function createItemPicker(getKind: () => 'product' | 'material') {
	let typed = $state('');
	const products = createProductPicker();
	const materials = materialOptionsQuery(() => getKind() === 'material');

	const materialHits = $derived.by(() => {
		const q = typed.trim().toLowerCase();
		return (materials.data ?? []).filter(
			(m) => m.is_active && (q === '' || m.name.toLowerCase().includes(q))
		);
	});
	const materialOptions = $derived(
		materialHits.map((m) => ({
			value: m.id,
			label: m.name,
			description: `${m.quantity_on_hand} ${m.unit} in stock`
		}))
	);

	return {
		setQuery(q: string): void {
			typed = q;
			products.setQuery(q);
		},
		get options() {
			return getKind() === 'product' ? products.options : materialOptions;
		},
		/** the item an option stands for */
		find(id: string): PickedItem | undefined {
			if (getKind() === 'material') {
				const m = materialHits.find((h) => h.id === id);
				return m && { kind: 'material', id: m.id, label: m.name };
			}
			const p = products.hits.find((h) => h.id === id);
			return (
				p && {
					kind: 'product',
					id: p.id,
					label: p.name,
					// an imported medicine may miss them (Go 5q); Go then refuses what needs them, naming the gap
					gstRateBps: p.gst_rate_bps ?? undefined,
					hsn: p.hsn_code ?? undefined
				}
			);
		},
		get loading() {
			return getKind() === 'product' ? products.loading : materials.isFetching;
		},
		get failed() {
			return getKind() === 'product' ? products.failed : materials.isError;
		},
		get emptyState() {
			return getKind() === 'material' ? 'No packing material matches' : products.emptyState;
		}
	};
}
