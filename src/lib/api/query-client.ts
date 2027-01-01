/**
 * TanStack Query clients — ONE factory (`createQueryClient`) holds the
 * defaults; who gets which instance is decided here too:
 *
 *   browser: one long-lived client for the whole tab (`renderQueryClient`
 *            returns it; the session guard and `clearUserBrowserState` act on it).
 *   server:  a fresh client per request (`renderQueryClient` builds one and
 *            drops it when the render ends). The Node process renders every
 *            user's pages, so a shared server cache hands one user's data
 *            (capabilities seeded from `initialData`) to the next user's HTML.
 *   Both start with the first screen the page's load read (`first-screen.ts`, `page.data.firstScreen`):
 *            the server renders it, the browser hydrates the same answers.
 *
 * Mount in (app)/+layout.svelte via:
 *   const client = renderQueryClient();
 *   <QueryClientProvider {client}>…</QueryClientProvider>
 * Everything else reaches the client through `useQueryClient()` (context).
 * `check-query-client-per-request` keeps it that way.
 *
 * Retry policy (per spec §B.1.1):
 *   - NetworkError / ServerError: up to 2 retries (transport fault, retryable)
 *   - TimeoutError: ONE retry (queries are GETs; a hung read is worth one more try)
 *   - RateLimitError (429): ONE retry after its Retry-After (capped at 10 s, spaced 150 ms apart from the
 *     other refused reads: `createRateLimitGate`); refused again, the error shows
 *     with the wait ("Try again in N seconds")
 *   - AuthError: no retry (401 = not authed, 403 = not permitted)
 *   - Everything else: no retry (4xx are caller faults)
 * Mutations are never auto-retried (not idempotent by default).
 *
 * Global error surfacing (TanStack canon — see "Render Optimizations" docs):
 *   - QueryCache.onError fires for EVERY background query failure. We toast
 *     only when the query already has prior data (background refetch failed
 *     while user is looking at stale-but-rendered data). Fresh-load failures
 *     are surfaced by the component's own isError branch.
 *   - MutationCache.onError fires for EVERY mutation failure. We toast unless
 *     the mutation opts out via `meta: { skipErrorToast: true }` (`inlineErrors`) AND still
 *     has an observer: the component that renders the error inline. A mutation nobody observes
 *     any more (the consumer unmounted, or a later `mutate()` of the same consumer superseded
 *     it) has no inline surface left, so it toasts like any other. One rule, no per-page cases.
 */
import { ALREADY_APPLIED } from './already-applied.ts';
import {
	QueryClient,
	QueryCache,
	MutationCache,
	hydrate,
	notifyManager,
	useQueryClient,
	type DehydratedState,
	type Mutation
} from '@tanstack/svelte-query';
import { onDestroy } from 'svelte';
import { browser } from '$app/env';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { toast } from '#lib/components/ui/index.ts';
import {
	describeError,
	NetworkError,
	ConflictError,
	NotFoundError,
	ServerError,
	RateLimitError,
	AuthError,
	TimeoutError,
	StepUpRequiredError
} from './api-errors';
import { createStepUpSignal, type StepUpSignal } from './step-up-signal.svelte';
import { exitOperatorScope, scopeChangedElsewhere } from './operator-scope';
import { navigateHard } from './hard-reset';
import { RATE_LIMIT_RETRY_SPACING_MS, rateLimitWaitMs } from './rate-limit';
import { createSessionGuard } from './session-guard';
import { clearCarts } from '#lib/utils/marketplace-cart-storage.ts';
import { clearSessionReads } from '#lib/utils/session-reads.ts';

/**
 * Exponential back-off of TanStack's default (1 s, 2 s, ... up to 30 s) for a transport fault.
 */
const defaultDelay = (failureCount: number): number => Math.min(1000 * 2 ** failureCount, 30_000);

/**
 * The wait before a refused read (429) is asked again: its `Retry-After` (1 s when it sent none), capped, and
 * after the previous refused read's slot, so a screen whose queries were all refused together does not fire
 * them all again in the same instant (a retry storm that would be refused again). One gate per client.
 */
