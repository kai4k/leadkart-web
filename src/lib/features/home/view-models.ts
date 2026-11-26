/**
 * Pure rules of the Home screens that need no permission: the order stones, the greeting's part of the day and the
 * choice between the world and the widgets. No async, no state, no imports from other features (the gating lives in
 * `home-layout.ts`).
 */
import type { HomeKind } from './schemas.ts';

/** The five stones of "Orders this month": Go's order states grouped by what happens to the order next. */
const ORDER_STONES: ReadonlyArray<{ id: string; states: readonly string[] }> = [
	{ id: 'quote', states: ['quotation_draft', 'quotation_approved'] },
	{ id: 'pack', states: ['token_paid', 'confirmed'] },
	{ id: 'invoice', states: ['packed'] },
	{ id: 'send', states: ['invoiced'] },
	{ id: 'sent', states: ['dispatched', 'delivered', 'complete'] }
];

/** The count in each stone, in journey order (a state the stones do not know adds to none). */
export function stoneCounts(
	byState: ReadonlyArray<{ state: string; count: number }>
): Array<{ id: string; count: number }> {
	return ORDER_STONES.map(({ id, states }) => ({
		id,
		count: byState.filter((s) => states.includes(s.state)).reduce((sum, s) => sum + s.count, 0)
	}));
}

export type DayPeriod = 'morning' | 'afternoon' | 'evening';

/** The part of the day a local hour (0-23) belongs to. */
export function dayPeriodOf(hour: number): DayPeriod {
	if (hour < 12) return 'morning';
	if (hour < 17) return 'afternoon';
	return 'evening';
}

/** The campus and the widgets are one view, the widgets alone another. */
export type HomeView = 'world' | 'widgets';
export const HOME_VIEWS: readonly HomeView[] = ['world', 'widgets'];

/** Only the Homes with a world (a campus or a route) offer the choice; the others are widgets alone. */
export function hasWorld(kind: HomeKind): boolean {
	return kind !== 'accounts';
}
