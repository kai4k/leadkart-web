import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** A link to one medicine (an order line, a notification) opens it in the first view. */
export const load: PageLoad = ({ params, url }) =>
	redirect(307, `/inventory/medicines/${params.id}${url.search}`);
