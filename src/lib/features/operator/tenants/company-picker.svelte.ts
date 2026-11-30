/**
 * The "pick a company" state of a company typeahead (the platform-access trail's company filter): what is typed, and
 * the companies Go's search answers (`GET /platform/tenants?q=`, 2 to 100 characters, one page of 20), never the
 * whole directory read into a `<select>`. Same shape as `createDirectoryPicker` (`createTypeahead`), so a `Combobox`
 * binds either. Call it while a component initialises (it creates a query).
 */
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { companySearchQuery } from './queries';
import type { TenantDto } from './types';

export function createCompanyPicker() {
	return createTypeahead(() => ({
		search: (typed) => companySearchQuery(typed),
		rows: (data: TenantDto[]) => data,
		toOptions: (rows) =>
			rows.map((t) => ({ value: t.id, label: t.display_name, description: t.slug })),
		noMatch: 'No company matches'
	}));
}
