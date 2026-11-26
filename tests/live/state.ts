import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Where the bootstrap Super Admin's cookies are kept (gitignored): ONE sign-in per spec file, made at the file's start
 * (`superAdminSessionFor`, helpers.ts) and kept current by every context that starts from it (`session.ts`). The files
 * share nothing, because a refresh rotates the refresh token and a second context presenting the old copy would be
 * read as reuse, which revokes the whole family. Pure paths only (no Playwright import), so a unit test can read it.
 */
const AUTH_DIR = resolve(import.meta.dirname, '.auth');

/** The state file of the spec file at `specFile` (any path, either separator). */
export function superAdminState(specFile: string): string {
	const base = specFile.split(/[\\/]/).pop()!;
	return resolve(AUTH_DIR, `superadmin-${base.replace(/\.live\.spec\.[cm]?[jt]s$/, '')}.json`);
}

/** Every spec file of the suite (their base names). */
export function liveSpecFiles(): string[] {
	return readdirSync(import.meta.dirname).filter((f) => /\.live\.spec\.ts$/.test(f));
}

/** The state file of every spec file: what global setup writes and global teardown revokes. */
export function superAdminStates(): string[] {
	return liveSpecFiles().map(superAdminState);
}
