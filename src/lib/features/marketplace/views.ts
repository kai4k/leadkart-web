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

const MARKET_VIEWS: readonly MarketViewDef[] = [
	{ id: 'browse', label: 'Browse', anyOf: [P.marketplaceLeadsBrowse] },
	{ id: 'purchases', label: 'My purchases', anyOf: [P.marketplacePurchasesRead] },
	{ id: 'wallet', label: 'Wallet', anyOf: [P.marketplaceWalletRead] }
];

/** The views the caller may open, in the nav's order. */
export const marketViewsFor = (canAny: (...permissions: string[]) => boolean): MarketViewDef[] =>
	MARKET_VIEWS.filter((v) => canAny(...v.anyOf));

/** The accessible name of the Marketplace section nav. */
export const MARKET_NAV_LABEL = 'Marketplace views';

/** The section nav's items: the views the caller may open, each a path of the app. */
export const marketSectionViews = (
	canAny: (...permissions: string[]) => boolean
): Array<{ href: `/marketplace/${MarketView}`; label: string }> =>
	marketViewsFor(canAny).map((v) => ({ href: `/marketplace/${v.id}` as const, label: v.label }));

/** Where `/marketplace` lands: the first view the caller may open, else Home. */
export const firstMarketPath = (
	canAny: (...permissions: string[]) => boolean
): `/marketplace/${MarketView}` | '/home' => {
	const first = marketViewsFor(canAny)[0];
	return first ? `/marketplace/${first.id}` : '/home';
};
