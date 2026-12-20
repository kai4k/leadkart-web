/**
 * Mock Go API server for Playwright e2e.
 *
 * After the BFF migration, the browser talks to SvelteKit, which talks
 * server-to-server to Go. Playwright's page.route() can't intercept
 * BFF→Go traffic. This is a real HTTP server at GO_API_URL that the BFF
 * actually calls; tests push fixtures into it via the control plane.
 *
 * Control plane (test-only):
 *   POST /_mock/register      { method, path, status, body }   register one
 *   POST /_mock/registerMany  [...]                            batch register
 *   POST /_mock/reset                                          clear all
 *   GET  /_mock/calls                                          inspect received
 *   GET  /_mock/unregistered                                   calls no fixture answered (404 mock_not_registered)
 *
 * Saved list views and bulk approve are answered by `built-ins.mjs` when no fixture is registered for them.
 *
 * Path matching: exact, then longest-prefix-with-trailing-* wildcard. A fixture may name the `token` it answers:
 * `impersonation` (the Bearer carries an `act` claim: an impersonation session's scoped token) or `own` (any other
 * token); one that names it wins over one that does not, as a `query` does.
 * Go's own gates that run before every handler are modelled where a spec must be able to fail on them: the operator
 * reason on the `/tenants/{tenantId}/...` path door (`pathDoorRefusal`), and an impersonation token's limits
 * (`impersonationRefusal`: `/platform/*` refused but for two reads; once its session was ended through this mock,
 * every route answers 401 `stale_token` with the Bearer challenge).
 * Isolation: every Playwright worker runs its own copy on its own MOCK_PORT (tests/e2e/helpers/servers.ts), and the
 * e2e `test` resets it before and after every test (helpers/isolation.ts).
 */

import http from 'node:http';
import { URL } from 'node:url';
import { createBuiltIns } from './built-ins.mjs';

const builtIns = createBuiltIns();

/** @type {Array<{method:string,path:string,query?:Record<string,string>,token?:'impersonation'|'own',status:number,body?:unknown,text?:string,chunks?:string[],firstChunkDelayMs?:number,chunkDelayMs?:number,abortAfterChunks?:number,headers?:Record<string,string>,times?:number,echo?:string[],used?:number}>} */
const fixtures = [];
/** @type {Array<{method:string,path:string,query:string,body:string,authorization:string|null,'x-tenant-id':string|null,'x-tenant-scope-reason':string|null,'x-command-id':string|null,'x-device-token':string|null,at:number}>} */
const calls = [];
/** @type {Array<{method:string,path:string}>} Calls no fixture answered: a test that triggers one fails (helpers/test.ts). */
const unregistered = [];
/** Impersonation sessions ended through this mock (a 2xx DELETE): their tokens are `stale_token` from then on. */
const endedSessions = new Set();

/** A fixture's `query` ({ manager: 'left' }) holds when every named parameter has exactly that value. */
function queryHolds(f, searchParams) {
	return Object.entries(f.query ?? {}).every(([k, v]) => searchParams.get(k) === v);
}

/** Which token a fixture's `token` names: `impersonation` when the Bearer carries an `act` claim. */
function tokenKind(claims) {
	return claims?.act ? 'impersonation' : 'own';
}

function findFixture(method, pathname, searchParams, token) {
	// Last-match-wins: tests can override the sign-in helper's defaults
	// by registering the same path again. Scan reverse so the most recent
	// fixture for a given (method, path) takes effect. A fixture that names a `query` (the directory's
	// `?manager=left`, `?reports_to=`) or a `token` is the more specific answer, so it wins over one that names none.
	const specificity = (f) => (f.query ? 1 : 0) + (f.token ? 1 : 0);
	for (const specific of [2, 1, 0]) {
		for (let i = fixtures.length - 1; i >= 0; i--) {
			const f = fixtures[i];
			if (specificity(f) !== specific) continue;
			if (f.token && f.token !== token) continue;
			// `times` limits a fixture to its first N hits, then it falls through
			// to the earlier fixture for the same route (e.g. one 401, then 200).
			if (
				f.method === method &&
				f.path === pathname &&
				queryHolds(f, searchParams) &&
				(f.times === undefined || (f.used ?? 0) < f.times)
			)
				return f;
		}
	}
	const wildcards = fixtures
		.filter(
			(f) =>
				f.method === method &&
				f.path.endsWith('*') &&
				(!f.token || f.token === token) &&
				(f.times === undefined || (f.used ?? 0) < f.times)
		)
		.map((f) => ({ f, prefix: f.path.slice(0, -1) }))
		.filter(({ prefix }) => pathname.startsWith(prefix))
		.sort((a, b) => b.prefix.length - a.prefix.length);
	return wildcards[0]?.f ?? null;
}

