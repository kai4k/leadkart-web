/**
 * The "pick a product" typeahead every feature that names a catalogue product uses (a quote line, a target's product
 * line): what is typed, and the products Go's search answers (`GET /inventory/products?search=`, from two characters,
 * the first page). The catalogue is this feature's, so the picker lives here. Same shape as the member, directory and
 * lead pickers (`createTypeahead`). Call it while a component initialises (it creates a query).
 */
import { createQuery } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import { listProducts } from './api';
import type { Product } from './schemas';
import { productOptions } from './view-models';

/** The typeahead shows the first few matches; the person narrows by typing more. */
const PRODUCT_HITS = 20;

/** What a typeahead shows: a product row as the catalogue reads it. */
export type ProductHit = Product;

/** The products a field can name, searched as the person types (two characters or more). */
function productSearchQuery(getSearch: () => string) {
	return createQuery(() => ({
		queryKey: [...queryRoots.inventory, 'product-search', getSearch().trim()] as const,
		queryFn: async ({ signal }: { signal: AbortSignal }) =>
			(await listProducts({ search: getSearch().trim(), page_size: PRODUCT_HITS }, signal)).items,
		enabled: searchReady(getSearch()),
		staleTime: 30_000
	}));
}

export function createProductPicker() {
	return createTypeahead(() => ({
		search: productSearchQuery,
		rows: (data: ProductHit[]) => data,
		toOptions: productOptions,
		noMatch: 'No product matches'
	}));
}
