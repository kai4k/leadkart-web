import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/approvals` is the box of the caller's own permission requests; `?role=approver` is what waits on them. */
export const load: PageLoad = ({ url }) =>
	redirect(
		307,
		url.searchParams.get('role') === 'approver'
			? '/approvals/queue/permissions'
			: '/approvals/mine/permissions'
	);
