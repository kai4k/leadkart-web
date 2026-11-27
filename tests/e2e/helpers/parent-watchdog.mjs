/**
 * Preloaded (`node --import`) into every server the e2e harness starts (helpers/child-process.ts): the server exits
 * as soon as the process that started it is gone. A Playwright worker that hangs past its teardown is killed outright,
 * its fixture teardown never runs, and on Windows a killed parent takes no child with it; without this its mock Go API
 * and BFF would keep the worker's ports and the worker that replaces it could not start.
 *
 * Plain .mjs: it is loaded by `node` itself, before any TypeScript tooling.
 */
const parent = Number(process.env.E2E_PARENT_PID);

if (Number.isInteger(parent) && parent > 0) {
	setInterval(() => {
		try {
			process.kill(parent, 0); // signal 0: "does it still exist", on Windows too
		} catch (err) {
			// EPERM means it exists but is not ours to signal: still alive.
			if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'EPERM') process.exit(0);
		}
	}, 500).unref();
}
