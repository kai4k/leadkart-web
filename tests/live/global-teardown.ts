import { existsSync, readFileSync, rmSync } from 'node:fs';
import type { FullConfig } from '@playwright/test';
import { cleanup } from './helpers.ts';
import { revokeSession, type SavedCookies } from './revoke.ts';
import { superAdminStates } from './state.ts';

/**
 * After the last live spec: the Super Admin's session is signed out (its refresh token revoked at Go), and only
 * then do its cookies leave the disk. The file is gitignored, but until the token is revoked it is a live
 * credential for as long as Go honours it. A sign-out that did not work is reported and never fails the run.
 */
export default async function globalTeardown(config: FullConfig): Promise<void> {
	for (const file of superAdminStates()) {
		if (existsSync(file)) {
			await cleanup('a Super Admin session (its refresh token was not revoked)', async () => {
				const state = JSON.parse(readFileSync(file, 'utf8')) as SavedCookies;
				await revokeSession(state, config.projects[0]!.use.baseURL!);
			});
		}
		rmSync(file, { force: true });
	}
}
