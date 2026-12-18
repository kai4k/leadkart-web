import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/marketplace` opens the storefront. */
export const load: PageLoad = () => redirect(307, '/marketplace/browse');
