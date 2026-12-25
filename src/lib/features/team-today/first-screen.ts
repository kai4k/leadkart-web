import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { TODAY, teamTodayRead } from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

export function teamTodayFirstScreen({ via }: Context): Seed[] {
	return [seedList(teamTodayRead(TODAY, via))];
}
