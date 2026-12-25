import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { myReviewsRead } from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

/** One's own reviews; the team board depends on the chosen month and loads on the client. */
export function reviewsFirstScreen({ via }: Context): Seed[] {
	return [seedList(myReviewsRead(via))];
}
