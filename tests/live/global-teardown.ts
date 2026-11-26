import type { FullConfig } from '@playwright/test';
import { cleanup } from './helpers.ts';
import { endSavedSession } from './session.ts';
import { superAdminStates } from './state.ts';

/**
 * After the last live spec: every Super Admin session a spec file saved is signed out (its refresh token revoked at
 * Go), and only then do its cookies leave the disk. The file is gitignored, but until the token is revoked it is a
 * live credential for as long as Go honours it. A sign-out that did not work is reported and never fails the run.
 */
export default async function globalTeardown(config: FullConfig): Promise<void> {
	for (const file of superAdminStates()) {
		await cleanup('a Super Admin session (its refresh token was not revoked)', () =>
			endSavedSession(file, config.projects[0]!.use.baseURL!)
		);
	}
}
