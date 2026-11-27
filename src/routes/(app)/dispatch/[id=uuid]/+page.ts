import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** A link to one note (an order's linked record, a notification) opens it beside the list of every note. */
export const load: PageLoad = ({ params, url }) =>
	redirect(307, `/dispatch/all/${params.id}${url.search}`);
