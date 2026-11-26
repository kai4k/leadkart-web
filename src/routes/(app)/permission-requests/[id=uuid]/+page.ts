import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** A link to one request (a notification, a decision mail) opens it in the box of the caller's own requests. */
export const load: PageLoad = ({ params }) =>
	redirect(307, `/permission-requests/mine/${params.id}`);
