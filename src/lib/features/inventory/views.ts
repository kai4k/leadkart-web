/**
 * Stock's views and section nav, shared by its list (`StockApp`) and its Import inbox page: the stock views, then the
 * inbox for whoever may import medicines (its entry in `nav.ts` decides who). A leaf: the inbox page reads it without
 * the app's own code.
 */
import { resolve } from '$app/paths';
import { NAV_ROUTES, canSee, visibleViews, type Caps } from '#lib/config/nav.ts';

export type StockView = 'medicines' | 'low' | 'expiring' | 'held' | 'inactive';

/**
 * The expiring view: a sellable batch whose LAST SALE DAY falls within this many days (Go's `expiring_within_days`,
 * one window for every medicine). Its label says the window, since a row's own badge follows its own alert threshold.
 */
export const EXPIRING_SOON_DAYS = 90;

/** The app's views, in order. */
export const STOCK_VIEWS: ReadonlyArray<{ id: StockView; label: string }> = [
	{ id: 'medicines', label: 'Medicines' },
	{ id: 'low', label: 'Running low' },
	{ id: 'expiring', label: `Sell within ${EXPIRING_SOON_DAYS} days` },
	{ id: 'held', label: 'Held back' },
	{ id: 'inactive', label: 'Inactive' }
];

export const STOCK_NAV_LABEL = 'Stock views';

/**
 * The views for a caller who may read Stock, then the Import inbox for one who may import medicines (never inside a
 * company's scope: `inTenantContext`, where the guard refuses it).
 */
export function stockViews(
	caps: Caps,
	inTenantContext = false
): Array<{ href: string; label: string }> {
	const views = canSee(caps, NAV_ROUTES.inventory, inTenantContext) ? STOCK_VIEWS : [];
	return [
		...views.map((v) => ({
			href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: v.id }),
			label: v.label
		})),
		...visibleViews(['stockImportInbox'], caps, inTenantContext)
	];
}
