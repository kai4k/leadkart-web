/**
 * Starting and stopping the node servers the e2e harness runs (each worker's mock Go API and BFF, and the private
 * built-server copies some specs start). No Playwright import: the unit suite drives it too.
 *
 * Every server is started with `parent-watchdog.mjs` preloaded, so it exits when the process that started it dies,
 * and `stopServer` kills the whole process tree (`taskkill /T /F` on Windows, where a kill does not reach
 * grandchildren). Neither a clean teardown nor a worker Playwright had to kill leaves a server holding a port.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const WATCHDOG = new URL('./parent-watchdog.mjs', import.meta.url).href;
const QUIET = new URL('./bff-quiet.mjs', import.meta.url).href;
/**
 * The server every browser suite runs: production's own entry (`server.ts`: the adapter-node build's handler behind
 * compression), over the build `npm run build` makes, so a suite (Lighthouse above all) measures what production sends.
 */
export const BUILT_SERVER = fileURLToPath(new URL('../../../server.ts', import.meta.url));
/** The build the server runs (`npm run build` makes it). */
export const BUILT_HANDLER = fileURLToPath(new URL('../../../build/handler.js', import.meta.url));
/** The module of that build whose `server` the handler calls (bff-quiet.mjs watches it). */
export const BUILT_KIT_SERVER = new URL('../../../build/adapter-node.js', import.meta.url).href;
/** Output kept for the failure message: the tail, so a server that logs for an hour does not grow without end. */
const OUTPUT_LIMIT = 64 * 1024;

export type ChildServer = {
	child: ChildProcess;
	port: number;
	output: () => string;
	exited: Promise<number | null>;
	hasExited: () => boolean;
};

/**
 * Starts `node <script>` listening on `port` (given as PORT; a script that reads another variable gets it in `env`).
 * Its output is kept for the failure message; `E2E_SERVER_LOGS=1` also streams it to this process's stderr.
 */
export function spawnNodeServer(
	script: string,
	port: number,
	env: Record<string, string>,
	{ kitServer }: { kitServer?: string } = {}
): ChildServer {
	const preload = kitServer ? ['--import', WATCHDOG, '--import', QUIET] : ['--import', WATCHDOG];
	const child = spawn(process.execPath, [...preload, script], {
		env: {
			...process.env,
			...env,
			PORT: String(port),
			E2E_PARENT_PID: String(process.pid),
			...(kitServer && { E2E_KIT_SERVER: kitServer })
		},
		stdio: ['ignore', 'pipe', 'pipe', ...(kitServer ? (['ipc'] as const) : [])],
		windowsHide: true
	});
	let out = '';
	const keep = (d: Buffer) => {
		out = (out + d.toString()).slice(-OUTPUT_LIMIT);
		if (process.env.E2E_SERVER_LOGS) process.stderr.write(d);
	};
	child.stdout?.on('data', keep);
	child.stderr?.on('data', keep);
	let done = false;
	const exited = new Promise<number | null>((resolve) =>
		child.once('close', (code) => {
			done = true;
			resolve(code);
		})
	);
	return { child, port, output: () => out, exited, hasExited: () => done };
}

let asked = 0;

/**
 * Waits until a server started with `kitServer` is quiet (bff-quiet.mjs): no connection into it is open, no request is
 * being handled and no request of its own is unanswered. Answers how often it has turned its first-screen reads off
 * since it started. While it waits for work, `onPending` hears what that work is, so a test that times out here says why.
 */
export function quiet(
	run: ChildServer,
	onPending: (pending: string[]) => void = (pending) =>
		void process.stderr.write(`waiting for the BFF on port ${run.port}: ${pending.join(', ')}\n`)
): Promise<number> {
	const id = ++asked;
	return new Promise((resolve, reject) => {
		const answer = (m: { id: number; firstScreenOffs: number; pending?: string[] }) => {
			if (m.id !== id) return;
			if (m.pending) return onPending(m.pending);
			run.child.off('message', answer);
			resolve(m.firstScreenOffs);
		};
		run.child.on('message', answer);
		void run.exited.then((code) =>
			reject(new Error(`server exited (code ${code}):\n${run.output()}`))
		);
		run.child.send({ id }, (error) => {
			if (!error) return;
			run.child.off('message', answer);
			reject(new Error(`could not ask the server: ${error.message}\n${run.output()}`));
		});
	});
}

export function portBound(port: number): Promise<boolean> {
	return new Promise((resolve) => {
		const s = connect({ port, host: '127.0.0.1' });
		s.once('connect', () => (s.destroy(), resolve(true)));
		s.once('error', () => resolve(false));
	});
}

/**
 * Waits up to `ms` for `port` to be free: a server left by a killed worker of the same index exits within a second
 * (its watchdog). Still taken after that, something else owns it, and the message says how to move away from it.
 */
export async function waitForFreePort(port: number, ms = 10_000): Promise<void> {
	for (const end = Date.now() + ms; Date.now() < end;) {
		if (!(await portBound(port))) return;
		await new Promise((r) => setTimeout(r, 200));
	}
	if (await portBound(port))
		throw new Error(
			`port ${port} is taken by another process; set E2E_MOCK_PORT_BASE / E2E_APP_PORT_BASE to move this run's servers`
		);
}

/** The port the child says it holds (its "listening on" line); fails with the child's output if it dies first. */
export function listeningPort(run: ChildServer): Promise<number> {
	return new Promise((resolve, reject) => {
		const look = () => {
			const said = /listening on http:\/\/\S+:(\d+)/i.exec(run.output());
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

/** Waits until `url` answers 2xx; fails with the server's output if it dies first or does not come up. */
export async function waitUntilUp(run: ChildServer, url: string, ms = 30_000): Promise<void> {
	for (const end = Date.now() + ms; Date.now() < end;) {
		if (run.hasExited())
			throw new Error(`server exited early (code ${await run.exited}):\n${run.output()}`);
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			/* not up yet */
		}
		await new Promise((r) => setTimeout(r, 100));
	}
	throw new Error(`server did not answer ${url} within ${ms} ms:\n${run.output()}`);
}

/** Kills the server and everything it started, and waits for it to be gone (never longer than 10 s). */
export async function stopServer(run: ChildServer): Promise<void> {
	if (run.hasExited() || run.child.pid === undefined) return;
	if (process.platform === 'win32')
		spawnSync('taskkill', ['/pid', String(run.child.pid), '/T', '/F'], {
			stdio: 'ignore',
			windowsHide: true
		});
	else run.child.kill('SIGTERM');
	const timeout = sleep(5_000, 'timeout', { ref: false });
	if ((await Promise.race([run.exited, timeout])) === 'timeout') {
		run.child.kill('SIGKILL');
		await Promise.race([run.exited, sleep(5_000, undefined, { ref: false })]);
	}
}
