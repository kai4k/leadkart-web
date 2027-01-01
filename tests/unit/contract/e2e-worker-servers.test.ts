/**
 * The e2e harness gives every Playwright worker its own mock Go API and its own BFF (tests/e2e/helpers/servers.ts),
 * so tests run in parallel without sharing the mock's fixture list. These pin the three things that isolation rests on:
 * the ports a worker uses, that a server outlives neither a stop nor its parent (a hung worker killed by Playwright
 * must not leave a server holding the next worker's port), and that no spec bypasses the per-worker servers.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import {
	createServer as createHttpServer,
	request as httpRequest,
	type ServerResponse
} from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
	portBound,
	quiet,
	spawnNodeServer,
	stopServer,
	waitUntilUp,
	type ChildServer
} from '../../e2e/helpers/child-process.ts';
import { workerPorts } from '../../e2e/helpers/worker-ports.ts';

const ROOT = process.cwd();
const MOCK = join(ROOT, 'tests/e2e/mock-server/mock-go-api-server.mjs');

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

/** Polls `check` every 100 ms until it holds or `ms` passes. */
async function eventually(check: () => Promise<boolean>, ms: number): Promise<boolean> {
	for (const end = Date.now() + ms; Date.now() < end;) {
		if (await check()) return true;
		await new Promise((r) => setTimeout(r, 100));
	}
	return check();
}

describe('workerPorts: each worker has its own pair, away from the shared ones', () => {
	it('worker 0 takes the bases; worker n takes base + n', () => {
		expect(workerPorts({})).toEqual({ mock: 19000, app: 14000 });
		expect(workerPorts({ TEST_PARALLEL_INDEX: '7' })).toEqual({ mock: 19007, app: 14007 });
	});

	it('the bases follow the environment (a second clone running at once picks other ones)', () => {
		expect(
			workerPorts({
				TEST_PARALLEL_INDEX: '2',
				E2E_MOCK_PORT_BASE: '29000',
				E2E_APP_PORT_BASE: '24000'
			})
		).toEqual({ mock: 29002, app: 24002 });
	});

	it.each([
		['a base that is not a port', { E2E_APP_PORT_BASE: 'abc' }],
		['a base past the last port', { E2E_MOCK_PORT_BASE: '65535', TEST_PARALLEL_INDEX: '3' }],
		['a negative worker index', { TEST_PARALLEL_INDEX: '-1' }]
	])('%s is refused, not guessed', (_name, env) => {
		expect(() => workerPorts(env)).toThrow(/E2E_|TEST_PARALLEL_INDEX/);
	});

	it('the default pairs never reach the serial suite (4173, 9999), the owner app (5180) or Docker (8080)', () => {
		const used = Array.from({ length: 64 }, (_, i) =>
			Object.values(workerPorts({ TEST_PARALLEL_INDEX: String(i) }))
		).flat();
		for (const reserved of [4173, 9999, 5180, 8080, 5432, 6379])
			expect(used).not.toContain(reserved);
	});
});

describe('a worker server never outlives its stop or its parent', () => {
	it('stopServer ends the server and frees its port', async () => {
		const port = await freePort();
		const run = spawnNodeServer(MOCK, port, { MOCK_PORT: String(port) });
		await waitUntilUp(run, `http://localhost:${port}/_mock/calls`);
		await stopServer(run);
		expect(run.hasExited()).toBe(true);
		expect(await portBound(port)).toBe(false);
	});

	it('a server whose parent dies without stopping it exits by itself (a hung worker killed mid-test)', async () => {
		const port = await freePort();
		// A stand-in worker: starts the mock through the harness, reports, then waits to be killed.
		const parentScript = [
			`const { spawnNodeServer, waitUntilUp } = await import(${JSON.stringify(
				new URL('../../e2e/helpers/child-process.ts', import.meta.url).href
			)});`,
			`const run = spawnNodeServer(${JSON.stringify(MOCK)}, ${port}, { MOCK_PORT: '${port}' });`,
			`await waitUntilUp(run, 'http://localhost:${port}/_mock/calls');`,
			`console.log('up ' + run.child.pid);`,
			`setInterval(() => {}, 1000);`
		].join('\n');
		const parent = spawn(process.execPath, ['--input-type=module', '-e', parentScript], {
			stdio: ['ignore', 'pipe', 'pipe']
		});
		let out = '';
		parent.stdout.on('data', (d) => (out += d));
		parent.stderr.on('data', (d) => (out += d));
		try {
			expect(await eventually(() => Promise.resolve(out.includes('up ')), 15_000), out).toBe(true);
			expect(await portBound(port)).toBe(true);
			parent.kill('SIGKILL'); // no teardown runs: only the watchdog can end the server
			expect(await eventually(async () => !(await portBound(port)), 10_000)).toBe(true);
		} finally {
			parent.kill('SIGKILL');
		}
	});
});

