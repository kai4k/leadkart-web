import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Where each spec file's saved sign-in is kept (gitignored): ONE sign-in per spec file, as the file's own person
 * (people.ts), made at the file's start (`ownSessionFor`, live-spec-actions.ts) and kept current by every context that starts
 * from it (`session.ts`). The files share nothing, because a refresh rotates the refresh token and a second context
 * presenting the old copy would be read as reuse, which revokes the whole family. Pure paths only (no Playwright
 * import), so a unit test can read it.
 */
const AUTH_DIR = resolve(import.meta.dirname, '.auth');

/** The spec file's short name: `roles` for `.../tests/live/roles.live.spec.ts` (any path, either separator). */
export function specKey(specFile: string): string {
	const base = specFile.split(/[\\/]/).pop()!;
	return base.replace(/\.live\.spec\.[cm]?[jt]s$/, '');
}

/** The state file of the spec file at `specFile`. */
export function sessionState(specFile: string): string {
	return resolve(AUTH_DIR, `session-${specKey(specFile)}.json`);
}

/** Every spec file of the suite (their base names). */
export function liveSpecFiles(): string[] {
	return readdirSync(import.meta.dirname).filter((f) => /\.live\.spec\.ts$/.test(f));
}

/** The state file of every spec file: what the spec files write and global teardown revokes. */
export function sessionStates(): string[] {
	return liveSpecFiles().map(sessionState);
}
