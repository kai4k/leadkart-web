import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { companiesFirstScreen } from '#lib/features/operator/tenants/operator-tenants-screens.ts';
import type { PageLoad } from './$types';

/** The Companies app's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, companiesFirstScreen);
