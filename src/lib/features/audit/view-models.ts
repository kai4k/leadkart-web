/** Pure transforms for the activity feeds: what the filters ask of Go. No async, no DOM, no side effects. */
import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
import type { ActivityDto } from './schemas';
import type { ActivityParams } from './types';

/** The feed's filter as Go reads it: who did it, and the chosen days as instants. */
export function activityParams(actor: string, range: DayRange): ActivityParams {
	return { actor: actor || undefined, ...dayRangeInstants(range) };
}

/**
 * The actions of the edge row every write leaves (ADR 0087, `audit.Action*`): `api.write`, and an operator's read or
 * write inside a company, which `GET /auth/me/activity` returns in the operator's own feed.
 */
const REQUEST_ACTIONS: ReadonlySet<string> = new Set([
	'api.write',
	'platform.scope.write',
	'platform.scope.read'
]);

/** The edge row of one HTTP write, as against a domain event. */
const isRequestRow = (ev: Pick<ActivityDto, 'event_type'>): boolean =>
	REQUEST_ACTIONS.has(ev.event_type);

/** The i18n key of the sentence a request's method reads as (`{noun}` is its subject). */
const VERB_KEYS: Readonly<Record<string, string>> = {
	POST: 'audit.request.submitted',
	PUT: 'audit.request.updated',
	PATCH: 'audit.request.updated',
	DELETE: 'audit.request.removed',
	GET: 'audit.request.viewed'
};
const OTHER_VERB_KEY = 'audit.request.changed';

/** A route's last segment that is itself the act ("…/{rowId}/dismiss"): it replaces the method's verb. */
const ACTION_KEYS: Readonly<Record<string, string>> = {
	dismiss: 'audit.request.dismissed',
	retry: 'audit.request.retried',
	suspend: 'audit.request.suspended',
	activate: 'audit.request.activated',
	deactivate: 'audit.request.deactivated',
	reactivate: 'audit.request.reactivated',
	approve: 'audit.request.approved',
	reject: 'audit.request.rejected',
	deny: 'audit.request.denied',
	cancel: 'audit.request.cancelled',
	complete: 'audit.request.completed',
	confirm: 'audit.request.confirmed',
	assign: 'audit.request.assigned',
	reassign: 'audit.request.reassigned',
	'bulk-assign': 'audit.request.assigned',
	'bulk-reassign': 'audit.request.reassigned',
	transfer: 'audit.request.transferred',
	grant: 'audit.request.granted',
	revoke: 'audit.request.revoked',
	verify: 'audit.request.verified',
	start: 'audit.request.started',
	convert: 'audit.request.converted',
	lose: 'audit.request.lost',
	revise: 'audit.request.revised',
	pack: 'audit.request.packed',
	dispatch: 'audit.request.dispatched',
	'global-suspend': 'audit.request.globallySuspended',
	'lift-global-suspension': 'audit.request.suspensionLifted'
};

/**
 * A segment that qualifies the noun before it and is never a noun itself ("…/products/bulk"). Under it the verb is its
 * own, and an action after it ("…/bulk/retry") has its own sentence.
 */
const QUALIFIERS: Readonly<
	Record<string, { verbKey: string; actionKeys: Readonly<Record<string, string>> }>
> = {
	bulk: {
		verbKey: 'audit.request.imported',
		actionKeys: { retry: 'audit.request.importRetried' }
	}
};

/** Words that read as a verb or a qualifier, never as a request's subject: no title may end on one. */
export const NOUN_STOP_WORDS: readonly string[] = [
	...Object.keys(QUALIFIERS),
	...Object.keys(ACTION_KEYS)
];

/** A static path that means little by its last segment alone: the i18n key of its noun. */
const NOUN_KEYS: Readonly<Record<string, string>> = {
	'imports/inbox': 'audit.request.nouns.importInbox'
};
const NO_NOUN_KEY = 'audit.request.nouns.request';

/** A request's subject: an i18n key of a fixed noun, or the route's own words. */
type RequestNoun = { key: string } | { text: string };

interface RequestRow {
	/** i18n key of "Updated {noun}". */
	verbKey: string;
	noun: RequestNoun;
	/** The problem code of a refusal; the caller shows it only when the code table knows it. */
	code: string | undefined;
	/** Refused before it was routed (an early limiter), so no handler saw it. */
	early: boolean;
	/** The further refusals in the same window that got no row of their own (a summary row), else 0. */
	suppressed: number;
}

const text = (payload: Record<string, unknown>, key: string): string | undefined => {
	const v = payload[key];
	return typeof v === 'string' && v !== '' ? v : undefined;
};

/** The static segments of Go's route pattern ("PATCH /api/v1/imports/inbox/{rowId}"): no `api`, `v1` or `{param}`. */
const staticSegments = (route: string | undefined): string[] =>
	(route?.split(' ').at(-1) ?? '')
		.split('/')
		.filter((s) => s !== '' && s !== 'api' && s !== 'v1' && !s.startsWith('{'));

function nounOf(segments: string[]): RequestNoun {
	const path = segments.join('/');
	const known = Object.entries(NOUN_KEYS).find(([p]) => path === p || path.endsWith(`/${p}`));
	if (known) return { key: known[1] };
	const last = segments.at(-1);
	return last ? { text: last.replace(/[_-]/g, ' ') } : { key: NO_NOUN_KEY };
}

function requestRow(payload: Record<string, unknown>, succeeded: boolean): RequestRow {
	const method = text(payload, 'method')?.toUpperCase();
	let segments = staticSegments(text(payload, 'route'));
	let verbKey = (method && VERB_KEYS[method]) || OTHER_VERB_KEY;
	const take = (table: Readonly<Record<string, unknown>>): string | undefined => {
		const last = segments.at(-1);
		if (segments.length < 2 || !last || !(last in table)) return undefined;
		segments = segments.slice(0, -1);
		return last;
	};
	const action = take(ACTION_KEYS);
	const qualifier = take(QUALIFIERS);
	const actionKey = action ? ACTION_KEYS[action] : undefined;
	const q = qualifier ? QUALIFIERS[qualifier] : undefined;
	if (q) verbKey = (action && q.actionKeys[action]) || actionKey || q.verbKey;
	else if (actionKey) verbKey = actionKey;
	const suppressed = payload.suppressed;
	return {
		verbKey,
		noun: nounOf(segments),
		code: succeeded ? undefined : text(payload, 'code'),
		early: text(payload, 'stage') === 'before_routing',
		suppressed: typeof suppressed === 'number' && suppressed > 0 ? suppressed : 0
	};
}

/** One feed entry as the timeline draws it: the branching on request or event lives here, not in the component. */
export interface ActivityRow {
	kind: 'request' | 'event';
	/** An event's action, the underscores read as spaces; empty for a request (its sentence is `request`'s). */
	title: string;
	request: RequestRow | undefined;
	/** The name when Go names one ("System" for a person's act would be false, so none otherwise). */
	actorName: string | undefined;
	/** LeadKart support acted and Go names nobody. */
	bySupport: boolean;
}

export function activityRow(ev: ActivityDto): ActivityRow {
	const request = isRequestRow(ev) ? requestRow(ev.payload, ev.succeeded) : undefined;
	return {
		kind: request ? 'request' : 'event',
		title: request ? '' : ev.event_type.replace(/_/g, ' '),
		request,
		actorName: ev.actor_name ?? undefined,
		bySupport: !ev.actor_name && ev.by_support
	};
}
