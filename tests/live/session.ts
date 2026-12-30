import { existsSync, readFileSync, rmSync } from 'node:fs';
import { cleanup } from './diagnostics.ts';
import { revokeSession, type SavedCookies } from './revoke.ts';

/**
 * A spec file's saved session (its own person's, people.ts), kept apart from Playwright so a unit test can read it. A
 * spec file's session is minted once at its start (`ownSessionFor`, live-spec-actions.ts, through mint.ts), and every test of
 * the file opens a context of its own from that file. Go rotates the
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

/** The part of Playwright's `Browser` that `inOwnContext` uses. */
export interface ContextHost<C extends SavableContext> {
	isConnected(): boolean;
	newContext(options: Record<string, unknown>): Promise<C>;
}

/**
 * Run `fn` in a context of its own (a `beforeAll` / `afterAll` that belongs to no single test). The context is always
 * closed, and a failed close never hides what `fn` threw. When `state` is a saved session its newest cookies go back
 * to the file first. A browser that is already gone (a timeout in an earlier hook closes it; playwright.live.config.ts
 * says why the trace has no screencast, which crashed it) fails with
 * one clear line instead of Playwright's "Target page, context or browser has been closed" from `newContext`.
 */
export async function inOwnContext<C extends SavableContext & { close(): Promise<void> }, R>(
	browser: ContextHost<C>,
	options: Record<string, unknown> & { storageState?: unknown },
	fn: (context: C) => Promise<R>
): Promise<R> {
	if (!browser.isConnected())
		throw new Error(
			'the browser was closed before this hook ran (an earlier step timed out, or the browser crashed)'
		);
	const context = await browser.newContext(options);
	try {
		return await fn(context);
	} finally {
		await keepSession(context, options.storageState);
		await context.close().catch(() => undefined);
	}
}

/**
 * `keepLatestState`, best effort (`cleanup`): a failure is reported in the suite's one cleanup line and never fails
 * the test or hides what it threw. Used by `inOwnContext` and by every test's saved-session fixture (live-spec-actions.ts).
 */
export const keepSession = (context: SavableContext, state: unknown): Promise<void> =>
	cleanup("the spec file's saved session (the next context may start from an old token)", () =>
		keepLatestState(context, state)
	);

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
