/** Pure transforms for the activity feeds: what the filters ask of Go. No async, no DOM, no side effects. */
import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
import { SUPPORT_NAME } from '#lib/utils/attribution.ts';
import type { ActivityDto } from './schemas';
import type { ActivityParams } from './types';

/** The feed's filter as Go reads it: who did it, and the chosen days as instants. */
export function activityParams(actor: string, range: DayRange): ActivityParams {
	return { actor: actor || undefined, ...dayRangeInstants(range) };
}

/** Go's action of the edge row every write leaves, success or refusal (ADR 0087, `audit.ActionAPIWrite`). */
const REQUEST_ACTION = 'api.write';

/** The edge row of one HTTP write, as against a domain event. */
export const isRequestRow = (ev: Pick<ActivityDto, 'event_type'>): boolean =>
	ev.event_type === REQUEST_ACTION;

/** The verb a request's method reads as. */
const VERBS: Readonly<Record<string, string>> = {
	POST: 'Submitted',
	PUT: 'Updated',
	PATCH: 'Updated',
	DELETE: 'Removed'
};
const OTHER_VERB = 'Changed';

/** A last segment that means little without its parent reads as the pair. */
const NOUNS: Readonly<Record<string, string>> = { inbox: 'import inbox' };
const NO_NOUN = 'request';

export interface RequestRow {
	/** "Updated import inbox". */
	title: string;
	/** The problem code of a refusal; the caller shows it only when the code table knows it. */
	code: string | undefined;
	/** Refused before it was routed (an early limiter), so no handler saw it. */
	early: boolean;
}

const text = (payload: Record<string, unknown>, key: string): string | undefined => {
	const v = payload[key];
	return typeof v === 'string' && v !== '' ? v : undefined;
};

/** The last static segment of Go's route pattern, humanised: no `v1`, no `{param}`. */
function routeNoun(route: string | undefined): string {
	const last = (route?.split(' ').at(-1) ?? '')
		.split('/')
		.filter((s) => s !== '' && s !== 'v1' && !s.startsWith('{'))
		.at(-1);
	if (!last) return NO_NOUN;
	return NOUNS[last] ?? last.replace(/[_-]/g, ' ');
}

/** One edge row in plain English: what was asked (method and route), and how it was refused when it was. */
export function requestRow(ev: Pick<ActivityDto, 'payload' | 'succeeded'>): RequestRow {
	const method = text(ev.payload, 'method')?.toUpperCase();
	return {
		title: `${(method && VERBS[method]) || OTHER_VERB} ${routeNoun(text(ev.payload, 'route'))}`,
		code: ev.succeeded ? undefined : text(ev.payload, 'code'),
		early: text(ev.payload, 'stage') === 'before_routing'
	};
}

/** What happened: a request in plain English, a domain event as its action (the underscores read as spaces). */
export function eventTitle(ev: Pick<ActivityDto, 'event_type' | 'payload' | 'succeeded'>): string {
	return isRequestRow(ev) ? requestRow(ev).title : ev.event_type.replace(/_/g, ' ');
}

/**
 * Who did it: the name when Go names one, "LeadKart support" when it marks support, else none ("System" for a person's
 * act would be false).
 */
export function actorLine(ev: Pick<ActivityDto, 'actor_name' | 'by_support'>): string | undefined {
	return ev.actor_name ?? (ev.by_support ? SUPPORT_NAME : undefined);
}
