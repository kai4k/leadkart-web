import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { teamTodayFirstScreen } from '#lib/features/team-today/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, teamTodayFirstScreen);
