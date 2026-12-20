/** The permission approver queue's config; the caller's own history takes no sort or filter (Go). */
import { requestListConfig } from '#lib/components/data/request-list-config.ts';

export const PERMISSION_QUEUE_LIST = requestListConfig({
	key: 'identity.permission_requests',
	requester: true,
	saved: { url: ['created_from', 'created_to'], page: ['requester'] }
});
