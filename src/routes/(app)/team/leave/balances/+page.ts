import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { leaveBalancesFirstScreen } from '#lib/features/leave/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, leaveBalancesFirstScreen);
