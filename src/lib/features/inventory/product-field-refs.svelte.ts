/**
 * The reference lists a medicine's form picks from (the company's GST rates, the categories, the drug schedule
 * classes), read once the form is open. A factory (runes, no class): call it from a component's setup.
 */
import type { SelectOption } from '#lib/components/form/index.ts';
import type { ProductFieldRefs } from './components/ProductFields.svelte';
import { categoriesQuery, gstRatesQuery, scheduleClassesQuery } from './queries';

export interface ProductFieldRefsHandle {
	readonly refs: ProductFieldRefs;
	/** a list the form cannot do without could not be read */
	readonly failed: boolean;
	readonly loading: boolean;
}

export function createProductFieldRefs(isOpen: () => boolean): ProductFieldRefsHandle {
	const gst = gstRatesQuery(isOpen);
	const categories = categoriesQuery(isOpen);
	const schedule = scheduleClassesQuery(isOpen);

	const gstRates = $derived<SelectOption[]>(
		(gst.data ?? []).map((r) => ({ value: r.id, label: r.label }))
	);
	const categoryOptions = $derived<SelectOption[]>(
		(categories.data ?? []).map((c) => ({ value: c, label: c }))
	);

	return {
		get refs() {
			return { gstRates, categories: categoryOptions, schedule: schedule.data };
		},
		get failed() {
			return gst.isError || categories.isError || schedule.isError;
		},
		get loading() {
			// a query held back while the form is closed is pending too
			return isOpen() && (gst.isPending || categories.isPending || schedule.isPending);
		}
	};
}
