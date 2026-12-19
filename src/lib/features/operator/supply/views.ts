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
	{ id: 'uploads', label: 'Uploads', anyOf: [P.platformUnverifiedContactsManage] }
];

export const supplyViewsFor = (canAny: (...permissions: string[]) => boolean): SupplyViewDef[] =>
	SUPPLY_VIEWS.filter((v) => canAny(...v.anyOf));

export const SUPPLY_NAV_LABEL = 'Supply views';

export const supplySectionViews = (
	canAny: (...permissions: string[]) => boolean
): Array<{ href: `/supply/${SupplyView}`; label: string }> =>
	supplyViewsFor(canAny).map((v) => ({ href: `/supply/${v.id}` as const, label: v.label }));
