import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { platformAccessFirstScreen } from '#lib/features/operator/audit/operator-audit-screens.ts';
import type { PageLoad } from './$types';

/** The platform-access trail's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, platformAccessFirstScreen);
