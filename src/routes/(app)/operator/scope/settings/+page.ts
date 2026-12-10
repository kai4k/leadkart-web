import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { companySettingsFirstScreen } from '#lib/features/company-settings/first-screen.ts';
import type { PageLoad } from './$types';

/** The company's business rules, read on the server inside the operator's scope (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, companySettingsFirstScreen);
