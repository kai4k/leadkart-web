/**
 * The production server: adapter-node's request handler (`build/handler.js`, the documented custom-server entry)
 * behind HTTP compression. adapter-node compresses only the files it serves from the build (precompressed `.br` /
 * `.gz`); a page's HTML and the `/api` proxy's JSON went out as they were (Home's first screen about 200 KB, on a
 * mobile link a large share of its LCP). Nothing in front of the BFF compresses (no proxy in the deployment yet), so
 * the BFF does: brotli or gzip, whichever the browser accepts, for compressible types of 1 KB and more
 * (`compression`). An answer already encoded (the build's assets) or marked `no-transform` is left alone. A streamed
 * answer (`text/event-stream`, a load that streams a promise) must set `Cache-Control: no-transform`: compression
 * buffers what it compresses, so an event or a chunk would wait in the buffer.
 *
 * BREACH needs a secret and attacker-chosen text in one compressed body, measured over many requests the attacker
 * makes the browser send. The pages that carry a secret (the CSRF value in the root layout's data) do so only with
 * the session, whose cookies are `SameSite=Strict`: a request another site starts carries none, so it renders the
 * signed-out page, with no secret to measure. The residual is a same-site attacker: `SameSite` does not stop a
 * request from a sibling subdomain of the app's registrable domain. So no sibling subdomain may serve content an
 * attacker controls; if one ever must, mask the CSRF value per response (random mask and mask XOR token, as Rails and
 * Django do; an owner-reviewed change to the hash-pinned root layout and `csrf.ts`).
 *
 * Run `node server.ts` after `npm run build` (Node strips the types; `engines` is above 22.18). It reads what
 * adapter-node's own `build/index.js` reads to listen and stop: `PORT` (3000), `HOST` (0.0.0.0),
 * `KEEP_ALIVE_TIMEOUT` / `HEADERS_TIMEOUT` (seconds; Node's own when unset) and `SHUTDOWN_TIMEOUT` (30 s); SIGTERM /
 * SIGINT stop it gracefully and fire `sveltekit:shutdown`. Not supported: `SOCKET_PATH`, systemd socket activation
 * (`LISTEN_PID` / `LISTEN_FDS`, `IDLE_TIMEOUT`). The handler reads the rest of the environment itself (README,
 * Deployment).
 *
 * `GET` / `HEAD /healthz` answers `200 ok` before the app (liveness only: no hook, no Go call), and
 * `node server.ts --healthcheck` probes it on this machine's `PORT` (and `HOST`) and exits 0 or 1 without loading the app: the
 * image's health check (`Dockerfile`) and the compose file's.
 */
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { realpathSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import createCompression from 'compression';

type Next = (error?: unknown) => void;
type Middleware = (req: IncomingMessage, res: ServerResponse, next: Next) => void;

/** The compression settings: brotli at quality 4 and gzip, from 1 KB (`compression`'s own defaults, stated). */
export const COMPRESSION = { threshold: 1024 } as const;

/**
 * The liveness path: `GET` / `HEAD` answer `200 ok` here, before the app (no hook, no Go call, no session). It says
 * the process serves requests, nothing more; the edge and the image's health check probe it.
 */
export const HEALTH_PATH = '/healthz';

/** The liveness answer for `req`, when it is one (`GET` / `HEAD` of exactly `HEALTH_PATH`, no query). */
function answersHealth(req: IncomingMessage, res: ServerResponse): boolean {
	if (req.url !== HEALTH_PATH || (req.method !== 'GET' && req.method !== 'HEAD')) return false;
	res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
	res.end(req.method === 'HEAD' ? undefined : 'ok');
	return true;
}

/**
 * A file's headers and each of its parts leave as soon as they are written. Behind compression they would wait in the
 * compressor, so a download whose source dies early would reach the browser as no answer, or as headers with no body:
 * both read as "offline" (Firefox), not as a file cut off.
 */
function sendFilesAtOnce(res: ServerResponse & { flush?: () => void }): void {
	const { writeHead, write } = res;
	const isFile = () => String(res.getHeader('content-disposition') ?? '').startsWith('attachment');
	res.writeHead = ((...args: Parameters<typeof writeHead>) => {
		writeHead.apply(res, args);
		if (isFile()) res.flushHeaders();
		return res;
	}) as typeof writeHead;
	res.write = ((...args: Parameters<typeof write>) => {
		const more = write.apply(res, args);
		if (isFile()) res.flush?.(); // `compression`'s own
		return more;
	}) as typeof write;
}

/** `/healthz` first, then compression in front of `handler`, and a plain 404 for what neither answers. */
export function compressed(
	handler: Middleware,
	compress: Middleware
): (req: IncomingMessage, res: ServerResponse) => void {
	return (req, res) => {
		if (answersHealth(req, res)) return;
		compress(req, res, (error) => {
			if (error) {
				res.statusCode = 500;
				res.end();
				return;
			}
			sendFilesAtOnce(res);
			handler(req, res, () => {
				res.statusCode = 404;
				res.end();
			});
		});
	};
}

/** A timeout in whole seconds from `env` (adapter-node's `timeout_env`): unset is `undefined`, anything else stops the start. */
function seconds(env: ServerEnv, name: string): number | undefined {
	const raw = env[name];
	if (!raw) return undefined;
	if (!/^\d+$/.test(raw))
		throw new Error(
			`Invalid value for environment variable ${name}: ${JSON.stringify(raw)} (should be a non-negative integer)`
		);
	return Number.parseInt(raw, 10);
}

type ServerEnv = Readonly<Record<string, string | undefined>>;

/**
 * The HTTP server over `handler`, as adapter-node's own entry builds it: `KEEP_ALIVE_TIMEOUT` / `HEADERS_TIMEOUT`
 * (seconds; behind a load balancer the keep-alive must outlast the balancer's idle timeout), compression in front,
 * and `stop`: a graceful stop that ends idle connections at once, each busy one as its request ends, and every one
 * after `SHUTDOWN_TIMEOUT` (30 s), then fires `sveltekit:shutdown` (the event the handler and the hooks listen for).
 */
export function createAppServer(
	handler: Middleware,
	env: ServerEnv
): { server: http.Server; stop: (reason: string) => void } {
	const server = http.createServer();
	const keepAlive = seconds(env, 'KEEP_ALIVE_TIMEOUT');
	if (keepAlive !== undefined) server.keepAliveTimeout = keepAlive * 1000;
	const headers = seconds(env, 'HEADERS_TIMEOUT');
	if (headers !== undefined) server.headersTimeout = headers * 1000;
	const shutdownTimeout = (seconds(env, 'SHUTDOWN_TIMEOUT') ?? 30) * 1000;

	let stopping: ReturnType<typeof setTimeout> | undefined;
	const serve = compressed(handler, createCompression(COMPRESSION));
	server.on('request', (req: IncomingMessage, res: ServerResponse) => {
		// stopping: a keep-alive connection goes as soon as its request ends, not at its keep-alive timeout
		req.on('close', () => {
			if (stopping) server.closeIdleConnections();
		});
		serve(req, res);
	});

	const stop = (reason: string) => {
		if (stopping) return;
		// keep-alive connections that are not serving a request would otherwise hold close() open
		server.closeIdleConnections();
		server.close((error) => {
			if (error) return;
			clearTimeout(stopping);
			process.emit('sveltekit:shutdown', reason);
		});
		stopping = setTimeout(() => server.closeAllConnections(), shutdownTimeout);
	};
	return { server, stop };
}

/**
 * Whether `moduleUrl` is the process's main module (`argv1`): both by their real paths, so a deploy that runs it
 * through a linked folder (`/app/current/server.ts`, `current` → `releases/N`) still starts the server.
 */
export function isEntry(argv1: string | undefined, moduleUrl: string): boolean {
	if (!argv1) return false;
	try {
		return realpathSync(argv1) === realpathSync(fileURLToPath(moduleUrl));
	} catch {
		return false;
	}
}

/** Starts the server on `PORT` / `HOST`, and stops it gracefully on SIGTERM / SIGINT, as adapter-node's own entry. */
async function main(): Promise<void> {
	// the build's handler: a URL import, so the type checker never needs `build/` (the build makes it)
	const { handler } = (await import(new URL('./build/handler.js', import.meta.url).href)) as {
		handler: Middleware;
	};

	const port = Number(process.env.PORT ?? 3000);
	const host = process.env.HOST ?? '0.0.0.0';
	const { server, stop } = createAppServer(handler, process.env);
	// the port the server holds, not the one asked for: `PORT=0` takes any free one
	server.listen({ port, host }, () =>
		console.log(`Listening on http://${host}:${(server.address() as AddressInfo).port}`)
	);
	process.on('SIGTERM', stop);
	process.on('SIGINT', stop);
}

/** How long the self health check waits for `/healthz`. */
const HEALTHCHECK_TIMEOUT_MS = 3000;

/** Where the server can be reached on this machine: `HOST` when it names one interface, loopback when it is all of them. */
function probeHost(host: string | undefined): string {
	if (!host || host === '0.0.0.0' || host === '::') return '127.0.0.1';
	return host.includes(':') ? `[${host}]` : host;
}

/**
 * The image's health check (`node server.ts --healthcheck`): `GET /healthz` on this machine's `PORT` (3000) and
 * `HOST` (loopback when unset or all interfaces), within 3 s. 0 when it answers 200, else 1 (down, slow or any other
 * answer): the exit code Docker reads.
 */
export async function healthcheck(env: ServerEnv): Promise<number> {
	try {
		const response = await fetch(
			`http://${probeHost(env.HOST)}:${env.PORT ?? 3000}${HEALTH_PATH}`,
			{
				signal: AbortSignal.timeout(HEALTHCHECK_TIMEOUT_MS)
			}
		);
		await response.body?.cancel();
		return response.status === 200 ? 0 : 1;
	} catch {
		return 1;
	}
}

/**
 * The entry: `--healthcheck` probes the running server and answers its exit code, before anything else, so a probe
 * never loads the app, reads its configuration or opens a connection; otherwise `start` serves (undefined: keep
 * running).
 */
export async function runEntry(
	args: readonly string[],
	env: ServerEnv,
	start: () => Promise<void>
): Promise<number | undefined> {
	if (args.includes('--healthcheck')) return healthcheck(env);
	await start();
	return undefined;
}

// run as the entry (`node server.ts`), not when a test imports it
if (isEntry(process.argv[1], import.meta.url)) {
	const code = await runEntry(process.argv.slice(2), process.env, main);
	if (code !== undefined) process.exit(code);
}
