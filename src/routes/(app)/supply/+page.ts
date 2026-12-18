import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/supply` opens the queue. */
export const load: PageLoad = () => redirect(307, '/supply/queue');