/** `/api/v1/tenants/{tenantId}` and everything under it: Go's path-tenant routes (profile, lifecycle, audit, ...). */
const PATH_TENANT =
	/^\/api\/v1\/tenants\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

/** The claims of the request's Bearer token (the e2e tokens are unsigned and decodable), or null. */
function bearerClaims(authorization) {
	const payload = /^Bearer [^.]+\.([^.]+)\./.exec(authorization ?? '')?.[1];
	if (!payload) return null;
	try {
		return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
	} catch {
		return null;
	}
}

/**
 * Go's "path door" (authn/tenant_scope.go `pathTenantAccess`, BFF_API_CHANGES 4m): a platform operator whose URL
 * names a company other than their own needs `X-Tenant-Scope-Reason`, decided before the route's handler (so before
 * any fixture). The company's own people, and the operator in their own company, pass. "Operator" here is the
 * e2e token's `is_platform` without an impersonation `act` (Go also asks for the `platform` slug, which the e2e
 * personas do not carry). Returns the refusal, or null.
 */
function pathDoorRefusal(pathname, headers) {
	const pathTenant = PATH_TENANT.exec(pathname)?.[1];
	if (!pathTenant) return null;
	const claims = bearerClaims(headers.authorization);
	if (claims?.is_platform !== true || claims.act) return null;
	if (String(claims.tenant_id).toLowerCase() === pathTenant.toLowerCase()) return null;
	if (String(headers['x-tenant-scope-reason'] ?? '').trim() !== '') return null;
	return { error: 'tenant_scope_reason_required', message: 'X-Tenant-Scope-Reason is required' };
}

/** The marketplace purchase routes: Go refuses them to an impersonation session (BFF_API_CHANGES 5au, 5aw). */
const PURCHASE_ROUTE = /^\/api\/v1\/marketplace\/purchases(?:\/[^/]+\/retry)?$/;

/**
 * Go's limits on an impersonation session's token (ADR 0045, BFF_API_CHANGES 3, rows 35 and 66), before any handler:
 * once its session ended every route answers 401 `stale_token` with the Bearer challenge; while it lives,
 * `/platform/*` and the marketplace purchase answer 403 `impersonation_not_allowed`. Returns the refusal, or null.
 */
function impersonationRefusal(method, pathname, claims) {
	if (!claims?.act) return null;
	if (endedSessions.has(claims.act.session_id)) {
		return {
			status: 401,
			headers: { 'www-authenticate': 'Bearer realm="leadkart"' },
			body: { error: 'stale_token', message: 'The impersonation session has ended' }
		};
	}
	const platform = pathname.startsWith('/api/v1/platform/');
	if (platform || (method === 'POST' && PURCHASE_ROUTE.test(pathname))) {
		return {
			status: 403,
			body: {
				error: 'impersonation_not_allowed',
				message: 'Not allowed in an impersonation session'
			}
		};
	}
	return null;
}

const SESSION_PATH = /^\/api\/v1\/platform\/impersonation\/sessions\/([^/]+)$/;

