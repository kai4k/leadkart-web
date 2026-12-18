/**
 * The views of the Marketplace app, each with the permission that reads it (Go's gate behind it): the section nav
 * lists only the views the caller may open. One root nav entry guards the app (`nav.ts`); this table decides the rest.
 */
import { P } from '#lib/features/auth/permissions.ts';

export type MarketView = 'browse' | 'purchases' | 'wallet';

export interface MarketViewDef {
	id: MarketView;
	label: string;
	/** any of these opens the view */
	anyOf: readonly string[];
}

export const MARKET_VIEWS: readonly MarketViewDef[] = [
	{ id: 'browse', label: 'Browse', anyOf: [P.marketplaceLeadsBrowse] },
	{ id: 'purchases', label: 'My purchases', anyOf: [P.marketplacePurchasesRead] },
	{ id: 'wallet', label: 'Wallet', anyOf: [P.marketplaceWalletRead] }
];

/** The views the caller may open, in the nav's order. */
export const marketViewsFor = (canAny: (...permissions: string[]) => boolean): MarketViewDef[] =>
	MARKET_VIEWS.filter((v) => canAny(...v.anyOf));
