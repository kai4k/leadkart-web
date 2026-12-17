/**
 * The production entry's process side (`server.ts`, final review fix m-1): it runs as the entry under a symlinked
 * deploy path too, it honours adapter-node's keep-alive and header timeouts, and a graceful stop lets a keep-alive
 * connection go as soon as its last request ends (as adapter-node's own entry does), not at its keep-alive timeout.
 */
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import {
	compressed,
	createAppServer,
	HEALTH_PATH,
	healthcheck,
	isEntry,
	runEntry
} from '../../../server.ts';

const ok = (_req: IncomingMessage, res: ServerResponse) => res.end('ok');

describe('isEntry: run as the entry, imported by a test it is not', () => {
	let dir: string | undefined;
	afterEach(() => {
		if (dir) rmSync(dir, { recursive: true, force: true });
		dir = undefined;
	});

	it('is the entry by its own path, and through a linked release folder', () => {
		dir = mkdtempSync(join(tmpdir(), 'lk-entry-'));
		const release = join(dir, 'releases', '7');
		mkdirSync(release, { recursive: true });
		const file = join(release, 'server.ts');
		writeFileSync(file, '');
		// a junction needs no privilege on Windows; elsewhere it is a plain directory link
		symlinkSync(release, join(dir, 'current'), 'junction');
		// Node gives the main module its real path; argv[1] is the path as typed
		const url = pathToFileURL(file).href;

		expect(isEntry(file, url)).toBe(true);
		expect(isEntry(join(dir, 'current', 'server.ts'), url)).toBe(true);
	});

	it('is not the entry under another main module, or with none', () => {
		dir = mkdtempSync(join(tmpdir(), 'lk-entry-'));
		const file = join(dir, 'server.ts');
		const other = join(dir, 'vitest.mjs');
		writeFileSync(file, '');
		writeFileSync(other, '');

		expect(isEntry(other, pathToFileURL(file).href)).toBe(false);
		expect(isEntry(undefined, pathToFileURL(file).href)).toBe(false);
		expect(isEntry(join(dir, 'missing.mjs'), pathToFileURL(file).href)).toBe(false);
	});
});

describe("adapter-node's timeouts", () => {
	it('sets the keep-alive and header timeouts from KEEP_ALIVE_TIMEOUT and HEADERS_TIMEOUT (seconds)', () => {
		const { server } = createAppServer(ok, { KEEP_ALIVE_TIMEOUT: '65', HEADERS_TIMEOUT: '66' });
		expect(server.keepAliveTimeout).toBe(65_000);
		expect(server.headersTimeout).toBe(66_000);
	});

	it("keeps Node's own when they are unset", () => {
		const { server } = createAppServer(ok, {});
		const plain = http.createServer();
		expect(server.keepAliveTimeout).toBe(plain.keepAliveTimeout);
		expect(server.headersTimeout).toBe(plain.headersTimeout);
	});

	it('refuses a value that is not a whole number of seconds, naming the key', () => {
		expect(() => createAppServer(ok, { KEEP_ALIVE_TIMEOUT: '5s' })).toThrow(/KEEP_ALIVE_TIMEOUT/);
		expect(() => createAppServer(ok, { HEADERS_TIMEOUT: '-1' })).toThrow(/HEADERS_TIMEOUT/);
	});
});

describe('a graceful stop', () => {
	it('closes a keep-alive connection as soon as the request it was serving ends', async () => {
		let release: () => void = () => {};
		const held = new Promise<void>((done) => (release = done));
		const arrived = Promise.withResolvers<void>();
		// a keep-alive timeout far beyond the test's: a connection left to it would hold close() open
		const { server, stop } = createAppServer(
			(_req, res) => {
				arrived.resolve();
				void held.then(() => res.end('done'));
			},
			{ KEEP_ALIVE_TIMEOUT: '120', SHUTDOWN_TIMEOUT: '120' }
		);
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
		const { port } = server.address() as AddressInfo;
		const agent = new http.Agent({ keepAlive: true });
		const shutdown = Promise.withResolvers<unknown>();
		const onShutdown = (reason: unknown) => shutdown.resolve(reason);
		process.on('sveltekit:shutdown', onShutdown);

		try {
			const response = new Promise<IncomingMessage>((resolve) =>
				http.get({ port, host: '127.0.0.1', path: '/', agent }, resolve)
			);
			await arrived.promise;
			stop('SIGTERM');
			release();
			const res = await response;
			res.resume();
			await once(res, 'end');

			await expect(shutdown.promise).resolves.toBe('SIGTERM');
			expect(server.listening).toBe(false);
		} finally {
			process.off('sveltekit:shutdown', onShutdown);
			agent.destroy();
			server.closeAllConnections();
		}
	}, 5_000);
});

