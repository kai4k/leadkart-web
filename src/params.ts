import { defineParams } from '@sveltejs/kit/params';
import { isUuid } from '#lib/utils/uuid.ts';

/**
 * Route param matchers (`[id=uuid]`). A record id is a UUID: anything else (`/orders/quotations`) matches no
 * detail route, so it never reaches Go as an id and the app's not-found page answers it.
 */
export const params = defineParams({
	uuid: (param: string) => (isUuid(param) ? param : undefined),
	/** The views of the Leads app (`/leads/mine`): a section of its nav, so the open lead keeps its view in the path. */
	leadview: (param: string) =>
		['all', 'mine', 'unassigned', 'handover'].includes(param) ? param : undefined,
	/** The two lists of the Orders app: `/orders/orders` and `/orders/quotations`. */
	orderkind: (param: string) => (['orders', 'quotations'].includes(param) ? param : undefined),
	/** The views of the Stock app (`/inventory/low`): a section of its nav, so the open product keeps its view in the path. */
	stockview: (param: string) =>
		['medicines', 'low', 'expiring', 'held', 'inactive'].includes(param) ? param : undefined,
	/** The views of the Dispatch app (`/dispatch/in-transit`): a section of its nav, so the open note keeps its view in the path. */
	dispatchview: (param: string) =>
		['all', 'pending', 'dispatched', 'in-transit', 'delivered', 'failed'].includes(param)
			? param
			: undefined,
	/** The two boxes of the Permission requests app: `/permission-requests/mine` and `/permission-requests/queue`. */
	requestbox: (param: string) => (['mine', 'queue'].includes(param) ? param : undefined)
});
