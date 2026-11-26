import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/permission-requests` is the box of the caller's own requests; the old `?role=approver` is the queue. */
export const load: PageLoad = ({ url }) =>
	redirect(
		307,
		url.searchParams.get('role') === 'approver'
			? '/permission-requests/queue'
			: '/permission-requests/mine'
	);