function createRateLimitGate(now: () => number = Date.now) {
	let nextSlotAt = 0;
	return (err: RateLimitError): number => {
		const at = Math.max(now() + rateLimitWaitMs(err), nextSlotAt);
		nextSlotAt = at + RATE_LIMIT_RETRY_SPACING_MS;
		return at - now();
	};
}

// Observer results reach the screen in the order they happened. The Svelte adapter applies a mutation's result as the
// snapshot taken when it happened, on the notify manager's schedule; on TanStack's default (a 0 ms timer per batch) a
// later snapshot can be applied first (a timer set during a click came due after the one set when the answer arrived),
// and a stale `pending` landed over the `error` for good: a confirm stuck busy with nothing in flight. Microtasks keep
// their order and run before the next paint. Set once, for the process: configuration, not per-request state. In
// svelte-query 6.1.33 only `createMutation` goes through `notifyManager.batchCalls` (queries apply synchronously):
// re-check this at the next adapter upgrade (pinned by query-client.test.ts on the real binding).
notifyManager.setScheduler(queueMicrotask);

/**
 * Each client's session guard, for a call that goes to Go without TanStack (an import's dry run: it writes nothing, so it
 * is no mutation): keyed by the client, so it lives exactly as long as the client and no request sees another's.
 */
const GUARDS = new WeakMap<QueryClient, (error: unknown) => boolean>();

/** The session guard of `client` (true: the error ended the session or the scope, and is handled); none for a client
 * this module did not make. */
export function sessionGuardOf(client: QueryClient): (error: unknown) => boolean {
	return (error) => GUARDS.get(client)?.(error) ?? false;
}

/** The session guard of the page's client: what a direct call hands its failure to, before it shows it. */
export function useSessionGuard(): (error: unknown) => boolean {
	return sessionGuardOf(useQueryClient());
}

/** Each client's step-up signal, keyed like the session guard: no request or tab sees another's. */
const STEP_UPS = new WeakMap<QueryClient, StepUpSignal>();

export function stepUpSignalOf(client: QueryClient): StepUpSignal {
	let signal = STEP_UPS.get(client);
	if (!signal) STEP_UPS.set(client, (signal = createStepUpSignal()));
	return signal;
}

/** The step-up signal of the page's client: what the company banner shows. */
export function useStepUpSignal(): StepUpSignal {
	return stepUpSignalOf(useQueryClient());
}

