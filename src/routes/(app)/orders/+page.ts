import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/orders` is the orders list of the app. */
export const load: PageLoad = () => redirect(307, '/orders/orders');
