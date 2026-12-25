import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { dailyReportsFirstScreen } from '#lib/features/daily-reports/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, dailyReportsFirstScreen);
