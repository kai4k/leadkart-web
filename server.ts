/**
 * The production server: adapter-node's request handler (`build/handler.js`, the documented custom-server entry)
 * behind HTTP compression. adapter-node compresses only the files it serves from the build (precompressed `.br` /
 * `.gz`); a page's HTML and the `/api` proxy's JSON went out as they were (Home's first screen about 200 KB, on a
 * mobile link a large share of its LCP). Nothing in front of the BFF compresses (no proxy in the deployment yet), so
 * the BFF does: brotli or gzip, whichever the browser accepts, for compressible types of 1 KB and more
 * (`compression`). An answer already encoded (the build's assets) or marked `no-transform` is left alone.
 *
 * BREACH needs a secret and attacker-chosen text in one compressed body, measured over many requests the attacker
 * makes the browser send. The pages that carry a secret (the CSRF value in the root layout's data) do so only with
 * the session, whose cookies are `SameSite=Strict`: a request another site starts carries none, so it renders the
 * signed-out page, with no secret to measure.
 *
 * Run `node server.ts` after `npm run build` (Node strips the types; `engines` is above 22.18). It reads what
 * adapter-node's own `build/index.js` reads to listen and stop: `PORT` (3000), `HOST` (0.0.0.0) and
 * `SHUTDOWN_TIMEOUT` (30 s); SIGTERM / SIGINT stop it gracefully and fire `sveltekit:shutdown`. The handler reads
 * the rest of the environment itself (README, Deployment).
 */
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import createCompression from 'compression';

type Next = (error?: unknown) => void;
type Middleware = (req: IncomingMessage, res: ServerResponse, next: Next) => void;

/** The compression settings: brotli at quality 4 and gzip, from 1 KB (`compression`'s own defaults, stated). */
export const COMPRESSION = { threshold: 1024 } as const;

/** Compression in front of `handler`, and a plain 404 for what neither answers. */
export function compressed(
	handler: Middleware,
	compress: Middleware
): (req: IncomingMessage, res: ServerResponse) => void {
	return (req, res) =>
		compress(req, res, (error) => {
			if (error) {
				res.statusCode = 500;
				res.end();
				return;
			}
			handler(req, res, () => {
				res.statusCode = 404;
				res.end();
			});
		});
}

/** Starts the server on `PORT` / `HOST`, and stops it gracefully on SIGTERM / SIGINT, as adapter-node's own entry. */
async function main(): Promise<void> {
	// the build's handler: a URL import, so the type checker never needs `build/` (the build makes it)
	const { handler } = (await import(new URL('./build/handler.js', import.meta.url).href)) as {
		handler: Middleware;
	};

	const port = Number(process.env.PORT ?? 3000);
	const host = process.env.HOST ?? '0.0.0.0';
	const shutdownTimeout = Number(process.env.SHUTDOWN_TIMEOUT ?? 30) * 1000;

	const server = http.createServer(compressed(handler, createCompression(COMPRESSION)));
	server.listen({ port, host }, () => console.log(`Listening on http://${host}:${port}`));

	let stopping: ReturnType<typeof setTimeout> | undefined;
	const stop = (reason: NodeJS.Signals) => {
		if (stopping) return;
		// keep-alive connections that are not serving a request would otherwise hold close() open
		server.closeIdleConnections();
		server.close((error) => {
			if (error) return;
			clearTimeout(stopping);
			// as adapter-node's own entry: the event its handler (and `hooks.server.ts`) listen for
			process.emit('sveltekit:shutdown', reason);
		});
		stopping = setTimeout(() => server.closeAllConnections(), shutdownTimeout);
	};
	process.on('SIGTERM', stop);
	process.on('SIGINT', stop);
}

// run as the entry (`node server.ts`), not when a test imports `compressed`
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
