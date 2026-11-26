import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/leads` is the first view of the app. */
export const load: PageLoad = () => redirect(307, '/leads/all');
