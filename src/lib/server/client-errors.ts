/**
 * Browser error intake (`POST /api/client-errors`, the route file runs these in order: same origin, the rate, the
 * body). A report is one `error` log line with `kind: "client"`, the reference the page showed (so a person's
 * screenshot finds the line) and the request's correlation id. Its route is checked to be a path (no query, no
 * fragment, no host) and every id segment is replaced again here, whatever the browser sent.
 *
 * No session and no `lk_csrf` cookie: the sign-in page, the legal pages and a session that ended report too (the
 * cookie exists only after sign-in). What keeps another site out is the browser's own word that the call is
 * same-origin (`Sec-Fetch-Site`, else an `Origin` equal to the app's) and a JSON content type, which a cross-site
 * page can send only after a CORS preflight this app never answers.
 *
 * The rate is 30 reports a minute per client (an IPv6 client is its /64, which it can rotate through freely), and 300
 * a minute in all: in-memory token buckets, the BFF runs as one replica, like the rest of its in-memory state. The
 * table of clients is bounded: the least recently used goes first. What the ceiling refused is one warn line when it
 * lets reports through again.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { REPORT_LIMITS, reportRoute } from '#lib/utils/error-reporter.ts';
import { readBodyCapped } from './body-limits.ts';
import { validClientAddress } from './client-address.ts';
import { jsonError } from './http.ts';
import { log } from './log.ts';

export const CLIENT_REPORTS_PER_MINUTE = 30;
/** Every client together: a flood from many addresses still writes at most this many lines a minute. */
export const ALL_CLIENT_REPORTS_PER_MINUTE = 300;
const MINUTE_MS = 60_000;
/** A report is a few kilobytes at most (the caps below); anything larger is not one. */
const MAX_REPORT_BYTES = 16 * 1024;
const MAX_ADDRESSES = 10_000;

