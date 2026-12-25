import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { monthRegisterFirstScreen } from '#lib/features/attendance/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, monthRegisterFirstScreen);
