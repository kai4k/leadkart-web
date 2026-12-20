/** The discount and write-off lists' configs: Go keys both boxes as one list (§5bs). */
import { requestListConfig } from '#lib/components/data/request-list-config.ts';

export const APPROVALS_QUEUE_LIST = requestListConfig({
	key: 'orders.approvals',
	requester: true,
	saved: { page: ['requester'] }
});

export const APPROVALS_MINE_LIST = requestListConfig({
	key: 'orders.approvals',
	requester: false
});
