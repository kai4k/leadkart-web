import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { reviewsFirstScreen } from '#lib/features/reviews/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, reviewsFirstScreen);
