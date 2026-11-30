import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** `/reports/targets` is the first view of the report. */
export const load: PageLoad = () => redirect(307, '/reports/targets/month');
