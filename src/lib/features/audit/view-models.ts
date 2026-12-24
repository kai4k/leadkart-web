/** Pure transforms for the activity feeds: what the filters ask of Go. No async, no DOM, no side effects. */
import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
import { formatCount, formatDate } from '#lib/utils/format.ts';
import type { ActivityDto } from './schemas';
import { z } from 'zod';
import type { ActivityParams, AuditModule } from './types';

/** The most records one read can name (Go's cap on `record_id`). */
export const MAX_RECORD_IDS = 20;

/** Whether the text reads as a record id: Go refuses anything else. */
export function isRecordId(value: string): boolean {
	return z.uuid().safeParse(value).success;
}

/** The feed's filter as Go reads it: who did it, the chosen days as instants, the modules and the records. */
export function activityParams(
	actor: string,
	range: DayRange,
	modules: AuditModule[] = [],
	recordIds: string[] = []
): ActivityParams {
	return {
		actor: actor || undefined,
		module: modules.length ? modules : undefined,
		record_id: recordIds.length ? recordIds : undefined,
		...dayRangeInstants(range)
	};
}

/** The "When" chip of the feed: the chosen days as the app shows a day ("1 Dec 2026"), or null with none. */
export type WhenChip =
	| { kind: 'between'; start: string; end: string }
	| { kind: 'from'; start: string }
	| { kind: 'until'; end: string };

export function whenChip(range: DayRange): WhenChip | null {
	if (range.start && range.end)
		return { kind: 'between', start: formatDate(range.start), end: formatDate(range.end) };
	if (range.start) return { kind: 'from', start: formatDate(range.start) };
	if (range.end) return { kind: 'until', end: formatDate(range.end) };
	return null;
}

/**
 * The actions of the edge row every write leaves (ADR 0087, `audit.Action*`): `api.write`, and an operator's read or
 * write inside a company, which `GET /auth/me/activity` returns in the operator's own feed.
 */
const REQUEST_ACTIONS: ReadonlySet<string> = new Set([
	'api.write',
	'api.export',
	'platform.scope.write',
	'platform.scope.read'
]);

/** The edge row of one HTTP write, as against a domain event. */
const isRequestRow = (ev: Pick<ActivityDto, 'event_type'>): boolean =>
	REQUEST_ACTIONS.has(ev.event_type);

/** The generic line of a request Go no longer serves (an old row), by method; never the raw route. */
const FALLBACK_KEYS: Readonly<Record<string, string>> = {
	POST: 'audit.request.fallback.post',
	PUT: 'audit.request.fallback.put',
	PATCH: 'audit.request.fallback.patch',
	DELETE: 'audit.request.fallback.delete',
	GET: 'audit.request.fallback.get'
};
const OTHER_FALLBACK_KEY = 'audit.request.fallback.other';

/**
 * The i18n key of a write operation's sentence (`audit.request.<method>:<path>`): the method and the route pattern,
 * without the API prefix and with each `{param}` blanked ("audit.request.patch:/imports/inbox/{}"). Every write
 * operation of the API has its copy in en.json (a test walks the spec), so no sentence is guessed from a route.
 */
export function requestKey(method: string, route: string): string {
	const path = (route.split(' ').at(-1) ?? '')
		.replace(/^\/api\/v1/, '')
		.replace(/\{[^}]*\}/g, '{}');
	return `audit.request.${method.toLowerCase()}:${path}`;
}

interface RequestRow {
	/** i18n key of the sentence ("Edited an import inbox row"); missing from the locale for a route Go no longer serves. */
	key: string;
	/** The generic line by method, for a `key` the locale does not have. */
	fallbackKey: string;
	/** The problem code of a refusal; the caller shows it only when the code table knows it. */
	code: string | undefined;
	/** Refused before it was routed (an early limiter), so no handler saw it. */
	early: boolean;
	/** The further refusals in the same window that got no row of their own (a summary row), else 0. */
	suppressed: number;
	/** An export row's words: `list` is the i18n key of the list's name, `values` fill the rest of `key`. */
	export?: { listKey: string; values: Record<string, string> };
}

const text = (payload: Record<string, unknown>, key: string): string | undefined => {
	const v = payload[key];
	return typeof v === 'string' && v !== '' ? v : undefined;
};

const EXPORT_FORMATS: Readonly<Record<string, string>> = {
	csv: 'CSV',
	xlsx: 'Excel',
	json: 'Portal JSON'
};

/** Each sentence without and with its format. */
const EXPORT_SENTENCES = {
	asked: ['audit.export.asked', 'audit.export.askedAs'],
	built: ['audit.export.built', 'audit.export.builtAs']
} as const;

/** The sentence of an `api.export` row (ADR 0092, ADR 0094): the ask, the file that left, or a refusal of either. */
function exportWords(payload: Record<string, unknown>, succeeded: boolean) {
	const download = text(payload, 'method')?.toUpperCase() === 'GET';
	// A download's route is /exports/{id}/file: the list is named by the route that asked for the file.
	const asked = text(payload, download ? 'export_route' : 'route') ?? '';
	const format = EXPORT_FORMATS[text(payload, 'format') ?? ''];
	const rows = typeof payload.rows === 'number' ? payload.rows : 0;
	const [plain, formatted] = EXPORT_SENTENCES[download ? 'built' : 'asked'];
	return {
		key: succeeded ? (format ? formatted : plain) : 'audit.export.refused',
		export: {
			listKey: requestKey('post', asked).replace('audit.request.', 'audit.export.name.'),
			values: {
				rows: `${formatCount(rows)} ${rows === 1 ? 'row' : 'rows'}`,
				...(format && { format })
			}
		}
	};
}

function requestRow(ev: ActivityDto): RequestRow {
	const { payload, succeeded } = ev;
	const method = text(payload, 'method')?.toUpperCase();
	const route = text(payload, 'route');
	const suppressed = payload.suppressed;
	return {
		key: requestKey(method ?? '', route ?? ''),
		fallbackKey: (method && FALLBACK_KEYS[method]) || OTHER_FALLBACK_KEY,
		code: succeeded ? undefined : text(payload, 'code'),
		early: text(payload, 'stage') === 'before_routing',
		suppressed: typeof suppressed === 'number' && suppressed > 0 ? suppressed : 0,
		...(ev.event_type === 'api.export' && exportWords(payload, succeeded))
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
	const request = isRequestRow(ev) ? requestRow(ev) : undefined;
	return {
		kind: request ? 'request' : 'event',
		title: request ? '' : ev.event_type.replace(/_/g, ' '),
		request,
		actorName: ev.actor_name ?? undefined,
		bySupport: !ev.actor_name && ev.by_support
	};
}
