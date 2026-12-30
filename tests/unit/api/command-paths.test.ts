/**
 * The compile-time half of retry safety: `npm run check` fails here if a write to a route that requires
 * `X-Command-Id` starts to compile without it (the unused `@ts-expect-error`), or an ordinary write stops compiling.
 */
import { describe, expectTypeOf, it } from 'vitest';
import type { NeedsCommandId } from '#lib/api/command-paths.ts';
import { api } from '#lib/api/bff-client.ts';
import { commandHeader } from '#lib/api/command-header.ts';

// Never called: only the compiler reads it.
export function refused(id: string, built: string) {
	// @ts-expect-error: a required route, no header
	void api.post('/v1/orders/cheques', {});
	// @ts-expect-error: options without the header
	void api.post('/v1/orders/cheques', {}, { resendSafe: true });
	// @ts-expect-error: a path the compiler knows nothing about may be a required route
	void api.post(built, {});
	// @ts-expect-error: an interpolated segment may complete a required route
	void api.post(`/v1/orders/${id}`, {});
	// @ts-expect-error: a placeholder glued to the end of a segment may complete a required route
	void api.post(`/v1/orders${built}`, {});
	// @ts-expect-error: a placeholder glued to the start of a segment
	void api.post(`/v1/orders/${id}-x`, {});
	// @ts-expect-error: a placeholder glued before the first literal
	void api.post(`${built}approve`, {});
	// @ts-expect-error: a query does not change the route
	void api.post('/v1/orders/cheques?x=1', {});
	// @ts-expect-error: nor does a trailing slash
	void api.post('/v1/orders/cheques/', {});
	// @ts-expect-error: bff-client.ts adds the leading slash
	void api.post('v1/orders/cheques', {});
	void api.post('/v1/orders/cheques', {}, { headers: commandHeader(id) });
	void api.post('/v1/saved-views', {});
}

describe('which writes require X-Command-Id', () => {
	it('is read from the contract, per method', () => {
		expectTypeOf<NeedsCommandId<'post', '/v1/orders/cheques'>>().toEqualTypeOf<true>();
		expectTypeOf<NeedsCommandId<'delete', '/v1/orders/cheques'>>().toEqualTypeOf<false>();
		expectTypeOf<NeedsCommandId<'post', '/v1/saved-views'>>().toEqualTypeOf<false>();
	});
});