describe('a test’s traffic is over when the BFF says so (bff-quiet.mjs)', () => {
	const OFF =
		'[first-screen] 3 loads in a row ran out of time: server-rendered reads are off for 30 s';

	/** A stand-in build: a `server` whose `respond` does what the path says, and the HTTP server that calls it. */
	const KIT = (upstream: string, release: string) =>
		[
			`import { existsSync } from 'node:fs';`,
			`const call = async () => {`,
			`  await (await fetch('${upstream}')).text();`,
			`  console.warn('${OFF}');`,
			`};`,
			`export const server = {`,
			`  async respond(request) {`,
			`    const path = new URL(request.url).pathname;`,
			`    if (path === '/awaited') await call();`,
			`    if (path === '/unawaited') void call();`,
			// a wait that is no socket and no call of the process's: what a chunk's \`import()\` is
			`    if (path === '/late') {`,
			`      console.log('handling /late');`,
			`      while (!existsSync(${JSON.stringify(release)})) await new Promise((r) => setTimeout(r, 10));`,
			`      await call();`,
			`    }`,
			`  }`,
			`};`
		].join('\n');
	const RELAY = [
		`import http from 'node:http';`,
		`import { server } from './kit.mjs';`,
		`http.createServer(async (req, res) => {`,
		`  if (req.url !== '/up') await server.respond(new Request('http://bff' + req.url));`,
		`  res.end();`,
		`}).listen(Number(process.env.PORT));`
	].join('\n');

	/** Runs `check` against a stand-in BFF whose upstream calls are held until it answers them. */
	async function standIn(
		check: (bff: {
			run: ChildServer;
			held: ServerResponse[];
			up: () => Promise<boolean>;
			leave: (path: string, taken: () => boolean) => Promise<void>;
			release: () => void;
		}) => Promise<void>
	) {
		const held: ServerResponse[] = [];
		const upstream = createHttpServer((_req, res) => void held.push(res));
		await new Promise<void>((done) => upstream.listen(0, '127.0.0.1', done));
		const { port: upstreamPort } = upstream.address() as { port: number };
		const dir = mkdtempSync(join(tmpdir(), 'bff-quiet-'));
		const release = join(dir, 'release');
		const kit = join(dir, 'kit.mjs');
		writeFileSync(kit, KIT(`http://127.0.0.1:${upstreamPort}/`, release));
		writeFileSync(join(dir, 'relay.mjs'), RELAY);
		const port = await freePort();
		const run = spawnNodeServer(
			join(dir, 'relay.mjs'),
			port,
			{},
			{ kitServer: pathToFileURL(kit).href }
		);
		// a connection of its own, closed with its answer: a kept-alive one would hold the server busy by itself
		const up = () =>
			new Promise<boolean>((done) => {
				httpRequest({ port, path: '/up', agent: false }, (res) => done(res.statusCode === 200))
					.on('error', () => done(false))
					.end();
			});
		/** a browser that asks for `path` and is gone once the server has `taken` the request in */
		const leave = async (path: string, taken: () => boolean) => {
			const browser = httpRequest({ port, path, agent: false }).on('error', () => {});
			browser.end();
			expect(await eventually(() => Promise.resolve(taken()), 10_000)).toBe(true);
			browser.destroy();
		};
		try {
			expect(await eventually(up, 10_000)).toBe(true);
			await check({ run, held, up, leave, release: () => writeFileSync(release, '') });
		} finally {
			await stopServer(run);
			upstream.closeAllConnections();
			upstream.close();
			rmSync(dir, { recursive: true, force: true });
		}
	}

	it.each(['/awaited', '/unawaited'])(
		'not while a call of its own is unanswered (%s), and it has counted what that call led to',
		async (path) => {
			await standIn(async ({ run, held, up, leave }) => {
				await leave(path, () => held.length === 1);
				const asked = quiet(run, () => {});
				await up(); // the question has been taken in before the upstream call is answered
				held[0]!.end('ok');
				// the line is written after that answer: an answer given any earlier would count none
				expect(await asked).toBe(1);
			});
		},
		30_000
	);

	it('not while a handler whose browser left waits on something that is no call, and it says so', async () => {
		await standIn(async ({ run, held, up, leave, release }) => {
			const waiting: string[][] = [];
			await leave('/late', () => run.output().includes('handling /late'));
			const asked = quiet(run, (pending) => waiting.push(pending));
			let answered = false;
			void asked.then(() => (answered = true));
			await up();
			await up();
			expect(answered).toBe(false);
			release();
			expect(await eventually(() => Promise.resolve(held.length === 1), 10_000)).toBe(true);
			held[0]!.end('ok');
			expect(await asked).toBe(1);
			expect(waiting[0]).toEqual(['handling GET /late']);
		});
	}, 30_000);

	it('a server that cannot be asked is an error, not a wait', async () => {
		await standIn(async ({ run }) => {
			run.child.disconnect();
			await expect(quiet(run)).rejects.toThrow('could not ask the server');
		});
	}, 30_000);
});

