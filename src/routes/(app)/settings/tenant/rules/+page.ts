import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { companySettingsFirstScreen } from '#lib/features/company-settings/first-screen.ts';
import type { PageLoad } from './$types';

/** The business rules section's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, companySettingsFirstScreen);
