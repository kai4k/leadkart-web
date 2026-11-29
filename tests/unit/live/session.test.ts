import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSavedSession, inOwnContext, keepLatestState } from '../../live/session.ts';

/**
 * A live spec file's saved session. Go rotates the refresh token on every refresh and reads a second
 * presentation of an old one as reuse, which revokes the whole family. A spec file opens a new browser context for
 * every test, each from the saved state; so after a test the context's cookies (the rotated token) must be written
 * back, or the next context presents the old copy as soon as a run is longer than the 10-minute access token.
 */

/** Go's refresh-token family: one live token; presenting any other revokes the family for good. */
function fakeGo() {
	const family = { current: 1, revoked: false };
	return {
		get revoked() {
			return family.revoked;
		},
		refresh(presented: number): number {
			if (family.revoked || presented !== family.current) {
				family.revoked = true;
				return presented;
			}
			family.current += 1;
			return family.current;
		},
		get current() {
			return family.current;
		}
	};
}

let dir = '';
let state = '';
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'live-session-'));
	state = join(dir, 'session-x.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A browser context started from the saved state: it holds that token, and a refresh rotates it. */
function openContext(go: ReturnType<typeof fakeGo>) {
	let token = (JSON.parse(readFileSync(state, 'utf8')) as { token: number }).token;
	return {
		refresh: () => (token = go.refresh(token)),
		storageState: ({ path }: { path: string }) => {
			writeFileSync(path, JSON.stringify({ token }));
			return Promise.resolve();
		}
	};
}

describe('a long run of tests, each in a context of its own from the saved state', () => {
	it('never presents an old token when every test hands its newest cookies back', async () => {
		const go = fakeGo();
		writeFileSync(state, JSON.stringify({ token: 1 }));
		for (let test = 0; test < 12; test++) {
			const context = openContext(go);
			context.refresh(); // the test runs past the access token's life: the app refreshes
			await keepLatestState(context, state);
		}
		expect(go.revoked).toBe(false);
	});

	it('is revoked when they do not (the control that makes the case above able to fail)', () => {
		const go = fakeGo();
		writeFileSync(state, JSON.stringify({ token: 1 }));
		for (let test = 0; test < 12; test++) openContext(go).refresh();
		expect(go.revoked).toBe(true);
	});
});

describe('keepLatestState', () => {
	it('writes the context state to the saved path', async () => {
		const storageState = vi.fn(() => Promise.resolve());
		await keepLatestState({ storageState }, state);
		expect(storageState).toHaveBeenCalledWith({ path: state });
	});

	it.each([undefined, { cookies: [], origins: [] }])(
		'writes nothing when the test starts from %j (it is not a saved session)',
		async (fixtureValue) => {
			const storageState = vi.fn(() => Promise.resolve());
			await keepLatestState({ storageState }, fixtureValue);
			expect(storageState).not.toHaveBeenCalled();
		}
	);
});

/** A browser whose contexts record what happened to them. */
function fakeBrowser(connected = true) {
	const log: string[] = [];
	const context = {
		storageState: vi.fn(() => Promise.resolve()),
		close: vi.fn(() => {
			log.push('close');
			return Promise.resolve();
		})
	};
	const newContext = vi.fn(() => Promise.resolve(context));
	return { browser: { isConnected: () => connected, newContext }, context, newContext, log };
}

describe('inOwnContext: a hook that belongs to no test stays inside its own file', () => {
	it('hands the cookies back and closes the context when the work succeeds', async () => {
		const { browser, context } = fakeBrowser();
		const result = await inOwnContext(browser, { storageState: state }, () => Promise.resolve(7));
		expect(result).toBe(7);
		expect(context.storageState).toHaveBeenCalledWith({ path: state });
		expect(context.close).toHaveBeenCalledOnce();
	});

	it('closes the context and rethrows the work error when the work fails', async () => {
		const { browser, context } = fakeBrowser();
		await expect(
			inOwnContext(browser, { storageState: state }, () => Promise.reject(new Error('boom')))
		).rejects.toThrow('boom');
		expect(context.close).toHaveBeenCalledOnce();
	});

	it('does not let a failed save or a failed close hide the work error', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { browser, context } = fakeBrowser();
		context.storageState.mockRejectedValue(
			new Error('Target page, context or browser has been closed')
		);
		context.close.mockRejectedValue(new Error('already closed'));
		await expect(
			inOwnContext(browser, { storageState: state }, () =>
				Promise.reject(new Error('the real failure'))
			)
		).rejects.toThrow('the real failure');
		expect(warn).toHaveBeenCalledOnce();
		// the one best-effort line of the suite (`cleanup`), the same the per-test fixture writes (`keepSession`)
		expect(String(warn.mock.calls[0]![0])).toMatch(
			/^live cleanup: the spec file's saved session .*\(Target page, context or browser has been closed\)$/
		);
		warn.mockRestore();
	});

	it('opens nothing and says why when the browser is already gone', async () => {
		const { browser, newContext } = fakeBrowser(false);
		await expect(inOwnContext(browser, {}, () => Promise.resolve())).rejects.toThrow(
			'the browser was closed before this hook ran'
		);
		expect(newContext).not.toHaveBeenCalled();
	});

	it('writes nothing for a context that does not start from a saved session', async () => {
		const { browser, context } = fakeBrowser();
		await inOwnContext(browser, { storageState: { cookies: [], origins: [] } }, () =>
			Promise.resolve()
		);
		expect(context.storageState).not.toHaveBeenCalled();
	});
});

describe('endSavedSession', () => {
	it('revokes what the file holds, then removes the file', async () => {
		writeFileSync(state, JSON.stringify({ cookies: [{ name: 'a', value: 'b', domain: 'h' }] }));
		const revoke = vi.fn(() => Promise.resolve());
		await endSavedSession(state, 'http://localhost:4175', revoke);
		expect(revoke).toHaveBeenCalledWith(
			{ cookies: [{ name: 'a', value: 'b', domain: 'h' }] },
			'http://localhost:4175'
		);
		expect(existsSync(state)).toBe(false);
	});

	it('removes the file even when the revoke fails, and says so', async () => {
		writeFileSync(state, JSON.stringify({ cookies: [] }));
		const revoke = vi.fn(() => Promise.reject(new Error('POST /auth/logout answered 500')));
		await expect(endSavedSession(state, 'http://x', revoke)).rejects.toThrow('answered 500');
		expect(existsSync(state)).toBe(false);
	});

	it('does nothing when there is no file', async () => {
		const revoke = vi.fn(() => Promise.resolve());
		await endSavedSession(state, 'http://x', revoke);
		expect(revoke).not.toHaveBeenCalled();
	});
});
