/**
 * One correlation id per request, from the edge through the BFF and its proxy to Go (spec call 3). The edge (Caddy)
 * stamps `x-request-id` (`header_up X-Request-Id {http.request.uuid}`, overwriting whatever the client sent); the BFF
 * keeps it only in that exact format (a lower-case v4 UUID) and only behind the edge (`ADDRESS_HEADER` set: the same
 * switch that makes adapter-node trust the edge's address), else it mints one. The id
 * is `event.locals.correlationId`, the `x-correlation-id` response header, the `X-Correlation-ID` of every Go call
 * (`goFetch`, `goAuthFetch`, the proxy) and the `reference` an error page shows; Go logs the same id: the join.
 */
import type { Handle } from '@sveltejs/kit/hooks';
import { getRequestEvent } from '$app/server';
import { config } from './config.ts';

export const CORRELATION_HEADER = 'x-correlation-id';
const EDGE_REQUEST_ID = 'x-request-id';

/** The one shape the edge mints (`{http.request.uuid}`, like `crypto.randomUUID()`): a lower-case v4 UUID. */
const EDGE_ID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The edge's `x-request-id` when `trusted` and in the edge's strict format; else a fresh UUID. */
export function correlationIdFor(request: Request, trusted: boolean): string {
	const edge = request.headers.get(EDGE_REQUEST_ID);
	if (trusted && edge !== null && EDGE_ID_FORMAT.test(edge)) return edge;
	return crypto.randomUUID();
}

/** The id of the request being served; none outside a request (a script, a unit test). */
export function currentCorrelationId(): string | undefined {
	try {
		return getRequestEvent().locals.correlationId;
	} catch {
		return undefined;
	}
}

/** The route id of the request being served (never its URL); none outside a request or off a route. */
export function currentRouteId(): string | undefined {
	try {
		return getRequestEvent().route.id ?? undefined;
	} catch {
		return undefined;
	}
}

/**
 * First in the handle sequence: the id goes on `locals` before anything runs, and on every response, a redirect's
 * included (`Response.redirect` headers are immutable: such an answer is copied).
 */
export const correlationHandle: Handle = async ({ event, resolve }) => {
	const id = correlationIdFor(event.request, config.ADDRESS_HEADER !== undefined);
	event.locals.correlationId = id;
	const response = await resolve(event);
	try {
		response.headers.set(CORRELATION_HEADER, id);
		return response;
	} catch (err) {
		if (!(err instanceof TypeError)) throw err;
		const copy = new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: new Headers(response.headers)
		});
		copy.headers.set(CORRELATION_HEADER, id);
		return copy;
	}
};