/** A client with the app's defaults and the session guard wired to it. */
export function createQueryClient(): QueryClient {
	const rateLimitDelay = createRateLimitGate();
	const sessionGuard = createSessionGuard({
		// Targets are internal constants plus an encoded `next`; resolve() takes route ids, not query strings.
		// lint-allow navigation-without-resolve -- internal constants plus an encoded `next`; resolve() takes route ids, not query strings
		goto: (url) => goto(url),
		clearCache: () => clearUserBrowserState(),
		notify: (message) => toast.error(message),
		exitScope: () => exitOperatorScope(),
		leaveScope: (sentAs) => navigateHard('/operator/tenants', 'scope', client, 'refusal', sentAs),
		// A refusal this tab did not cause: the one foreign-change path (hard reset, own change excepted).
		foreignChange: (sentAs) => void scopeChangedElsewhere(client, 'refusal', 'context', sentAs),
		location: () => window.location
	});

	const mutationCache = new MutationCache({
		onError: (error, _vars, _ctx, mutation) => {
			// Session errors (401) redirect to /signin; no toast on the way out.
			if (sessionGuard.handle(error)) return;
			// A write answering 404 means the record left this person's view (ADR 0076 W1-W3: outside the
			// scope is the same answer as unknown, writes included): re-read what is on screen, so a detail shows
			// its not-found state and a list drops the row. The error line itself still follows.
			// `tenant_not_found` (entering a company that does not exist) is about no record on screen: no re-read.
			if (error instanceof NotFoundError && error.code !== 'tenant_not_found')
				void client.invalidateQueries({ refetchType: 'active' });
			// The write was saved by an earlier send: show the records as they now stand.
			if (error instanceof ConflictError && error.code === ALREADY_APPLIED)
				void client.invalidateQueries({ refetchType: 'active' });
			const observed = observers.has(mutation);
			// A write after the step-up window: the banner asks for the code (no toast on top of it), for an
			// inline form too, unless that form asks itself.
			if (error instanceof StepUpRequiredError) {
				if (!(mutation.meta?.ownStepUp === true && observed)) stepUpSignalOf(client).raise();
				return;
			}
			// Inline errors: the observing component shows it (see the header).
			if (mutation.meta?.skipErrorToast === true && observed) return;
			toast.error(describeError(error));
		}
	});
	// Observer count per mutation, from the cache's own events: a MutationObserver attaches on
	// `mutate()` and detaches on unmount, `reset()` and when a later `mutate()` replaces it.
	const observers = new Map<Mutation<unknown, unknown, unknown, unknown>, number>();
	mutationCache.subscribe((event) => {
		if (event.type !== 'observerAdded' && event.type !== 'observerRemoved') return;
		const count = (observers.get(event.mutation) ?? 0) + (event.type === 'observerAdded' ? 1 : -1);
		if (count > 0) observers.set(event.mutation, count);
		else observers.delete(event.mutation);
	});

	const client: QueryClient = new QueryClient({
		queryCache: new QueryCache({
			onError: (error, query) => {
				if (sessionGuard.handle(error)) return;
				if (error instanceof StepUpRequiredError) return stepUpSignalOf(client).raise();
				// Only surface background refetch failures — fresh-load errors
				// are already rendered by the component via query.isError.
				if (query.state.data !== undefined) {
					toast.error(`Couldn't refresh: ${describeError(error)}`);
				}
			}
		}),
		mutationCache,
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				gcTime: 5 * 60_000,
				retry: (failureCount, error) => {
					if (error instanceof AuthError) return false;
					if (error instanceof TimeoutError || error instanceof RateLimitError)
						return failureCount < 1;
					if (error instanceof NetworkError || error instanceof ServerError) {
						return failureCount < 2;
					}
					return false;
				},
				retryDelay: (failureCount, error) =>
					error instanceof RateLimitError ? rateLimitDelay(error) : defaultDelay(failureCount),
				refetchOnWindowFocus: true,
				refetchOnReconnect: true
			},
			mutations: {
				retry: false
			}
		}
	});
	GUARDS.set(client, sessionGuard.handle);
	return client;
}

/**
 * The short-lived client a page's load prefetches its first screen into (`first-screen.ts`), then dehydrates and
 * drops. Bare on purpose: none of the app's reactions (the session guard, toasts) belong to a read made before the
 * page exists, and a failed read is not retried (the page's own query reads it again).
 */
export function createPrefetchClient(): QueryClient {
	return new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } }
	});
}

// The tab's client, created on first use. Browser only: never assigned on the server.
let browserClient: QueryClient | undefined;

/**
 * The client for the current render. Call during component initialisation
 * (it registers the server-side teardown). It starts with the first screen the page's load read
 * (`first-screen.ts`): on the server for the HTML, in the browser for the hydration of that HTML.
 */
export function renderQueryClient(): QueryClient {
	const client = browser ? (browserClient ??= createQueryClient()) : createQueryClient();
	hydrate(client, (page.data as { firstScreen?: DehydratedState }).firstScreen ?? {});
	if (browser) return client;
	// Queries never fetch during SSR (the load read the first screen), but the cache holds this
	// request's data and gc timers; drop both once the render is done.
	onDestroy(() => client.clear());
	return client;
}

/**
 * Clear everything user-specific the browser holds: the query cache and what this tab already read
 * in the session (the service worker stores nothing private; an impersonation session is held by the
 * BFF alone, in an httpOnly cookie). The ONE
 * implementation behind logout, the session guard and arrival on an auth page
 * (a session ended by a server redirect never ran the client guard).
 */
export function clearUserBrowserState(): void {
	browserClient?.clear();
	clearSessionReads();
	clearCarts();
}
