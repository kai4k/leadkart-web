import type { FullConfig } from '@playwright/test';
import { goApi } from './api.ts';
import { cleanup } from './diagnostics.ts';
import { retireRoster } from './enrolment.ts';
import { liveCredentials, readRoster } from './people.ts';
import { endSavedSession } from './session.ts';
import { sessionStates } from './state.ts';

/**
 * After the last live spec: every session a spec file saved is signed out (its refresh token revoked at Go), and only
 * then do its cookies leave the disk. The file is gitignored, but until the token is revoked it is a live credential
 * for as long as Go honours it. Then the run's staff people are deactivated (never deleted). A step that did not work
 * is reported and never fails the run; the next run's setup deactivates any person left active.
 */
export default async function globalTeardown(config: FullConfig): Promise<void> {
	for (const file of sessionStates()) {
		await cleanup('a saved session (its refresh token was not revoked)', () =>
			endSavedSession(file, config.projects[0]!.use.baseURL!)
		);
	}
	const apiUrl = process.env.LIVE_GO_API_URL ?? 'http://localhost:8080';
	await cleanup("the run's LeadKart staff people (the next run's setup deactivates them)", () =>
		retireRoster((token) => goApi(apiUrl, token), liveCredentials(), readRoster())
	);
}
