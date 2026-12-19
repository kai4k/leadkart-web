/**
 * The production server (`server.ts`) puts compression in front of the build's handler (final review I-5): a page's
 * HTML and the proxy's JSON go out as brotli or gzip, as the browser accepts, from 1 KB; what the handler already
 * encoded (the build's precompressed assets) or marked `no-transform` goes out as it was. The handler here stands in
 * for adapter-node's, writing its answer the way SvelteKit does (`writeHead` with the headers, then the body).
 */
import { once } from 'node:events';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import createCompression from 'compression';
import { afterEach, describe, expect, it } from 'vitest';
import { COMPRESSION, compressed } from '../../../server.ts';

const PAGE = `<!doctype html><html><body>${'<p class="stack">Home</p>'.repeat(200)}</body></html>`;

/** The stand-in handler's answers, by path. */
function handler(req: IncomingMessage, res: ServerResponse, next: () => void): void {
	const answer = (status: number, headers: Record<string, string>, body: string | Buffer) => {
		res.writeHead(status, headers);
		res.end(body);
	};
	if (req.url === '/home') answer(200, { 'content-type': 'text/html' }, PAGE);
	else if (req.url === '/api/small')
		// a small answer that says its length (as SvelteKit's `json()` does)
		answer(200, { 'content-type': 'application/json', 'content-length': '11' }, '{"ok":true}');
	else if (req.url === '/_app/app.js')
		answer(200, { 'content-type': 'text/javascript', 'content-encoding': 'br' }, Buffer.from('x'));
	else if (req.url === '/api/export.xlsx')
		answer(
			200,
			{ 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
			PAGE
		);
	else if (req.url === '/api/cut.csv') {
		// a file whose source dies after a first part too small to leave the compressor
		res.writeHead(200, {
			'content-type': 'text/csv',
			'content-disposition': 'attachment; filename="cut.csv"'
		});
		res.write('challan_no\n');
		setTimeout(() => res.destroy(), 50); // compression drops a write callback
	} else if (req.url === '/raw')
		answer(200, { 'content-type': 'text/html', 'cache-control': 'no-transform' }, PAGE);
	else next();
}

let server: http.Server | undefined;
afterEach(async () => {
	const closing = server;
	server = undefined;
	if (closing?.listening) await new Promise((done) => closing.close(done));
});

async function get(path: string, acceptEncoding?: string) {
	server ??= http.createServer(compressed(handler, createCompression(COMPRESSION)));
	if (!server.listening) {
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
	}
	const { port } = server.address() as AddressInfo;
	const res = await new Promise<IncomingMessage>((resolve, reject) =>
		http
			.get(
				{
					port,
					host: '127.0.0.1',
					path,
					headers: acceptEncoding ? { 'accept-encoding': acceptEncoding } : {}
				},
				resolve
			)
			.on('error', reject)
	);
	const chunks: Buffer[] = [];
	for await (const chunk of res) chunks.push(chunk as Buffer);
	return { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) };
}

describe('the production server', () => {
	it('sends a page as brotli when the browser takes it', async () => {
		const res = await get('/home', 'gzip, deflate, br');
		expect(res.headers['content-encoding']).toBe('br');
		expect(res.headers['vary']).toMatch(/accept-encoding/i);
		expect(brotliDecompressSync(res.body).toString()).toBe(PAGE);
		expect(res.body.length).toBeLessThan(PAGE.length / 4);
	});

	it('sends gzip to a browser that takes only gzip, and the page as it is to one that takes neither', async () => {
		const gzip = await get('/home', 'gzip');
		expect(gzip.headers['content-encoding']).toBe('gzip');
		expect(gunzipSync(gzip.body).toString()).toBe(PAGE);
		const plain = await get('/home');
		expect(plain.headers['content-encoding']).toBeUndefined();
		expect(plain.body.toString()).toBe(PAGE);
	});

	it('leaves alone an answer under 1 KB, one already encoded, and one marked no-transform', async () => {
		expect((await get('/api/small', 'br')).headers['content-encoding']).toBeUndefined();
		const asset = await get('/_app/app.js', 'br');
		expect(asset.headers['content-encoding']).toBe('br');
		expect(asset.body.toString()).toBe('x');
		expect((await get('/raw', 'br')).headers['content-encoding']).toBeUndefined();
	});

	it('leaves a spreadsheet as it is: its bytes are a zip already', async () => {
		const res = await get('/api/export.xlsx', 'gzip, deflate, br');
		expect(res.headers['content-encoding']).toBeUndefined();
		expect(res.body.toString()).toBe(PAGE);
	});

	it("sends a file's headers at once, so a cut one reads as cut off and not as unreachable", async () => {
		await expect(get('/api/cut.csv', 'br')).rejects.toThrow(/aborted/);
	});

	it('sends each part of a file at once: Firefox calls a cut one with no bytes a lost connection', async () => {
		await get('/nothing'); // starts the server
		const { port } = server!.address() as AddressInfo;
		const headers = { 'accept-encoding': 'br' };
		const received = await new Promise<number>((resolve, reject) =>
			http
				.get({ port, host: '127.0.0.1', path: '/api/cut.csv', headers }, (res) => {
					let bytes = 0;
					res.on('data', (chunk: Buffer) => (bytes += chunk.length));
					res.on('error', () => {}); // the cut itself
					res.on('close', () => resolve(bytes));
				})
				.on('error', reject)
		);
		expect(received).toBeGreaterThan(0);
	});

	it('answers 404 for what the handler passes on', async () => {
		expect((await get('/nothing', 'br')).status).toBe(404);
	});
});
