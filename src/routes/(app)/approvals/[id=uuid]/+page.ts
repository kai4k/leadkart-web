import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** A link to one permission request (a notification, a decision mail) opens it in the box of the caller's own. */
export const load: PageLoad = ({ params }) =>
	redirect(307, `/approvals/mine/permissions/${params.id}`);