describe('every browser spec runs against its own worker’s servers', () => {
	const sources = ['tests/e2e', 'tests/a11y', 'tests/visual', 'tests/lighthouse'].flatMap((dir) =>
		(readdirSync(join(ROOT, dir), { recursive: true }) as string[])
			.filter((f) => /[.]ts$/.test(f))
			.map((f) => relative(ROOT, join(ROOT, dir, f)).replaceAll('\\', '/'))
	);
	const specs = sources.filter((f) => /[.]spec[.]ts$/.test(f));

	it('finds the specs', () => {
		expect(specs.length).toBeGreaterThan(50);
	});

	it.each(specs)('%s takes `test` from the harness, not straight from @playwright/test', (spec) => {
		const source = readFileSync(join(ROOT, spec), 'utf8');
		// every import of @playwright/test (value or type), under any alias: `test` is none of the names taken from it
		const taken = [
			...source.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'@playwright\/test'/g)
		].flatMap((m) =>
			m[1]!
				.split(',')
				.map((s) => s.trim().replace(/^type\s+/, ''))
				.map((s) => s.split(/\s+as\s+/)[0]!.trim())
		);
		expect(taken).not.toContain('test');
	});

	// a click before hydration is lost (final review I-3): an a11y scan that clicks gets the e2e fixture's goto, which
	// returns once the app has hydrated, and its unanswered-call check
	it.each(specs.filter((f) => f.startsWith('tests/a11y/')))(
		'%s takes `test` from the e2e fixture (the hydration-aware goto)',
		(spec) => {
			expect(readFileSync(join(ROOT, spec), 'utf8')).toMatch(
				/import \{[^}]*\btest\b[^}]*\} from '\.\.\/e2e\/helpers\/test(\.ts)?'/
			);
		}
	);

	it.each(sources)('%s names no fixed server port (worker-ports.ts is the one source)', (file) => {
		expect(readFileSync(join(ROOT, file), 'utf8')).not.toMatch(
			/(localhost|127\.0\.0\.1|\[::1\]):(4173|9999)\b/
		);
	});
});
