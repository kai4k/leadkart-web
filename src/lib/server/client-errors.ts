/**
 * Browser error intake (`POST /api/client-errors`, the route file runs these in order: CSRF, the rate, the body). A
 * report is one `error` log line with `kind: "client"`, the reference the page showed (so a person's screenshot finds
 * the line) and the request's correlation id. Its route is checked to be a path (no query, no fragment, no host) and
 * every id segment is replaced again here, whatever the browser sent.
 *
 * The rate is 30 reports a minute per client address, an in-memory token bucket: the BFF runs as one replica, like the
 * rest of its in-memory state. The table of addresses is bounded: full buckets are swept, then the oldest goes.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { REPORT_LIMITS, reportRoute } from '#lib/utils/error-reporter.ts';
import { readBodyCapped } from './body-limits.ts';
import { validClientAddress } from './client-address.ts';
import { log } from './log.ts';

export const CLIENT_REPORTS_PER_MINUTE = 30;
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

export function createReportLimiter({
	perMinute = CLIENT_REPORTS_PER_MINUTE,
	maxAddresses = MAX_ADDRESSES
}: { perMinute?: number; maxAddresses?: number } = {}): ReportLimiter {
	const perMs = perMinute / MINUTE_MS;
	const buckets = new Map<string, { tokens: number; at: number }>();
	const level = (b: { tokens: number; at: number }, now: number) =>
		Math.min(perMinute, b.tokens + (now - b.at) * perMs);
	const makeRoom = (now: number) => {
		for (const [key, b] of buckets) if (level(b, now) >= perMinute) buckets.delete(key);
		while (buckets.size >= maxAddresses) {
			const oldest = buckets.keys().next().value;
			if (oldest === undefined) break;
			buckets.delete(oldest);
		}
	};
	return {
		take(key, now = Date.now()) {
			let bucket = buckets.get(key);
			if (!bucket) {
				if (buckets.size >= maxAddresses) makeRoom(now);
				bucket = { tokens: perMinute, at: now };
				buckets.set(key, bucket);
			}
			const tokens = level(bucket, now);
			bucket.at = now;
			if (tokens >= 1) {
				bucket.tokens = tokens - 1;
				return 0;
			}
			bucket.tokens = tokens;
			return Math.max(1, Math.ceil((1 - tokens) / perMs / 1000));
		},
		size: () => buckets.size
	};
}

const limiter = createReportLimiter();

/** Seconds to wait before this client address may report again (0: it may now). */
export function clientReportWait(event: Pick<RequestEvent, 'getClientAddress'>): number {
	// An address that cannot be read shares one bucket: it is still limited.
	const address = validClientAddress(() => event.getClientAddress()) ?? 'unknown';
	return limiter.take(address);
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
