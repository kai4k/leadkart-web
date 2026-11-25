import { chromium, type FullConfig } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { SUPERADMIN_STATE, liveCredentials, runId, signIn } from './helpers.ts';

/**
 * Before any live spec: prove the real Go stack is up (fail fast with how to start it), then sign in once as the
 * bootstrap Super Admin through the real sign-in form and keep the cookies for the specs that start signed in.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
	const adminUrl = process.env.LIVE_GO_ADMIN_URL ?? 'http://localhost:9090';
	// Go serves /health on its admin probe port (:9090), not on the API port.
	const health = await fetch(`${adminUrl}/health`, { signal: AbortSignal.timeout(5_000) }).catch(
		(e: unknown) => e as Error
	);
	if (health instanceof Error || !health.ok) {
		const why = health instanceof Error ? health.message : `HTTP ${health.status}`;
		throw new Error(
			`Go is not reachable at ${adminUrl}/health (${why}). Start it: \`task docker:up:full\` in leadkart-go.`
		);
	}

	runId(); // fixes the run id in the environment the workers inherit
	const { email, password } = liveCredentials();
	const baseURL = config.projects[0]!.use.baseURL!;
	const browser = await chromium.launch();
	try {
		const context = await browser.newContext({ baseURL });
		const page = await context.newPage();
		await signIn(page, email, password);
		mkdirSync(dirname(SUPERADMIN_STATE), { recursive: true });
		await context.storageState({ path: SUPERADMIN_STATE });
	} finally {
		await browser.close();
	}
}
