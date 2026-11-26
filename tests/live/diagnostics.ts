/**
 * The pure parts of the live suite's helpers: what a response counts as, which 4xx a test may allow, which console
 * lines are noise, and the names of the records a run creates. No Playwright import, so they are unit-tested
 * (tests/unit/live/diagnostics.test.ts) and `helpers.ts` only wires them to the browser.
 */

/** What a page saw while a test ran. */
export interface Diagnostics {
	consoleErrors: string[];
	pageErrors: string[];
	/** `METHOD /path -> status` of every /api/ answer with status >= 400, split by class. */
	api4xx: string[];
	api5xx: string[];
}

/**
 * A 4xx a test accepts: the exact line (`'GET /api/v1/orders -> 404'`), or, where an id sits in the path, a method,
 * a pattern for the WHOLE path and a status. Never a prefix: an entry names one answer, not everything under it.
 */
export type Allowed4xx = string | { method: string; path: RegExp; status: number };

/** The answer of the app's own API that a test must know about, or null (not an /api/ path, or under 400). */
export function classifyResponse(
	method: string,
	pathname: string,
	status: number
): { kind: '4xx' | '5xx'; line: string } | null {
	if (!pathname.startsWith('/api/') || status < 400) return null;
	return { kind: status >= 500 ? '5xx' : '4xx', line: `${method} ${pathname} -> ${status}` };
}

/**
 * Chrome logs every failed network request as a console error. Those are the same facts as `api4xx` / `api5xx`, so
 * they are not counted twice.
 */
export function consoleErrorsThatCount(messages: readonly string[]): string[] {
	return messages.filter((m) => !/Failed to load resource/i.test(m));
}

const LINE = /^(\S+) (\S+) -> (\d+)$/;

function allows(entry: Allowed4xx, line: string): boolean {
	if (typeof entry === 'string') return entry === line;
	const parsed = LINE.exec(line);
	if (!parsed) return false;
	const [, method, path, status] = parsed;
	// the pattern must cover the WHOLE path, anchored or not
	const whole = new RegExp(`^(?:${entry.path.source})$`, entry.path.flags.replace(/[gy]/g, ''));
	return method === entry.method && whole.test(path!) && Number(status) === entry.status;
}

/** Everything in `d` that fails a test: page errors, counted console errors, any 5xx, and 4xx not in `allow`. */
export function unexpected(d: Diagnostics, allow: readonly Allowed4xx[] = []) {
	return {
		pageErrors: d.pageErrors,
		consoleErrors: consoleErrorsThatCount(d.consoleErrors),
		api5xx: d.api5xx,
		unexpected4xx: d.api4xx.filter((line) => !allow.some((entry) => allows(entry, line)))
	};
}

/**
 * One best-effort cleanup step (an afterAll deactivating a record the suite made). It never fails the run, but a
 * step that did not work leaves a `live-*` record active: say which, so an owner can find and deactivate it.
 */
export async function cleanup(what: string, step: () => Promise<unknown>): Promise<void> {
	try {
		await step();
	} catch (err) {
		const why = err instanceof Error ? err.message.split('\n')[0] : String(err);
		console.warn(`live cleanup: ${what} was left active (${why})`);
	}
}

/** `yyyymmddHHMMss` of now (UTC). */
function stamp(): string {
	return new Date().toISOString().replace(/\D/g, '').slice(0, 14);
}

/**
 * The id of this run, `live-<yyyymmddHHMMss>`: one value for the whole run (global setup puts it in the
 * environment the workers inherit), so every record of one run shares it and an owner can find them.
 */
export function runId(): string {
	process.env.LK_LIVE_RUN_ID ??= `live-${stamp()}`;
	return process.env.LK_LIVE_RUN_ID;
}

const addressBase = Math.floor(Math.random() * 256);
let addressCount = 0;

/**
 * A client address of its own, for one test's browser (sent as `X-Forwarded-For`; the live web server reads it, see
 * playwright.live.config.ts). Go rate-limits every API call per client address, 10 a second with a burst of 60: with
 * the whole suite on one address (the BFF's own) the suite empties that one bucket itself, and shares it with anyone
 * else using the same Go. Real people each have an address; so does each test. Private range, never routed.
 */
export function clientAddress(): string {
	addressCount++;
	return `10.${addressBase}.${(addressCount >> 8) & 255}.${addressCount & 255}`;
}

/** A record name of this run:`live-<yyyymmddHHMMss>-<what>`. */
export const liveName = (what: string): string => `${runId()}-${what}`;

/** An email for a suite-created user. Unique per run and per `what`; the domain Go's dev data uses. */
export const liveEmail = (what: string): string => `${liveName(what)}@leadkart.local`;
