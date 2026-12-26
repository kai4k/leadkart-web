/**
 * Preloaded (`node --import`) into each worker's BFF: tells the harness when the traffic of a test is over, instead of
 * the harness guessing from a quiet spell. The server is quiet once every connection into it has closed (TCP delivers
 * what a browser sent before the close, so every request of a closed browser context has been taken in by then), every
 * `server.respond` of the app has settled (its hooks, loads and actions, whether or not the browser is still there) and
 * every request it sent out has been answered or has failed. Nothing is timed: work that never ends keeps the server
 * busy, what it waits for is said, and the test's own timeout ends it.
 *
 * `E2E_KIT_SERVER` names the module whose `server` export the app answers with (adapter-node's `build/adapter-node.js`):
 * the same object the request handler calls, so wrapping its `respond` here sees every request.
 *
 * Not seen: a load that SvelteKit stops awaiting (a sibling's redirect or error answered first) counts only while one
 * of its calls is out.
 *
 * It also counts the BFF's "seed breaker opened" lines as they are written, so the count it answers with is complete:
 * read off the output pipe, a line could arrive after the test that caused it.
 *
 * Plain .mjs: it is loaded by `node` itself, before any TypeScript tooling.
 */
import { subscribe } from 'node:diagnostics_channel';

/** The line of `src/lib/api/seed-breaker.ts` when it opens. */
const FIRST_SCREEN_OFF = /^\[first-screen\] .* are off\b/gm;

const connections = new Set();
const handling = new Set();
const calls = new Set();
let firstScreenOffs = 0;
/** the ids of the questions not yet answered */
const asking = [];

// Answered from the next turn of the loop: what a finished request leads to (the next call of a load) has started by then.
function answerWhenQuiet() {
	setImmediate(() => {
		const pending = [
			...[...handling].map(({ method, url }) => `handling ${method} ${new URL(url).pathname}`),
			...[...calls].map(({ method, origin, path }) => `awaiting ${method} ${origin}${path}`)
		];
		if (pending.length > 0) {
			for (const id of asking) process.send?.({ id, pending });
		} else if (connections.size === 0) {
			for (const id of asking.splice(0)) process.send?.({ id, firstScreenOffs });
		}
	});
}

subscribe('net.server.socket', ({ socket }) => {
	connections.add(socket);
	socket.once('close', () => {
		connections.delete(socket);
		answerWhenQuiet();
	});
});
subscribe('undici:request:create', ({ request }) => calls.add(request));
for (const ended of ['undici:request:trailers', 'undici:request:error']) {
	subscribe(ended, ({ request }) => {
		calls.delete(request);
		answerWhenQuiet();
	});
}

for (const stream of [process.stdout, process.stderr]) {
	const write = stream.write;
	stream.write = function (chunk, ...rest) {
		firstScreenOffs += String(chunk).match(FIRST_SCREEN_OFF)?.length ?? 0;
		return write.call(this, chunk, ...rest);
	};
}

const { server } = await import(process.env.E2E_KIT_SERVER);
const respond = server.respond;
server.respond = (request, options) => {
	handling.add(request);
	const settled = () => {
		handling.delete(request);
		answerWhenQuiet();
	};
	const response = respond.call(server, request, options);
	response.then(settled, settled);
	return response;
};

process.on('message', ({ id }) => {
	asking.push(id);
	answerWhenQuiet();
});
