import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/inventory` is the medicines list of the app. */
export const load: PageLoad = () => redirect(307, '/inventory/medicines');
