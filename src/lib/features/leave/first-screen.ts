import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { balancesRead, requestsRead, typesRead } from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

export function leaveFirstScreen({ via }: Context): Seed[] {
	return [seedList(requestsRead('mine', via)), seedQuery(typesRead(via))];
}

export function leaveBalancesFirstScreen({ via }: Context): Seed[] {
	return [seedQuery(balancesRead(undefined, via))];
}
