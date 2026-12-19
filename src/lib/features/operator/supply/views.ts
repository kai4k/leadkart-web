/** The views of the Supply app, each with the permission Go gates it behind. */
import { P } from '#lib/features/auth/index.ts';

export type SupplyView = 'queue' | 'contacts' | 'uploads' | 'catalogue';

export interface SupplyViewDef {
	id: SupplyView;
	label: string;
	anyOf: readonly string[];
}

const SUPPLY_VIEWS: readonly SupplyViewDef[] = [
	{ id: 'queue', label: 'Queue', anyOf: [P.platformUnverifiedContactsManage] },
	{ id: 'contacts', label: 'Contacts', anyOf: [P.platformUnverifiedContactsManage] },
	{ id: 'uploads', label: 'Uploads', anyOf: [P.platformUnverifiedContactsManage] },
	{ id: 'catalogue', label: 'Catalogue', anyOf: [P.platformMarketplaceCatalogueManage] }
];

/**
 * Pilots is a page of its own too: the companies buying marketplace leads free. A name opens that company, so it asks
 * for the companies permission along with the entitlements one.
 */
export const canReadPilots = (canAny: (...permissions: string[]) => boolean): boolean =>
	canAny(P.platformLeadEntitlementsManage) && canAny(P.platformTenantsView);

/** Tiers is a page of its own (it takes no id). A verifier reads it, to know what a tier sells as. */
const TIERS_ANY_OF = [
	P.platformMarketplaceCatalogueManage,
	P.platformUnverifiedContactsManage
] as const;

export const canReadTiers = (canAny: (...permissions: string[]) => boolean): boolean =>
	canAny(...TIERS_ANY_OF);

export const canEditTiers = (canAny: (...permissions: string[]) => boolean): boolean =>
	canAny(P.platformMarketplaceCatalogueManage);

export const supplyViewsFor = (canAny: (...permissions: string[]) => boolean): SupplyViewDef[] =>
	SUPPLY_VIEWS.filter((v) => canAny(...v.anyOf));

export const SUPPLY_NAV_LABEL = 'Supply views';

export type SupplyPath = `/supply/${SupplyView | 'tiers' | 'pilots'}`;

export const supplySectionViews = (
	canAny: (...permissions: string[]) => boolean
): Array<{ href: SupplyPath; label: string }> => [
	...supplyViewsFor(canAny).map((v) => ({ href: `/supply/${v.id}` as const, label: v.label })),
	...(canReadTiers(canAny) ? [{ href: '/supply/tiers' as const, label: 'Tiers' }] : []),
	...(canReadPilots(canAny) ? [{ href: '/supply/pilots' as const, label: 'Pilots' }] : [])
];

export const firstSupplyPath = (canAny: (...permissions: string[]) => boolean): SupplyPath =>
	supplySectionViews(canAny)[0]?.href ?? '/supply/queue';
