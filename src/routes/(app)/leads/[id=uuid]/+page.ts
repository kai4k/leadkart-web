import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** A link to one lead (a reminder, an order's customer) opens it in the first view. */
export const load: PageLoad = ({ params, url }) =>
	redirect(307, `/leads/all/${params.id}${url.search}`);
