/**
 * A private copy of the BUILT server (`server.ts` over `build/`) for a spec that needs an environment the
 * worker's own e2e server (helpers/servers.ts, NODE_ENV=test) does not have: another NODE_ENV, another
 * PUBLIC_SITE_URL. Each copy listens on a free port, its output is kept for the failure message,
 * and `stopBuiltServer` waits for it to exit and proves the port is free again. Started and stopped
 * like the worker's servers (child-process.ts): it cannot outlive the worker either.
 */
import { createServer } from 'node:net';
import { expect } from '@playwright/test';
import {
	BUILT_SERVER,
	portBound,
	spawnNodeServer,
	stopServer,
	waitUntilUp as waitForUrl,
	type ChildServer
} from './child-process.ts';

export type BuiltServer = ChildServer;

function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const srv = createServer();
		srv.once('error', reject);
		srv.listen(0, '127.0.0.1', () => {
			const { port } = srv.address() as { port: number };
			srv.close(() => resolve(port));
		});
	});
}

/** Start the built server on a free port with the environment `env(port)` returns (PORT is added). */
export async function spawnBuiltServer(
	env: (port: number) => Record<string, string>
): Promise<BuiltServer> {
	const port = await freePort();
	return spawnNodeServer(BUILT_SERVER, port, env(port));
}

export async function stopBuiltServer(run: BuiltServer): Promise<void> {
	await stopServer(run);
	expect(await portBound(run.port), `port ${run.port} is free after the server stopped`).toBe(
		false
	);
}

/** Waits until /signin answers; fails with the child's output if it dies first. */
export function waitUntilUp(run: BuiltServer): Promise<void> {
	return waitForUrl(run, `http://localhost:${run.port}/signin`);
}

export { portBound };
