/**
 * A private copy of the BUILT server (`server.ts` over `build/`) for a spec that needs an environment the
 * worker's own e2e server (helpers/servers.ts, NODE_ENV=test) does not have: another NODE_ENV, another
 * PUBLIC_SITE_URL. Each copy listens on port 0 and says which port it got, its output is kept for the failure message,
 * and `stopBuiltServer` waits for it to exit and proves the port is free again. Started and stopped
 * like the worker's servers (child-process.ts): it cannot outlive the worker either.
 */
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

/** Start the built server with the environment `env`; its `port` is 0 until `waitUntilUp` has heard it. */
export function spawnBuiltServer(env: Record<string, string>): BuiltServer {
	return spawnNodeServer(BUILT_SERVER, 0, env);
}

export async function stopBuiltServer(run: BuiltServer): Promise<void> {
	await stopServer(run);
	expect(await portBound(run.port), `port ${run.port} is free after the server stopped`).toBe(
		false
	);
}

/** The port the child says it holds (server.ts's own line); fails with the child's output if it dies first. */
function listeningPort(run: BuiltServer): Promise<number> {
	return new Promise((resolve, reject) => {
		const look = () => {
			const said = /Listening on http:\/\/\S+:(\d+)/.exec(run.output());
			if (!said) return;
			run.child.stdout?.off('data', look);
			resolve(Number(said[1]));
		};
		run.child.stdout?.on('data', look);
		look();
		void run.exited.then((code) =>
			reject(new Error(`server exited early (code ${code}):\n${run.output()}`))
		);
	});
}

/** Waits until the child listens (setting `run.port`) and /signin answers on that port. */
export async function waitUntilUp(run: BuiltServer): Promise<void> {
	run.port = await listeningPort(run);
	await waitForUrl(run, `http://localhost:${run.port}/signin`);
}
