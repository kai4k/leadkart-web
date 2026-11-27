/**
 * The base `test` of every browser suite (e2e, a11y, visual, perf): each Playwright worker gets its OWN mock Go API
 * and its OWN BFF (`build/index.js`, NODE_ENV=test, GO_API_URL at that mock), started when the worker starts and
 * killed when it ends, and `baseURL` points at that BFF. A test's fixtures and recorded calls therefore live in its
 * worker's mock alone, so the suite runs fully parallel (Playwright's pattern for a stateful backend: isolate it per
 * worker). The ports come from worker-ports.ts; the helpers that talk to the mock (mock.ts) read the same ones.
 *
 * helpers/test.ts adds the e2e suite's own checks on top; a11y, visual and the few e2e specs that opt out of those
 * import `test` from here. Nothing imports `test` from '@playwright/test' directly (a unit test holds that).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import {
	BUILT_SERVER,
	spawnNodeServer,
	stopServer,
	waitForFreePort,
	waitUntilUp,
	type ChildServer
} from './child-process.ts';
import { E2E_SCOPE_COOKIE_SECRET } from './scope-fingerprint.ts';
import { appOrigin, mockOrigin, workerPorts } from './worker-ports.ts';

const MOCK_SERVER = fileURLToPath(new URL('../mock-server/server.mjs', import.meta.url));

export type WorkerServers = { mockOrigin: string; appOrigin: string };

/** The environment of the e2e BFF (what `npm run preview:e2e` sets), for a server at `origin` talking to `goApi`. */
export function e2eServerEnv(origin: string, goApi: string): Record<string, string> {
	return {
		GO_API_URL: goApi,
		NODE_ENV: 'test',
		SCOPE_COOKIE_SECRET: E2E_SCOPE_COOKIE_SECRET,
		ORIGIN: origin,
		PUBLIC_SITE_URL: origin
	};
}

export const test = base.extend<object, { workerServers: WorkerServers }>({
	workerServers: [
		// eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture dependencies from the first parameter
		async ({}, use) => {
			if (!existsSync(BUILT_SERVER))
				throw new Error('build/index.js is missing: run `npm run build` before the browser suites');
			const ports = workerPorts();
			const servers = { mockOrigin: mockOrigin(), appOrigin: appOrigin() };
			await Promise.all([waitForFreePort(ports.mock), waitForFreePort(ports.app)]);
			const started: ChildServer[] = [];
			try {
				const mock = spawnNodeServer(MOCK_SERVER, ports.mock, { MOCK_PORT: String(ports.mock) });
				started.push(mock);
				const app = spawnNodeServer(
					BUILT_SERVER,
					ports.app,
					e2eServerEnv(servers.appOrigin, servers.mockOrigin)
				);
				started.push(app);
				await Promise.all([
					waitUntilUp(mock, `${servers.mockOrigin}/_mock/calls`),
					waitUntilUp(app, `${servers.appOrigin}/signin`)
				]);
				await use(servers);
			} finally {
				await Promise.all(started.map(stopServer));
			}
		},
		{ scope: 'worker', auto: true, timeout: 60_000 }
	],
	baseURL: async ({ workerServers }, use) => {
		await use(workerServers.appOrigin);
	}
});

export { expect } from '@playwright/test';
