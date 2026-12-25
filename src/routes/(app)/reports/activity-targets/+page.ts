import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/reports/activity-targets` is the first view. */
export const load: PageLoad = () => redirect(307, '/reports/activity-targets/month');