const reportSchema = z
	.object({
		message: z.string().min(1).max(REPORT_LIMITS.message),
		stack: z.string().max(REPORT_LIMITS.stack).optional(),
		route: z
			.string()
			.max(REPORT_LIMITS.route)
			.regex(/^\/[^?#\s]*$/),
		reference: z.uuid().optional(),
		kind: z.enum(['error', 'rejection', 'handle'])
	})
	.strict();

export type ClientErrorBody = z.infer<typeof reportSchema>;

export interface ReportLimiter {
	/** Takes one report for `key` at `now`: 0 when it may go, else the seconds until one may. */
	take(key: string, now?: number): number;
	size(): number;
}

interface Bucket {
	tokens: number;
	at: number;
}

/** A token bucket of `perMinute`: `take` answers 0 when a token was taken, else the seconds until one is back. */
function tokenBucket(perMinute: number, now: number): Bucket & { take(now: number): number } {
	const perMs = perMinute / MINUTE_MS;
	return {
		tokens: perMinute,
		at: now,
		take(at) {
			const tokens = Math.min(perMinute, this.tokens + (at - this.at) * perMs);
			this.at = at;
			if (tokens >= 1) {
				this.tokens = tokens - 1;
				return 0;
			}
			this.tokens = tokens;
			return Math.max(1, Math.ceil((1 - tokens) / perMs / 1000));
		}
	};
}

export function createReportLimiter({
	perMinute = CLIENT_REPORTS_PER_MINUTE,
	globalPerMinute = ALL_CLIENT_REPORTS_PER_MINUTE,
	maxAddresses = MAX_ADDRESSES,
	onSuppressed = () => {}
}: {
	perMinute?: number;
	globalPerMinute?: number;
	maxAddresses?: number;
	/** Told once, when reports pass the ceiling again, how many it refused meanwhile. */
	onSuppressed?: (count: number) => void;
} = {}): ReportLimiter {
	// Insertion order is recency: a client's bucket is moved to the end each time it reports, so the first key is the
	// least recently used, and eviction is one delete (no sweep).
	const buckets = new Map<string, ReturnType<typeof tokenBucket>>();
	let all: ReturnType<typeof tokenBucket> | undefined;
	let suppressed = 0;
	return {
		take(key, now = Date.now()) {
			let bucket = buckets.get(key);
			if (bucket) {
				buckets.delete(key);
			} else {
				if (buckets.size >= maxAddresses) {
					const oldest = buckets.keys().next().value;
					if (oldest !== undefined) buckets.delete(oldest);
				}
				bucket = tokenBucket(perMinute, now);
			}
			buckets.set(key, bucket);
			const own = bucket.take(now);
			if (own > 0) return own;
			all ??= tokenBucket(globalPerMinute, now);
			const ceiling = all.take(now);
			if (ceiling > 0) {
				suppressed += 1;
				return ceiling;
			}
			if (suppressed > 0) {
				onSuppressed(suppressed);
				suppressed = 0;
			}
			return 0;
		},
		size: () => buckets.size
	};
}

const limiter = createReportLimiter({
	onSuppressed: (count) => log('warn', 'client reports suppressed', { suppressed: count })
});

/**
 * The client a rate is kept for: an IPv4 address as it is (an IPv4-mapped IPv6 one too), an IPv6 address by its /64
 * (one subscriber's prefix: it can rotate through the rest freely).
 */
export function rateKey(address: string): string {
	if (!address.includes(':')) return address;
	const bare = address.toLowerCase().split('%', 1)[0] ?? '';
	const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(bare);
	if (mapped?.[1]) return mapped[1];
	const [head = '', tail] = bare.split('::', 2);
	const left = head === '' ? [] : head.split(':');
	const right = tail === undefined || tail === '' ? [] : tail.split(':');
	const groups =
		tail === undefined
			? left
			: [
					...left,
					...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'),
					...right
				];
	const prefix = groups.slice(0, 4).map((g) => (Number.parseInt(g, 16) || 0).toString(16));
	return `${prefix.join(':')}::/64`;
}

/** Seconds to wait before this client may report again (0: it may now). */
export function clientReportWait(event: Pick<RequestEvent, 'getClientAddress'>): number {
	// An address that cannot be read shares one bucket: it is still limited.
	const address = validClientAddress(() => event.getClientAddress());
	return limiter.take(address === undefined ? 'unknown' : rateKey(address));
}

/**
 * Refuses a report that is not the app's own page's: 403 unless the browser says the call is same-origin
 * (`Sec-Fetch-Site: same-origin`, or, from a browser that does not send it, an `Origin` equal to the app's own), 415
 * unless the body is declared JSON (a cross-site page cannot send that without a preflight). Null when it may go on.
 */
export function sameOriginReport(event: Pick<RequestEvent, 'request' | 'url'>): Response | null {
	const { headers } = event.request;
	const site = headers.get('sec-fetch-site');
	const sameOrigin =
		site !== null ? site === 'same-origin' : headers.get('origin') === event.url.origin;
	if (!sameOrigin) return jsonError(403, 'cross_origin', 'Error reports come from the app itself');
	const type = headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
	if (type !== 'application/json') {
		return jsonError(415, 'unsupported_media_type', 'An error report is JSON');
	}
	return null;
}

/** The report in the body, or null when it is not one (too large, not JSON, outside the caps). */
export async function readClientErrorReport(request: Request): Promise<ClientErrorBody | null> {
	const raw = await readBodyCapped(request, MAX_REPORT_BYTES);
	if (raw === null) return null;
	let json: unknown;
	try {
		json = JSON.parse(new TextDecoder().decode(raw));
	} catch {
		return null;
	}
	const parsed = reportSchema.safeParse(json);
	return parsed.success ? parsed.data : null;
}

/** The report's one log line (the message and the stack are scrubbed by `log`). */
export function logClientError(report: ClientErrorBody, event: Pick<RequestEvent, 'locals'>): void {
	log('error', 'client error', {
		kind: 'client',
		client_kind: report.kind,
		correlation_id: event.locals.correlationId,
		reference: report.reference,
		route: reportRoute(report.route),
		error_name: 'ClientError',
		error_message: report.message,
		stack: report.stack
	});
}
