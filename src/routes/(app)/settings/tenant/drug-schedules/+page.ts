import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { scheduleClassesFirstScreen } from '#lib/features/company-settings/first-screen.ts';
import type { PageLoad } from './$types';

/** The Drug schedules section's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, scheduleClassesFirstScreen);
