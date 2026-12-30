/**
 * The first screen, rendered by the server (owner 2026-12-10, first-load performance): a page's universal load
 * (`+page.ts`) reads what its first screen shows, so the server's HTML carries the content and not a skeleton. The
 * largest paint is then in the first response instead of after the scripts, the hydration and a round trip.
 *
 * TanStack Query's server-rendering pattern (prefetch, dehydrate, hydrate): the load prefetches into a short-lived
 * client and hands the dehydrated cache to the page (`data.firstScreen`); `renderQueryClient()` hydrates it into the
 * render's client, so every query a component creates for the same key starts with the answer. Chosen over
 * `initialData` (which must be threaded into each query, deep in the feature components) and over the client living
 * in the layout's data (the (app) layout that provides the client is frozen).
 *
 * The reads go where every read goes, through the BFF route (`/api/...`): Kit's load `fetch` calls it in-process with
 * the request's cookies, and the read carries the fingerprint of the context the (app) layout loaded for, as the
 * committed page's reads do (`bff-client.ts` `LoadTransport`). Go is never called from here.
 *
 *   server             reads within `FIRST_SCREEN_BUDGET_MS`; Kit inlines each answer into the HTML
 *   browser, hydrating the same load replays those answers (an already-aborted signal: never a second request)
 *   browser, started   nothing: a later navigation renders and reads as it always did
 *
 * A read that fails (Go down, 401, 403, 409 scope, a slow answer) is simply not in the cache: the page renders its
 * loading state and the component's query reads it, as before. A load never throws for it, nor for a plan that throws.
 * The server logs each failure (`[first-screen]`: route id, the query's name, the outcome: timeout, status and problem
 * code, a contract mismatch; the trace id when there is one; never a body, a header or a query string), so a
 * systematic failure (a fingerprint regression answering 409 everywhere, a slow Go) shows in the logs and not only as
 * lost speed. A slow Go turns the reads off for a while (`seed-breaker.ts`: 3 loads in a row out of time, 30 s off,
 * then one load tries).
 *
 * The answers are dated by the clock of the side that hydrates them: the browser replays the load and builds its own
 * cache from the replay, so a browser clock ahead of the server's never makes them stale on arrival.
 */
import { browser } from '$app/env';
import { dehydrate, type DehydratedState, type QueryClient } from '@tanstack/svelte-query';
import { deadlineSignal } from './abort.ts';
import { appStarted } from './app-started.ts';
import type { LoadTransport } from './bff-client.ts';
import { nextPageParam, type Page } from './pagination.ts';
import { createPrefetchClient } from './query-client.ts';
import { seedBreaker } from './seed-breaker.ts';

/** How long the server waits for the first screen's reads before it renders without them. */
export const FIRST_SCREEN_BUDGET_MS = 1500;

/** One read of a first screen, ready to prefetch. */
export interface Seed {
	prefetch(client: QueryClient): Promise<void>;
}

/** A query's key and read (the same pair the component's query uses; `client` for a read shared through the cache). */
export interface SeedRead<T> {
	queryKey: readonly unknown[];
	queryFn: (ctx: { signal: AbortSignal; client: QueryClient }) => Promise<T>;
}

/** A paged list's key and page read (the same pair `createInfiniteList` uses). */
export interface SeedListRead<T, M = unknown> {
	queryKey: readonly unknown[];
	queryFn: (ctx: {
		cursor: string | undefined;
		signal: AbortSignal;
		client: QueryClient;
	}) => Promise<Page<T, M>>;
}

/** A single query of the first screen. */
export function seedQuery<T>(read: SeedRead<T>): Seed {
	return {
		prefetch: (client) =>
			client.prefetchQuery({
				queryKey: read.queryKey,
				queryFn: ({ signal }) => read.queryFn({ signal, client })
			})
	};
}

/** The first page of a paged list (`createInfiniteList`'s cache shape: one page, the first cursor). */
export function seedList<T, M = unknown>(read: SeedListRead<T, M>): Seed {
	return {
		prefetch: (client) =>
			client.prefetchInfiniteQuery({
				queryKey: read.queryKey,
				queryFn: ({ pageParam, signal }) =>
					read.queryFn({ cursor: pageParam as string | undefined, signal, client }),
				initialPageParam: undefined as string | undefined,
				getNextPageParam: nextPageParam
			})
	};
}

