/**
 * What Home's first screen reads on the server (`#lib/api/first-screen.ts`): the summary of the caller's Home and the
 * cards the web reads itself that its board draws, so the greeting's company line and the cards are in the HTML.
 * The staff Home is its own lazy chunk (`platform-home.ts`) and renders in the browser.
 *
 * Every web card is named here, so a new one is a decision: `null` reads nothing on the server. "Complete your data" is
 * `null`: its card is a lazy chunk (`LazyComponent`) that reads its own data, so none of that feature is on Home's
 * critical path.
 */
import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';
import { HOME_BOARDS, homeVariantOf, webCardsFor, type WebCardKey } from './home-layout.ts';
import { HOME_LIST_ROWS } from './list-rows.ts';
import { readHomePeriod } from './home-date-period.ts';
import { homeSummaryRead, myRemindersRead, purchaseSummaryRead } from './queries.ts';

const WEB_CARD_READS: Record<WebCardKey, ((via: LoadTransport) => Seed) | null> = {
	purchase: (via) => seedQuery(purchaseSummaryRead(via)),
	my_reminders: (via) => seedQuery(myRemindersRead(HOME_LIST_ROWS, via)),
	data_completeness: null
};

export function homeFirstScreen({
	data,
	url,
	via
}: FirstScreenContext<{ capabilities?: Capabilities | null }>): Seed[] {
	const variant = homeVariantOf(data.capabilities);
	if (variant === 'platform') return [];
	const web = webCardsFor(data.capabilities);
	const webCards = HOME_BOARDS[variant].lanes
		.flat()
		.map((slot) => slot.key)
		.filter((key): key is WebCardKey => web.has(key as WebCardKey));
	return [
		seedQuery(homeSummaryRead(variant, readHomePeriod(url), via)),
		...webCards.flatMap((key) => WEB_CARD_READS[key]?.(via) ?? [])
	];
}
