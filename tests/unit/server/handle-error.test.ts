/**
 * The server's `handleError` (hooks.server.ts): an unexpected error is one JSON log line with the request's
 * correlation id, the route id (never the URL), the status, the error's name and its stack; the page gets the
 * same safe message as before and the id as its `reference`, which the error page shows.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleError } from '../../../src/hooks.server.ts';

const ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
let write: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
	write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
});
afterEach(() => vi.restoreAllMocks());

const event = {
	locals: { correlationId: ID },
	route: { id: '/(app)/leads/[[id]]' },
	url: new URL('http://app/leads/4a1f?q=asha@example.com')
};

describe('handleError', () => {
	it('handleError logs and returns the reference', async () => {
		const err = new TypeError('cannot read properties of undefined');
		const answer = await handleError({ kind: 'unknown', error: err, event: event as never });
		// Kit keeps its own status and message (500, "Internal Error"): the answer adds the reference only
		expect(answer).toEqual({ reference: ID });
		const lines = write.mock.calls.map(
			(c: unknown[]) => JSON.parse(String(c[0])) as Record<string, unknown>
		);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({
			level: 'error',
			correlation_id: ID,
			route: '/(app)/leads/[[id]]',
			status: 500,
			error_name: 'TypeError',
			error_message: 'cannot read properties of undefined'
		});
		expect(String(lines[0]!.stack)).toContain('TypeError');
		const raw = String(write.mock.calls[0]![0]);
		expect(raw).not.toContain('4a1f');
		expect(raw).not.toContain('asha@example.com');
	});

	it('an expected error() is not logged and keeps its own body', async () => {
		const answer = await handleError({
			kind: 'app',
			error: { status: 404, message: 'Could not load the lead' },
			event: event as never
		});
		expect(answer).toBeUndefined();
		expect(write).not.toHaveBeenCalled();
	});

	it('a not-found is a warn line, not an error', async () => {
		await handleError({
			kind: 'framework',
			error: { status: 404, message: 'Not found: /x' },
			event: { ...event, route: { id: null } } as never
		});
		const line = JSON.parse(String(write.mock.calls[0]![0])) as Record<string, unknown>;
		expect(line.level).toBe('warn');
		expect(line.status).toBe(404);
		expect(line).not.toHaveProperty('route');
		// Kit's not-found message names the path, which may carry a record's id
		expect(String(write.mock.calls[0]![0])).not.toContain('/x');
	});
});
