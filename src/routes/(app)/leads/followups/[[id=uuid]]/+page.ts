import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { followUpsFirstScreen } from '#lib/features/leads/followups-route-exports.ts';
import type { PageLoad } from './$types';

/** The first page of the follow-ups comes in the server's HTML (`followups/first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, followUpsFirstScreen);
