import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { tenantActivityFirstScreen } from '#lib/features/audit/first-screen.ts';
import type { PageLoad } from './$types';

/** The company's activity feed's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, tenantActivityFirstScreen);
