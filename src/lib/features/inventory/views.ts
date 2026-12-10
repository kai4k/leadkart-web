/**
 * Stock's section nav, shared by its list (`StockApp`) and its Import inbox page: the stock views, then the inbox for
 * whoever may import medicines (its entry in `nav.ts` decides who).
 */
import { resolve } from '$app/paths';
import { visibleViews, type Caps } from '#lib/config/nav.ts';
import { STOCK_VIEWS } from './view-models';

export const STOCK_NAV_LABEL = 'Stock views';

export function stockViews(caps: Caps): Array<{ href: string; label: string }> {
	return [
		...STOCK_VIEWS.map((v) => ({
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: v.id }),
			label: v.label
		})),
		...visibleViews(['stockImportInbox'], caps)
	];
}
