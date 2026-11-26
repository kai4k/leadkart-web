import { describe, expect, it } from 'vitest';
import { liveSpecFiles, superAdminState, superAdminStates } from '../../live/state.ts';

/**
 * One saved sign-in per spec file. A refresh rotates the token and the next one presented with the old copy is read as
 * reuse, which revokes the whole family: two contexts must never start from the same saved refresh token.
 */
describe('the live suite signs the Super Admin in once per spec file', () => {
	it('each spec file has its own state file', () => {
		const a = superAdminState('/x/tests/live/apps.live.spec.ts');
		const b = superAdminState('C:\\x\\tests\\live\\roles.live.spec.ts');
		expect(a).not.toBe(b);
		expect(a).toMatch(/superadmin-apps\.json$/);
		expect(b).toMatch(/superadmin-roles\.json$/);
	});

	it('the same file always maps to the same state', () => {
		expect(superAdminState('/a/scope.live.spec.ts')).toBe(superAdminState('/b/scope.live.spec.ts'));
	});

	it('every live spec file on disk gets a state, and no two share one', () => {
		const files = liveSpecFiles();
		expect(files.length).toBeGreaterThanOrEqual(5);
		expect(new Set(superAdminStates()).size).toBe(files.length);
	});
});