/** One answer from `serve` on a free port: the status, the body and the headers. */
async function request(
	serve: (req: IncomingMessage, res: ServerResponse) => void,
	method: string,
	path: string
): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
	const server = http.createServer(serve);
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	const { port } = server.address() as AddressInfo;
	try {
		const res = await new Promise<IncomingMessage>((resolve) =>
			http.request({ port, host: '127.0.0.1', path, method }, resolve).end()
		);
		const chunks: Buffer[] = [];
		for await (const chunk of res) chunks.push(chunk as Buffer);
		return {
			status: res.statusCode ?? 0,
			body: Buffer.concat(chunks).toString(),
			headers: res.headers
		};
	} finally {
		server.closeAllConnections();
		await new Promise((done) => server.close(done));
	}
}

const passThrough = (_req: IncomingMessage, _res: ServerResponse, next: (e?: unknown) => void) =>
	next();

describe('the liveness answer (/healthz)', () => {
	it('answers /healthz before the app handler', async () => {
		let handled = 0;
		const serve = compressed(() => {
			handled += 1;
		}, passThrough);

		const get = await request(serve, 'GET', HEALTH_PATH);
		expect(get.status).toBe(200);
		expect(get.body).toBe('ok');
		expect(get.headers['cache-control']).toBe('no-store');
		const head = await request(serve, 'HEAD', HEALTH_PATH);
		expect(head.status).toBe(200);
		expect(head.body).toBe('');
		expect(handled).toBe(0);
	});

	it('passes every other path to the handler', async () => {
		const seen: string[] = [];
		const serve = compressed((req, res) => {
			seen.push(`${req.method} ${req.url}`);
			res.end('app');
		}, passThrough);

		expect((await request(serve, 'GET', '/healthz/x')).body).toBe('app');
		expect((await request(serve, 'GET', '/healthz?probe=1')).body).toBe('app');
		expect((await request(serve, 'POST', HEALTH_PATH)).body).toBe('app');
		expect((await request(serve, 'GET', '/home')).body).toBe('app');
		expect(seen).toEqual(['GET /healthz/x', 'GET /healthz?probe=1', 'POST /healthz', 'GET /home']);
	});
});

describe('the self health check (node server.ts --healthcheck)', () => {
	it('healthcheck returns 0 when /healthz answers 200 on PORT', async () => {
		const server = http.createServer(compressed(passThrough, passThrough));
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
		const { port } = server.address() as AddressInfo;
		try {
			await expect(healthcheck({ PORT: String(port) })).resolves.toBe(0);
		} finally {
			server.closeAllConnections();
			await new Promise((done) => server.close(done));
		}
	});

	it('healthcheck probes HOST when the server listens on one interface only (review M4)', async () => {
		const server = http.createServer(compressed(passThrough, passThrough));
		server.listen(0, '127.0.0.2');
		await once(server, 'listening');
		const { port } = server.address() as AddressInfo;
		try {
			await expect(healthcheck({ PORT: String(port), HOST: '127.0.0.2' })).resolves.toBe(0);
			// a wildcard HOST (all interfaces) is probed on loopback
			await expect(healthcheck({ PORT: String(port), HOST: '0.0.0.0' })).resolves.toBe(1);
		} finally {
			server.closeAllConnections();
			await new Promise((done) => server.close(done));
		}
	});

	it('healthcheck returns 1 when the server is down', async () => {
		// a port that was free a moment ago: nothing listens on it
		const probe = http.createServer();
		probe.listen(0, '127.0.0.1');
		await once(probe, 'listening');
		const { port } = probe.address() as AddressInfo;
		await new Promise((done) => probe.close(done));

		await expect(healthcheck({ PORT: String(port) })).resolves.toBe(1);
	});

	it('healthcheck returns 1 on any answer but 200', async () => {
		const server = http.createServer((_req, res) => {
			res.statusCode = 503;
			res.end();
		});
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
		const { port } = server.address() as AddressInfo;
		try {
			await expect(healthcheck({ PORT: String(port) })).resolves.toBe(1);
		} finally {
			server.closeAllConnections();
			await new Promise((done) => server.close(done));
		}
	});

	it('--healthcheck never imports the handler', async () => {
		let started = 0;
		const start = () => {
			started += 1;
			return Promise.resolve();
		};
		const probe = http.createServer();
		probe.listen(0, '127.0.0.1');
		await once(probe, 'listening');
		const { port } = probe.address() as AddressInfo;
		await new Promise((done) => probe.close(done));

		await expect(runEntry(['--healthcheck'], { PORT: String(port) }, start)).resolves.toBe(1);
		expect(started).toBe(0);
		await expect(runEntry([], {}, start)).resolves.toBeUndefined();
		expect(started).toBe(1);
	});

	it('the entry exits with the probe answer, without loading build/', async () => {
		const server = http.createServer(compressed(passThrough, passThrough));
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
		const { port } = server.address() as AddressInfo;
		try {
			// a child process: the real entry, with PORT on a server that is not the app (no build/ is loaded)
			const child = spawn(process.execPath, ['server.ts', '--healthcheck'], {
				env: { ...process.env, PORT: String(port) },
				stdio: 'ignore'
			});
			const [code] = (await once(child, 'exit')) as [number];
			expect(code).toBe(0);
		} finally {
			server.closeAllConnections();
			await new Promise((done) => server.close(done));
		}
	}, 15_000);
});
