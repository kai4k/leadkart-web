/**
 * The browser's error reports (`POST /api/client-errors`, one JSON log line each on the server): what a report holds,
 * and the reporter that keeps a loop from flooding the server. An effect that throws every frame sends at most `max`
 * reports per page load, and the same message at most once in 5 seconds. The report never carries a query string or a
 * record's id: the route is the Kit route id, or the pathname with every id segment replaced by `:id`.
 *
 * The transport is the caller's (`reportClientError`, `#lib/api/client-errors.ts`): this module stays a leaf.
 */

import { isUuid } from './uuid.ts';

export type ClientErrorKind = 'error' | 'rejection' | 'handle';

export interface ClientErrorReport {
	message: string;
	stack?: string;
	route: string;
	reference?: string;
	kind: ClientErrorKind;
}

/** The server's caps (`src/lib/server/client-errors.ts` refuses a report over them with 400). */
export const REPORT_LIMITS = { message: 500, stack: 4000, route: 200 } as const;

const isIdSegment = (segment: string): boolean => /^\d+$/.test(segment) || isUuid(segment);

/** A pathname as a report names it: no query, no fragment, every UUID or digits segment `:id`, at most 200 characters. */
export function reportRoute(path: string): string {
	const bare = path.split(/[?#]/, 1)[0] ?? '';
	const named = bare
		.split('/')
		.map((segment) => (isIdSegment(segment) ? ':id' : segment))
		.join('/');
	const rooted = named.startsWith('/') ? named : `/${named}`;
	return rooted.slice(0, REPORT_LIMITS.route);
}

/** A caught value as a report, cut to the caps. */
export function clientErrorReport(
	error: unknown,
	kind: ClientErrorKind,
	route: string,
	reference?: string
): ClientErrorReport {
	// Read by shape, not by class: an error thrown from another realm (an iframe, a worker) is still an error.
	const {
		name,
		message: said,
		stack: trace
	} = typeof error === 'object' && error !== null
		? (error as { name?: unknown; message?: unknown; stack?: unknown })
		: {};
	const message =
		typeof said === 'string' && said !== ''
			? said
			: typeof name === 'string'
				? name
				: typeof error === 'string'
					? error
					: String(error);
	const stack = typeof trace === 'string' ? trace : undefined;
	return {
		message: (message || 'Error').slice(0, REPORT_LIMITS.message),
		...(stack ? { stack: stack.slice(0, REPORT_LIMITS.stack) } : {}),
		route: route.slice(0, REPORT_LIMITS.route),
		...(reference !== undefined && isUuid(reference) ? { reference } : {}),
		kind
	};
}

/**
 * What broke, as the hooks see it (`src/hooks.client.ts`): the caught value, where (Kit's route id when it has one,
 * else the page's pathname, scrubbed into the report's route) and the reference the error page shows, if any.
 */
export interface BrowserErrorInput {
	error: unknown;
	kind: ClientErrorKind;
	routeId?: string;
	pathname: string;
	reference?: string;
}

export interface ErrorReporter {
	report(report: ClientErrorReport): void;
}

const REPEAT_WINDOW_MS = 5_000;

/** At most `max` reports per page load (the reporter's life), the same message once in 5 s; a send never throws out. */
export function createErrorReporter({
	send,
	max = 10,
	now = () => Date.now()
}: {
	send: (report: ClientErrorReport) => unknown;
	max?: number;
	now?: () => number;
}): ErrorReporter {
	let sent = 0;
	const lastSent = new Map<string, number>();
	return {
		report(report) {
			if (sent >= max) return;
			const at = now();
			const last = lastSent.get(report.message);
			if (last !== undefined && at - last < REPEAT_WINDOW_MS) return;
			lastSent.set(report.message, at);
			sent += 1;
			try {
				void send(report);
			} catch {
				// a reporter never reports itself
			}
		}
	};
}

/** The reporter of one page load as the hooks call it: what broke becomes a report, within the reporter's caps. */
export function createBrowserReporter(
	send: (report: ClientErrorReport) => unknown
): (input: BrowserErrorInput) => void {
	const reporter = createErrorReporter({ send });
	return ({ error, kind, routeId, pathname, reference }) =>
		reporter.report(clientErrorReport(error, kind, routeId ?? reportRoute(pathname), reference));
}
