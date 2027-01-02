import { goApi, LIVE_SCOPE_REASON } from './api.ts';
import {
	COMPANY,
	SECOND_COMPANY,
	ensureCompany,
	ensureDrugLicence,
	ensureSellingDetails,
	filtersCompany
} from './live-company.ts';
import { runId } from './diagnostics.ts';
import { enrolRoster, signInToGo, signOutOfGo, type Connect } from './enrolment.ts';
import { liveCredentials, STAFF_ENV } from './people.ts';

/**
 * Before any live spec: prove the real Go stack is up (fail fast with how to start it) and that the credentials are
 * there, then enrol the run's people (people.ts, enrolment.ts): the Super Admin signs in at Go once, switches off what
 * an earlier run left active, and adds one LeadKart staff person per spec file with its least-privilege platform role.
 * Each spec file then mints ITS OWN session, at its start, as its own person (`ownSessionFor`, live-spec-actions.ts; a plain
 * HTTP sign-in, mint.ts): a session minted here would be minutes old by the time the last file ran, and one person for
 * the whole suite brushes Go's per-member limit.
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

	const run = runId(); // fixes the run id in the environment the workers inherit
	const { email, password } = liveCredentials(); // fails now, not in the first spec, when they are missing

	const connect: Connect = (token) => goApi(apiUrl, token, fetch, LIVE_SCOPE_REASON);
	const admin = await signInToGo(connect, email, password);
	if (admin.mustChangePassword)
		throw new Error(
			'The Super Admin (LK_LIVE_EMAIL) must change its password first: sign in once in the app.'
		);
	try {
		// the company every spec acts in: a fresh Go database has none
		const companyId = await ensureCompany(connect(admin.access), COMPANY);
		// the specs sell from it: a quotation needs its GSTIN and state, an invoice its drug licence; a new company has none
		await ensureSellingDetails(connect(admin.access), companyId);
		await ensureDrugLicence(connect(admin.access), companyId);
		await ensureCompany(connect(admin.access), SECOND_COMPANY);
		await ensureCompany(connect(admin.access), filtersCompany());
		// the roster goes into the environment the workers and the teardown inherit, as it grows (passwords included:
		// they live in this process tree, never in a file the suite writes or a line it logs; the one place a trace can
		// hold one is auth.live.spec.ts, which types its staff person's into the form it tests, see people.ts)
		await enrolRoster(connect, connect(admin.access), run, (roster) => {
			process.env[STAFF_ENV] = JSON.stringify(roster);
		});
	} finally {
		await signOutOfGo(connect, admin).catch(() => undefined);
	}
}