function readBody(req) {
	return new Promise((resolve) => {
		const chunks = [];
		req.on('data', (c) => chunks.push(c));
		req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
	});
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
	const pathname = url.pathname;
	const method = req.method ?? 'GET';

	if (pathname.startsWith('/_mock/')) {
		const body = await readBody(req);
		if (pathname === '/_mock/reset' && method === 'POST') {
			fixtures.length = 0;
			calls.length = 0;
			unregistered.length = 0;
			endedSessions.clear();
			builtIns.reset();
			res.writeHead(204).end();
			return;
		}
		if (pathname === '/_mock/register' && method === 'POST') {
			fixtures.push(JSON.parse(body));
			res.writeHead(204).end();
			return;
		}
		if (pathname === '/_mock/registerMany' && method === 'POST') {
			fixtures.push(...JSON.parse(body));
			res.writeHead(204).end();
			return;
		}
		if (pathname === '/_mock/unregistered' && method === 'GET') {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify(unregistered));
			return;
		}
		if (pathname === '/_mock/calls' && method === 'GET') {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify(calls));
			return;
		}
		res.writeHead(404).end();
		return;
	}

	const body = await readBody(req);
	calls.push({
		method,
		path: pathname,
		query: url.search,
		body,
		authorization: req.headers.authorization ?? null,
		'x-tenant-id': req.headers['x-tenant-id'] ?? null,
		// ADR 0076 P3: the operator's reason, written by the BFF beside X-Tenant-Id.
		'x-tenant-scope-reason': req.headers['x-tenant-scope-reason'] ?? null,
		// The caller's address as the BFF told Go (a repeated header arrives joined with a comma).
		'x-forwarded-for': req.headers['x-forwarded-for'] ?? null,
		// Only a POST to a path ending /bulk or /bulk/retry carries one (the BFF forwards an allowlist of headers).
		'x-command-id': req.headers['x-command-id'] ?? null,
		// Go's known-browser header (F7): the BFF sends the cookie of the email being signed in
		'x-device-token': req.headers['x-device-token'] ?? null,
		at: Date.now()
	});

	const refused = pathDoorRefusal(pathname, req.headers);
	if (refused) {
		res.writeHead(400, { 'content-type': 'application/json' });
		res.end(JSON.stringify(refused));
		return;
	}
	const claims = bearerClaims(req.headers.authorization);
	const notAllowed = impersonationRefusal(method, pathname, claims);
	if (notAllowed) {
		res.writeHead(notAllowed.status, { 'content-type': 'application/json', ...notAllowed.headers });
		res.end(JSON.stringify(notAllowed.body));
		return;
	}

	const fixture = findFixture(method, pathname, url.searchParams, tokenKind(claims));
	if (!fixture) {
		const own = builtIns.handle(method, pathname, url.searchParams, body);
		if (own) {
			res.writeHead(own.status, { 'content-type': 'application/json' });
			res.end(own.body === undefined ? '' : JSON.stringify(own.body));
			return;
		}
		unregistered.push({ method, path: pathname });
		res.writeHead(404, { 'content-type': 'application/json' });
		res.end(JSON.stringify({ error: 'mock_not_registered', path: pathname, method }));
		return;
	}

	fixture.used = (fixture.used ?? 0) + 1;
	// Go ends the session on a 2xx DELETE: its token is stale from the next request on.
	const ended =
		method === 'DELETE' && fixture.status < 300 ? SESSION_PATH.exec(pathname)?.[1] : undefined;
	if (ended) endedSessions.add(decodeURIComponent(ended));
	if (fixture.text !== undefined) {
		res.writeHead(fixture.status, fixture.headers).end(fixture.text);
		return;
	}
	if (fixture.chunks) {
		await streamChunks(res, fixture);
		return;
	}
	const headers = { 'content-type': 'application/json', ...(fixture.headers ?? {}) };
	res.writeHead(fixture.status, headers);
	if (fixture.bodyBase64 !== undefined) return res.end(Buffer.from(fixture.bodyBase64, 'base64'));
	res.end(fixture.body !== undefined ? JSON.stringify(answerOf(fixture, body)) : '');
});

/**
 * A streamed file, as Go sends an export: the status and headers at once (no Content-Length), each chunk after its
 * delay; `abortAfterChunks` destroys the socket after that many, a body cut mid-stream.
 * @param {import('node:http').ServerResponse} res
 * @param {typeof fixtures[number]} fixture
 */
async function streamChunks(res, fixture) {
	res.writeHead(fixture.status, fixture.headers);
	res.flushHeaders();
	for (const [i, chunk] of (fixture.chunks ?? []).entries()) {
		const delay = i === 0 ? fixture.firstChunkDelayMs : fixture.chunkDelayMs;
		await new Promise((done) => setTimeout(done, delay ?? 0));
		if (i === fixture.abortAfterChunks) break;
		res.write(chunk);
	}
	if (fixture.abortAfterChunks !== undefined) res.destroy();
	else res.end();
}

/**
 * The fixture's body, with each `echo` member taken from the request's JSON body (Go answering with what the caller
 * named, as a bulk chunk's `import_id`); a member the request lacks keeps the fixture's value.
 * @param {{body?: unknown, echo?: string[]}} fixture
 * @param {string} requestBody
 */
function answerOf(fixture, requestBody) {
	if (!fixture.echo?.length || typeof fixture.body !== 'object' || fixture.body === null)
		return fixture.body;
	let sent;
	try {
		sent = JSON.parse(requestBody);
	} catch {
		return fixture.body;
	}
	const out = { .../** @type {Record<string, unknown>} */ (fixture.body) };
	for (const member of fixture.echo) if (sent && member in sent) out[member] = sent[member];
	return out;
}

const port = Number(process.env.MOCK_PORT);
if (!Number.isInteger(port) || port <= 0)
	throw new Error('MOCK_PORT is required (the harness passes each worker its own)');
server.listen(port, () => {
	// eslint-disable-next-line no-console
	console.log(`[mock-go] listening on http://localhost:${port}`);
});