/**
 * What a page's plan sees: the layouts' data (capabilities, the context), the page's URL and route params (what its
 * queries' keys are made of) and the transport its reads go out with.
 */
export interface FirstScreenContext<
	D,
	P extends Record<string, string | undefined> = Record<string, string>
> {
	readonly data: D;
	readonly url: URL;
	readonly params: P;
	readonly via: LoadTransport;
}

/** What a seeding load adds to the page's data. */
export interface FirstScreenData {
	firstScreen?: DehydratedState;
}

/** The parts of a load event the first screen uses. */
interface FirstScreenEvent<D, P> {
	fetch: LoadTransport['fetch'];
	parent: () => Promise<D>;
	url: URL;
	params: P;
	route: { id: string | null };
}

/** What the server logs for a read that is not in the first screen: no body, header, id or query string. */
type SeedFailure =
	| { outcome: 'timeout' }
	| { outcome: 'parse'; traceId?: string }
	| { outcome: 'status'; status: number; code?: string; traceId?: string }
	| { outcome: 'transport'; error: string };

/** The error's own fields, read by name (an abort's `DOMException` is no `ApiError`). */
function failureOf(error: unknown): SeedFailure {
	const e = (error ?? {}) as {
		name?: unknown;
		status?: unknown;
		code?: unknown;
		traceId?: unknown;
	};
	const traceId = typeof e.traceId === 'string' ? { traceId: e.traceId } : {};
	if (e.name === 'TimeoutError') return { outcome: 'timeout' };
	if (e.name === 'SchemaError') return { outcome: 'parse', ...traceId };
	if (typeof e.status === 'number')
		return {
			outcome: 'status',
			status: e.status,
			...(typeof e.code === 'string' ? { code: e.code } : {}),
			...traceId
		};
	return { outcome: 'transport', error: nameOf(error) };
}

/** An error's class name, read by name (a plan's error is any code's, never an `ApiError`). */
function nameOf(error: unknown): string {
	const name = (error as { name?: unknown } | null)?.name;
	return typeof name === 'string' ? name : 'unknown';
}

/** A query's name in the log: its key's root (the feature's word, never an id or a filter). */
function queryName(queryKey: readonly unknown[]): string {
	return typeof queryKey[0] === 'string' ? queryKey[0] : 'query';
}

function logFailedSeeds(client: QueryClient, route: string | null): void {
	for (const query of client.getQueryCache().getAll()) {
		if (query.state.status !== 'error') continue;
		console.warn('[first-screen] read left out', {
			route,
			query: queryName(query.queryKey),
			...failureOf(query.state.error)
		});
	}
}

/**
 * A page's load: prefetch the reads `plan` names and hand them to the page. On the server within the budget; in the
 * browser only while the first page hydrates (replaying the server's answers). Never throws for a failed read.
 */
export async function loadFirstScreen<
	D extends { scopeContext?: string },
	P extends Record<string, string | undefined>
>(
	event: FirstScreenEvent<D, P>,
	plan: (ctx: FirstScreenContext<D, P>) => readonly Seed[]
): Promise<FirstScreenData> {
	if (browser && appStarted()) return {};
	const data = await event.parent();
	if (!browser && !seedBreaker.allow()) return {};
	const deadline = browser ? undefined : deadlineSignal(undefined, FIRST_SCREEN_BUDGET_MS);
	const via: LoadTransport = {
		fetch: event.fetch,
		scopeContext: data.scopeContext,
		signal: deadline?.signal ?? AbortSignal.abort()
	};
	const client = createPrefetchClient();
	let seeds: readonly Seed[] = [];
	try {
		seeds = plan({ data, url: event.url, params: event.params, via });
		// prefetch never rejects: a failed read leaves no query behind (only answered ones are dehydrated)
		await Promise.all(seeds.map((seed) => seed.prefetch(client)));
		if (!browser) logFailedSeeds(client, event.route.id);
		return { firstScreen: dehydrate(client) };
	} catch (error) {
		// a plan is code: one that throws is a bug to see in the logs, never a page that fails
		if (!browser)
			console.warn('[first-screen] plan failed', {
				route: event.route.id,
				outcome: 'plan',
				error: nameOf(error)
			});
		return {};
	} finally {
		if (deadline) {
			seedBreaker.record(seeds.length === 0 ? 'none' : deadline.timedOut() ? 'timeout' : 'ok');
			deadline.dispose();
		}
		client.clear();
	}
}
