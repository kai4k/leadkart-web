/**
 * Purchase's section nav, shared by its lists (`PurchaseApp`) and its Import inbox page: the app's routes in `nav.ts`
 * the caller may open (its sections, then the Import inbox for whoever may import suppliers). A leaf: the inbox page
 * reads it without the app's own code.
 */
import { appViews, type Caps } from '#lib/config/nav.ts';

export const PURCHASE_NAV_LABEL = 'Purchase sections';

export const purchaseViews = (caps: Caps, inTenantContext = false) =>
	appViews('purchase', caps, inTenantContext);
