/**
 * The ports of the current Playwright worker's own servers (helpers/servers.ts starts them): the mock Go API at
 * `E2E_MOCK_PORT_BASE + i` and the BFF at `E2E_APP_PORT_BASE + i`, where `i` is the worker's parallel index
 * (`TEST_PARALLEL_INDEX`, 0 .. workers - 1, which Playwright sets in each worker and reuses for a worker that
 * replaces a failed one). This is the one place a spec or helper learns where the servers are: nothing names a port.
 *
 * The defaults (19000+, 14000+) stay clear of the serial suite's old pair (4173, 9999), the owner's app (5180) and
 * Docker (8080, 5432, 6379). Two runs at once in two clones set other bases.
 */
export type WorkerPorts = { mock: number; app: number };

function integer(env: Record<string, string | undefined>, name: string, fallback: number): number {
	const raw = env[name];
	const n = raw === undefined || raw === '' ? fallback : Number(raw);
	if (!Number.isInteger(n) || n < 0)
		throw new Error(`${name} must be a whole number, got "${raw}"`);
	return n;
}

export function workerPorts(env: Record<string, string | undefined> = process.env): WorkerPorts {
	const slot = integer(env, 'TEST_PARALLEL_INDEX', 0);
	const ports = {
		mock: integer(env, 'E2E_MOCK_PORT_BASE', 19000) + slot,
		app: integer(env, 'E2E_APP_PORT_BASE', 14000) + slot
	};
	for (const [name, port] of Object.entries(ports))
		if (port < 1024 || port > 65535)
			throw new Error(
				`E2E_${name.toUpperCase()}_PORT_BASE + TEST_PARALLEL_INDEX is ${port}: not a usable port`
			);
	return ports;
}

/** The current worker's mock Go API, e.g. `http://localhost:19003`. */
export const mockOrigin = (): string => `http://localhost:${workerPorts().mock}`;

/** The current worker's BFF (the app under test, `baseURL`), e.g. `http://localhost:14003`. */
export const appOrigin = (): string => `http://localhost:${workerPorts().app}`;
