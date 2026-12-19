/**
 * Stock's views and section nav, shared by its list (`StockApp`) and its Import inbox page: the stock views, then the
 * inbox for whoever may import medicines (its entry in `nav.ts` decides who). A leaf: the inbox page reads it without
 * the app's own code.
 */
import { resolve } from '$app/paths';
import { listViews, type Caps } from '#lib/config/nav.ts';
import { canAny } from '#lib/features/auth/capabilities.ts';
import { P } from '#lib/features/auth/permissions.ts';

export type StockView = 'medicines' | 'low' | 'expiring' | 'held' | 'inactive';

export type RegisterView = 'batches' | 'movements';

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

/** The company-wide registers: every batch and every stock change, for whoever may read stock. */
export const REGISTER_VIEWS: ReadonlyArray<{ id: RegisterView; label: string }> = [
	{ id: 'batches', label: 'Batches' },
	{ id: 'movements', label: 'Movements' }
];

export const STOCK_NAV_LABEL = 'Stock views';

/**
 * The views for a caller who may read Stock (the registers only with stock read), then the Import inbox for one who
 * may import medicines (never inside a company's scope: `inTenantContext`, where the guard refuses it).
 */
export function stockViews(caps: Caps, inTenantContext = false) {
	const registers = canAny(caps, [P.inventoryStockRead], inTenantContext) ? REGISTER_VIEWS : [];
	const lists = [...STOCK_VIEWS, ...registers].map((v) => ({
		href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: v.id }),
		label: v.label
	}));
	return listViews('inventory', lists, ['stockImportInbox'], caps, inTenantContext);
}
