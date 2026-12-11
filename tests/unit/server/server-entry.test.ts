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
import { createAppServer, isEntry } from '../../../server.ts';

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
