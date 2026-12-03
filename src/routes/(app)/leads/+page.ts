import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/leads` is the first view of the app; its query travels (the new owner's notice links `/leads?handover=`). */
export const load: PageLoad = ({ url }) => redirect(307, `/leads/all${url.search}`);
