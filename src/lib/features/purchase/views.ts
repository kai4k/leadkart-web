/**
 * Purchase's sections, shared by its lists (`PurchaseApp`) and its Import inbox page: the path of each section (and
 * of a record in it), and the section nav a person sees, the sections they may read, then the inbox for whoever may
 * import suppliers (its entry in `nav.ts` decides who).
 */
import { resolve } from '$app/paths';
import { NAV_ROUTES, canSee, visibleViews, type Caps } from '#lib/config/nav.ts';
import { SECTIONS, type PurchaseSection } from './view-models';

export const PURCHASE_NAV_LABEL = 'Purchase sections';

export const SECTION_PATHS: Readonly<Record<PurchaseSection, (recordId?: string) => string>> = {
	orders: (r) => resolve('/(app)/purchase/orders/[[id=uuid]]', { id: r }),
	receipts: (r) => resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: r }),
	bills: (r) => resolve('/(app)/purchase/bills/[[id=uuid]]', { id: r }),
	payables: (r) => resolve('/(app)/purchase/payables/[[id=uuid]]', { id: r }),
	payments: (r) => resolve('/(app)/purchase/payments/[[id=uuid]]', { id: r }),
	returns: (r) => resolve('/(app)/purchase/returns/[[id=uuid]]', { id: r }),
	suppliers: (r) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id: r }),
	materials: (r) => resolve('/(app)/purchase/materials/[[id=uuid]]', { id: r }),
	reorder: (r) => resolve('/(app)/purchase/reorder/[[id=uuid]]', { id: r }),
	'job-work': (r) => resolve('/(app)/purchase/job-work/[[id=uuid]]', { id: r })
};

/** The sections this person may read (a typed link to another is the same answer as one that does not exist). */
export const readableSections = (caps: Caps) =>
	SECTIONS.filter((s) => canSee(caps, NAV_ROUTES[s.navKey]));

export function purchaseViews(caps: Caps): Array<{ href: string; label: string }> {
	return [
		...readableSections(caps).map((s) => ({ href: SECTION_PATHS[s.id](), label: s.label })),
		...visibleViews(['purchaseImportInbox'], caps)
	];
}
