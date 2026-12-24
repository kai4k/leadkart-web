import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { invoicesFirstScreen } from '#lib/features/invoices/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, invoicesFirstScreen);
