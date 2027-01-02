/**
 * The server's `handleError` (hooks.server.ts): an unexpected error is one JSON log line with the request's
 * correlation id, the route id (never the URL), the status, the error's name and its stack; the page gets the
 * same safe message as before and the id as its `reference`, which the error page shows.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleError } from '../../../src/hooks.server.ts';
import { eventFrom } from '../../support/server-event-fakes.ts';

const ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
let write: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
	write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
});
afterEach(() => vi.restoreAllMocks());

const event = eventFrom<Parameters<typeof handleError>[0]['event']>({
	locals: { correlationId: ID },
	// @ts-expect-error a made-up route id: the log only copies it
	route: { id: '/(app)/leads/[[id]]' as const },
	url: new URL('http://app/leads/4a1f?q=asha@example.com')
});

describe('handleError', () => {
	it('handleError logs and returns the reference', async () => {
		const err = new TypeError('cannot read properties of undefined');
		err.stack = `TypeError: cannot read properties of undefined (asha@example.com)\n    at load (http://app/leads/4a1f?q=asha@example.com:1:2)`;
		const answer = await handleError({ kind: 'unknown', error: err, event });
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
		// the stack carries an email and a query string: the line carries neither (log.ts scrubs them)
		const raw = String(write.mock.calls[0]![0]);
		expect(raw).toContain('at load');
		expect(raw).not.toContain('asha@example.com');
		expect(raw).not.toContain('?q=');
	});

	it("the BFF's own 5xx error() (Go down, session renewal, tenant) is logged and gets a reference (review I3)", async () => {
		const answer = await handleError({
			kind: 'app',
			error: { status: 503, message: 'Could not reach the server' },
			event
		});
		// Kit merges this over the error's own body: the page keeps its status and message and shows the reference
		expect(answer).toEqual({ reference: ID });
		const line = JSON.parse(String(write.mock.calls[0]![0])) as Record<string, unknown>;
		expect(line).toMatchObject({
			level: 'error',
			correlation_id: ID,
			route: '/(app)/leads/[[id]]',
			status: 503,
			error_name: 'app'
		});
		expect(line).not.toHaveProperty('error_message');
	});

	it('an expected 4xx error() is not logged and keeps its own body', async () => {
		const answer = await handleError({
			kind: 'app',
			error: { status: 404, message: 'Could not load the lead' },
			event
		});
		expect(answer).toBeUndefined();
		expect(write).not.toHaveBeenCalled();
	});

	it('a not-found is an info line, never warn: a scanner cannot drown the alerts (review M1)', async () => {
		await handleError({
			kind: 'framework',
			error: { status: 404, message: 'Not found: /x' },
			event: { ...event, route: { id: null } }
		});
		const line = JSON.parse(String(write.mock.calls[0]![0])) as Record<string, unknown>;
		expect(line.level).toBe('info');
		expect(line.status).toBe(404);
		expect(line).not.toHaveProperty('route');
		// Kit's not-found message names the path, which may carry a record's id
		expect(String(write.mock.calls[0]![0])).not.toContain('/x');
	});
});
