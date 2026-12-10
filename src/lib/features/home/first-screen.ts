/**
 * What Home's first screen reads on the server (`#lib/api/first-screen.ts`): the summary of the caller's Home and the
 * cards the web reads itself that its board draws, so the greeting's company line and the cards are in the HTML.
 * The staff Home is its own lazy chunk (`platform-home.ts`) and renders in the browser.
 */
import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import type { LoadTransport } from '#lib/api/client.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';
import { HOME_BOARDS, homeVariantOf, webCardsFor, type WebCardKey } from './home-layout.ts';
import { HOME_LIST_ROWS } from './list-rows.ts';
import { homeSummaryRead, myRemindersRead, purchaseSummaryRead } from './queries.ts';

const WEB_CARD_READS: Record<WebCardKey, (via: LoadTransport) => Seed> = {
	purchase: (via) => seedQuery(purchaseSummaryRead(via)),
	my_reminders: (via) => seedQuery(myRemindersRead(HOME_LIST_ROWS, via))
};

export function homeFirstScreen({
	data,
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
		seedQuery(homeSummaryRead(variant, via)),
		...webCards.map((key) => WEB_CARD_READS[key](via))
	];
}
