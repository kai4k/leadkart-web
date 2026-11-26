import { existsSync, readFileSync, rmSync } from 'node:fs';
import type { FullConfig } from '@playwright/test';
import { SUPERADMIN_STATE, cleanup } from './helpers.ts';
import { revokeSession, type SavedCookies } from './revoke.ts';

/**
 * After the last live spec: the Super Admin's session is signed out (its refresh token revoked at Go), and only
 * then do its cookies leave the disk. The file is gitignored, but until the token is revoked it is a live
 * credential for as long as Go honours it. A sign-out that did not work is reported and never fails the run.
 */
export default async function globalTeardown(config: FullConfig): Promise<void> {
	if (existsSync(SUPERADMIN_STATE)) {
		await cleanup('the Super Admin session (its refresh token was not revoked)', async () => {
			const state = JSON.parse(readFileSync(SUPERADMIN_STATE, 'utf8')) as SavedCookies;
			await revokeSession(state, config.projects[0]!.use.baseURL!);
		});
	}
	rmSync(SUPERADMIN_STATE, { force: true });
}
