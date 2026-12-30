import { describe, expect, it } from 'vitest';
import {
	liveSpecFiles,
	sessionState,
	sessionStates,
	specKey
} from '../../live/live-session-paths.ts';

/**
 * One saved sign-in per spec file. A refresh rotates the token and the next one presented with the old copy is read as
 * reuse, which revokes the whole family: two contexts must never start from the same saved refresh token.
 */
describe('the live suite signs each spec file in once, as its own person', () => {
	it('each spec file has its own state file', () => {
		const a = sessionState('/x/tests/live/apps.live.spec.ts');
		const b = sessionState('C:\\x\\tests\\live\\roles.live.spec.ts');
		expect(a).not.toBe(b);
		expect(a).toMatch(/session-apps\.json$/);
		expect(b).toMatch(/session-roles\.json$/);
	});

	it('the same file always maps to the same state', () => {
		expect(sessionState('/a/scope.live.spec.ts')).toBe(sessionState('/b/scope.live.spec.ts'));
	});

	it('a spec file is known by its short name, whatever the path', () => {
		expect(specKey('C:\\x\\tests\\live\\tenant-settings.live.spec.ts')).toBe('tenant-settings');
		expect(specKey('/x/tests/live/auth.live.spec.ts')).toBe('auth');
	});

	it('every live spec file on disk gets a state, and no two share one', () => {
		const files = liveSpecFiles();
		expect(files.length).toBeGreaterThanOrEqual(5);
		expect(new Set(sessionStates()).size).toBe(files.length);
	});
});
