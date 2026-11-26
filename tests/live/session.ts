import { existsSync, readFileSync, rmSync } from 'node:fs';
import { revokeSession, type SavedCookies } from './revoke.ts';

/**
 * The Super Admin's saved session, kept apart from Playwright so a unit test can read it. A spec file signs in once at
 * its start (`helpers.ts`), and every test of the file opens a context of its own from that file. Go rotates the
 * refresh token on a refresh and reads a second presentation of the old one as reuse, which revokes the whole
 * family; so what a context ends up with is written back, and the next context starts from the newest token.
 */

/** The part of a browser context this writes. */
export interface SavableContext {
	storageState(options: { path: string }): Promise<unknown>;
}

/**
 * Hand a context's cookies back to the file it started from. `state` is Playwright's `storageState` option: a path
 * (a saved session) or an inline state (signed out, nothing to keep).
 */
export async function keepLatestState(context: SavableContext, state: unknown): Promise<void> {
	if (typeof state === 'string') await context.storageState({ path: state });
}

/**
 * Sign the saved session out at Go (its refresh token revoked), then remove the file: until it is revoked the file
 * is a live credential. The file goes even when the sign-out failed; the failure is thrown for the caller to report.
 */
export async function endSavedSession(
	file: string,
	baseURL: string,
	revoke: typeof revokeSession = revokeSession
): Promise<void> {
	try {
		if (existsSync(file))
			await revoke(JSON.parse(readFileSync(file, 'utf8')) as SavedCookies, baseURL);
	} finally {
		rmSync(file, { force: true });
	}
}
