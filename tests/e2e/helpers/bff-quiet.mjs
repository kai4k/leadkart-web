/**
 * Preloaded (`node --import`) into each worker's BFF: tells the harness when the traffic of a test is over, instead of
 * the harness guessing from a quiet spell. The server is quiet once every connection into it has closed (TCP delivers
 * what a browser sent before the close, so every request of a closed browser context has been taken in by then) and
 * every request it sent out has been answered or has failed. Nothing is timed: a request that never ends keeps the
 * server busy, and the test's own timeout says so.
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
let outbound = 0;
let firstScreenOffs = 0;
/** the ids of the questions not yet answered */
const asking = [];

// Answered from the next turn of the loop: what a finished request leads to (the next call of a load) has started by then.
function answerWhenQuiet() {
	setImmediate(() => {
		if (connections.size > 0 || outbound > 0) return;
		for (const id of asking.splice(0)) process.send?.({ id, firstScreenOffs });
	});
}

subscribe('net.server.socket', ({ socket }) => {
	connections.add(socket);
	socket.once('close', () => {
		connections.delete(socket);
		answerWhenQuiet();
	});
});
subscribe('undici:request:create', () => outbound++);
for (const ended of ['undici:request:trailers', 'undici:request:error']) {
	subscribe(ended, () => {
		outbound--;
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

process.on('message', ({ id }) => {
	asking.push(id);
	answerWhenQuiet();
});
