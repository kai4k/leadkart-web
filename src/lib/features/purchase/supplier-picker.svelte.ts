/**
 * The supplier choices: the whole list, read once and narrowed as typed. When Go cut the list short (500), what is typed
 * is also asked of Go, which alone finds the rest. Call it while a component initialises (it creates queries).
 */
import { createListedSearch } from './listed-search.svelte.ts';
import { supplierOptionsQuery } from './queries';

export const createSupplierPicker = () => createListedSearch(supplierOptionsQuery);
