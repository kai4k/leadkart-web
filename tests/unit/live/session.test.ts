import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSavedSession, keepLatestState } from '../../live/session.ts';

/**
 * The live suite's Super Admin session. Go rotates the refresh token on every refresh and reads a second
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
	state = join(dir, 'superadmin-x.json');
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
