import { liveCredentials, runId } from './helpers.ts';

/**
 * Before any live spec: prove the real Go stack is up (fail fast with how to start it) and that the credentials
 * are there. The Super Admin signs in per spec file, at the file's start (`superAdminSessionFor`, helpers.ts): a
 * session minted here for every file would be minutes old by the time the last file ran.
 */
export default async function globalSetup(): Promise<void> {
	const adminUrl = process.env.LIVE_GO_ADMIN_URL ?? 'http://localhost:9090';
	// Go serves /health on its admin probe port (:9090), not on the API port.
	const health = await fetch(`${adminUrl}/health`, { signal: AbortSignal.timeout(5_000) }).catch(
		(e: unknown) => e as Error
	);
	if (health instanceof Error || !health.ok) {
		const why = health instanceof Error ? health.message : `HTTP ${health.status}`;
		throw new Error(
			`Go is not reachable at ${adminUrl}/health (${why}). Start it: \`task docker:up:full\` in leadkart-go.`
		);
	}

	// The probe port can be up while the API the BFF calls is another Go (or down): ask the API itself. An anonymous
	// call to a protected route is answered 401 by a Go that is up.
	const apiUrl = process.env.LIVE_GO_API_URL ?? 'http://localhost:8080';
	const api = await fetch(`${apiUrl}/api/v1/auth/me/capabilities`, {
		signal: AbortSignal.timeout(5_000)
	}).catch((e: unknown) => e as Error);
	if (api instanceof Error || api.status !== 401) {
		const why = api instanceof Error ? api.message : `HTTP ${api.status}, expected 401`;
		throw new Error(
			`The Go API is not answering at ${apiUrl} (${why}). The web server is started against LIVE_GO_API_URL ` +
				'(default http://localhost:8080): it must be the Go the health probe above belongs to.'
		);
	}

	runId(); // fixes the run id in the environment the workers inherit
	// fail now, not in the first spec, when the credentials are missing; each spec file signs itself in (helpers.ts)
	liveCredentials();
}
