import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { businessDay } from '#lib/utils/business-time.ts';
import { correctionsRead, dayRegisterRead, monthRegisterRead, signInsRead } from './queries';

type Context = FirstScreenContext<unknown, Record<string, string | undefined>>;

export function correctionsFirstScreen({ via }: Context): Seed[] {
	return [seedList(correctionsRead('mine', via))];
}

export function dayRegisterFirstScreen({ via }: Context): Seed[] {
	return [seedList(dayRegisterRead(businessDay(new Date()), '', via))];
}

export function monthRegisterFirstScreen({ via }: Context): Seed[] {
	return [seedList(monthRegisterRead(businessDay(new Date()).slice(0, 7), 'mine', '', via))];
}

export function signInsFirstScreen({ via }: Context): Seed[] {
	return [seedList(signInsRead(undefined, undefined, via))];
}
