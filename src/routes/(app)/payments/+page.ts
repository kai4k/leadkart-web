import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/payments` is the Due list of the app: what customers owe, oldest due date first. */
export const load: PageLoad = () => redirect(307, '/payments/due');
