/**
 * The compile-time half of retry safety: `npm run check` fails here if a write to a route that requires
 * `X-Command-Id` starts to compile without it (the unused `@ts-expect-error`), or an ordinary write stops compiling.
 */
import { describe, expectTypeOf, it } from 'vitest';
import type { NeedsCommandId } from '#lib/api/command-paths.ts';
import { api } from '#lib/api/client.ts';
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
