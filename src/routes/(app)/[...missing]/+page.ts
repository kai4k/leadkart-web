import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/**
 * Catch-all for a signed-in path no page owns (`/orders/quotations`, a mistyped URL). It sits behind the `(app)` guard and
 * answers 404, so `(app)/+error.svelte` renders the not-found page inside the app shell (dock, tab bar) instead of the
 * root error page with no way on.
 */
export const load: PageLoad = () => {
	throw error(404, 'Not Found');
};
