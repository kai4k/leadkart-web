/**
 * Every server file under `src/routes` is either HELD to the positional guard contract or pinned as
 * deliberately unguarded with a reason; a new file in neither group fails. The contract (see
 * `tests/support/server-file-guards.ts`): the guard is the first thing a load or an action does and
 * nothing else may run before it; the type checker only proves the guard names resolve to the real
 * declarations. There is no list of "calls that reach Go" to keep up to date.
 *
 * The second half is the walker's self-test: one synthetic offender per way past a guard the
 * reviews found (tests/support/server-file-offenders.ts), each refused for a stated reason, so a
 * walker that stops catching a shape fails here.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
	PINNED_LAYOUT_RESETS,
	contentHash,
	createAnalysis,
	kitModuleFileProblems,
	layoutResetProblems,
	listFiles,
	type Analysis
} from '../../support/server-file-guards.ts';
import {
	ACTION_OK,
	ACTION_REFUSED,
	CALLEE_CASES,
	KIT_FILES_OK,
	KIT_FILES_REFUSED,
	LOAD_OK,
	LOAD_REFUSED,
	MODULE_OK,
	MODULE_OK_MORE,
	MODULE_REFUSED,
	MODULE_REFUSED_MORE,
	PINNED_OK,
	PINNED_REFUSED,
	PLACEMENT_OK,
	PLACEMENT_REFUSED,
	RESET_OK,
	RESET_REFUSED,
	SELF_OK,
	SELF_REFUSED,
	SUPPORT_MODULES,
	SYNTH_DIR,
	type Offender
} from '../../support/server-file-offenders.ts';
import { sourceFiles } from '../helpers/source-files.ts';

const ROUTES_DIR = join(process.cwd(), 'src/routes');

/**
 * Server route files that are deliberately NOT held to the contract, EXACTLY, with the reason. A file
 * is here because the guard it would carry does not apply (no session yet) or is a different one
 * (an endpoint with its own ordered checks, proven by its own tests). Keep this short.
 */
const UNGUARDED: Record<string, string> = {
	'+layout.server.ts':
		'The root layout: serves the CSRF token, preferences and locale to every page, including the signed-out ones; no Go call.',
	'+page.server.ts':
		'The root page: redirects to /home or /signin from the access cookie alone; no Go call.',
	'(app)/+layout.server.ts':
		'The root of the guard chain: it loads the capabilities every section guard reads through parent(), and sends a signed-out user to /signin.',
	'(auth)/signin/+page.server.ts':
		'Sign-in: runs before a session exists; Go enforces credentials.',
	'(auth)/signin/verify/+page.server.ts':
		'The second factor at sign-in: before a session exists; Go checks the parked challenge and the code.',
	'(auth)/signin/setup/+page.server.ts':
		'Enrolling the second factor at sign-in: before a session exists; Go checks the parked challenge and the first code.',
	'(auth)/choose-company/+page.server.ts':
		"Chooses the company after the password or switches it: before a session exists, or with one; Go checks the token and the membership. No page binding in switch mode: Go refuses a membership that is not the caller's (422 not_yours).",
	'(dev)/+layout.server.ts':
		'The developer pages (styleguide, table bench): no session and no data to guard; its one statement answers 404 unless vite dev or the e2e build (NODE_ENV=test), so a production server serves none of them.',
	'auth/logout/+server.ts':
		'Sign-out: allowed with or without a live session; it only ends it (CSRF-checked).',
	'api/[...path]/+server.ts':
		'The BFF proxy: its own ordered checks (session ended, CSRF, scope fingerprint) run before the call to Go, proven by proxy*.test.ts and proxy-hardening.spec.ts.',
	'api/operator/scope/+server.ts':
		'Enter / exit an operator tenant context: its own ordered checks (session, CSRF, permission), proven by operator-scope-endpoint.test.ts.',
	'api/auth/step-up/+server.ts':
		'The second factor of a signed-in session: its own ordered checks (session ended, CSRF, access cookie), proven by step-up-endpoint.test.ts.',
	'api/auth/login-challenge/+server.ts':
		"The sign-in captcha challenge: before a session exists, same origin only; the handler reads and writes no cookie; Go's answer passed through, proven by login-challenge-endpoint.test.ts.",
	'api/client-errors/+server.ts':
		'Browser error intake: no session or cookie needed (the sign-in and legal pages break too), no Go call, no cookie read or written; its own ordered checks (same origin and a JSON body, 30 a minute per client and 300 in all, the body within its caps) before one log line, proven by client-errors-endpoint.test.ts.',
	'open/[...path]/+server.ts':
		'Streams a stored image for an <img>: its own ordered checks (session, Sec-Fetch-Site, scope fingerprint from the ctx parameter) before goFetch; proven by open-route.test.ts.',
	'd/[token]/+page.server.ts':
		"Public shared document: no session, no cookie; Go's print data for a token; proven by shared-document.test.ts.",
	'print/[kind]/[id]/+page.server.ts':
		'A print page, outside (app) so no shell prints: its own ordered checks (session, forced change, scope fingerprint from the ctx parameter) before goFetch; Go authorises per document kind; proven by print-route.test.ts.'
};

/**
 * The server functions each UNGUARDED file may reference, EXACTLY (`<file under src/lib/server>#<name>`
 * with the reason it is there). A pinned file is not walked, so without this a later Go call added to
 * an `(auth)` file or an endpoint would go unnoticed: a new reference from `#lib/server/**` fails
 * until it is added here with a reason (and a removed one until it is deleted).
 */
const UNGUARDED_CALLEES: Record<string, Record<string, string>> = {
	'+layout.server.ts': {
		'src/lib/server/cookies.ts#CSRF_COOKIE': 'The cookie name the CSRF token is read from.'
	},
	'+page.server.ts': {
		'src/lib/server/auth-refresh.ts#assertRefreshReachable':
			'Answers 503 instead of a redirect to sign-in when only the refresh outage hides the session.',
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Reads the access cookie to decide the redirect.'
	},
	'(app)/+layout.server.ts': {
		'src/lib/server/auth-refresh.ts#assertRefreshReachable':
			'Outage of the refresh endpoint is a 503, not a sign-out.',
		'src/lib/server/capabilities.ts#loadCapabilities':
			'The one capabilities read every guard reads through parent(): the signed-in caller, or the company a held impersonation session acts as (its scoped token).',
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Is there a session at all.',
		'src/lib/server/cookies.ts#mustChangePassword':
			'The forced-change flag the layout redirects on.',
		'src/lib/server/scope.ts#clearOperatorScope':
			'A dead or no-longer-permitted scope cookie is cleared.',
		'src/lib/server/scope.ts#readOperatorScope': 'The operator context the page data carries.',
		'src/lib/server/scope.ts#scopeFingerprint': 'The context fingerprint the page data carries.'
	},
	'(auth)/signin/+page.server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch': 'The login call: the only call this page makes to Go.',
		'src/lib/server/cookies.ts#takeSigninNotice':
			'The load reads the one-word sign-in notice once and deletes it (a name from a fixed list; no Go call).',
		'src/lib/server/cookies.ts#clearCompanyChoice':
			'The load drops any parked company choice: arriving at sign-in abandons it (review I-3; no Go call).',
		'src/lib/server/cookies.ts#clearMfaChallenge':
			'The load drops a half-finished second factor the same way (no Go call).',
		'src/lib/server/auth-errors.ts#validationFieldKeys': 'Maps Go field errors to form keys.',
		'src/lib/server/device.ts#deviceHashOf':
			"The first 16 hex of SHA-256 of the form's lowercased email: which email's device cookie this sign-in uses (pure; no I/O).",
		'src/lib/server/device.ts#deviceHeaders':
			"The login call's X-Device-Token: this email's httpOnly device cookie, none when the browser has none (a cookie read, no Go call).",
		'src/lib/server/form-action.ts#callGoForAction': 'Runs the Go call with outage handling.',
		'src/lib/server/form-action.ts#failForm': 'Form failure helper.',
		'src/lib/server/form-action.ts#failOutage': 'Form failure helper.',
		'src/lib/server/redirect.ts#safeRedirectPath': 'Validates the `next` redirect target.',
		'src/lib/server/signin-continuation.ts#continueSignIn':
			"Maps the login answer: opens the session, or parks Go's opaque company-choice or second-factor token and redirects, or fails the form (no Go call)."
	},
	'(auth)/signin/verify/+page.server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch':
			'The one call: POST /v1/auth/login/mfa with the parked token and the code.',
		'src/lib/server/cookies.ts#readMfaChallenge':
			'The parked challenge token (httpOnly cookie); none: back to sign-in.',
		'src/lib/server/device.ts#readMfaRef':
			'The email hash parked with the challenge (a cookie read, trusted only when its MAC covers this token).',
		'src/lib/server/device.ts#deviceHeaders':
			"X-Device-Token from that email's httpOnly device cookie, never the browser's value.",
		'src/lib/server/form-action.ts#callGoForAction': 'Runs the Go call with outage handling.',
		'src/lib/server/form-action.ts#failForm': 'Form failure helper.',
		'src/lib/server/form-action.ts#failOutage': 'Form failure helper.',
		'src/lib/server/redirect.ts#safeRedirectPath': 'Validates the `next` redirect target.',
		'src/lib/server/signin-continuation.ts#continueSignIn':
			"Maps Go's answer as sign-in does; 401 mfa_challenge_expired restarts sign-in."
	},
	'(auth)/signin/setup/+page.server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch':
			'Two calls: the enrolment (the load) and its confirmation (the action), both with the parked token.',
		'src/lib/server/go-fetch.ts#readGoError': "A refused enrolment's code.",
		'src/lib/server/cookies.ts#readMfaChallenge': 'The parked challenge token (httpOnly cookie).',
		'src/lib/server/cookies.ts#readMfaDone':
			'The marker a finished enrolment leaves, so a reload says the codes were shown once.',
		'src/lib/server/cookies.ts#setMfaDone': 'Leaves that marker (a fixed list of next paths).',
		'src/lib/server/cookies.ts#clearMfaChallenge': 'The challenge is used once.',
		'src/lib/server/cookies.ts#clearAuthCookies':
			'A company choice: a session already in the browser ends before the choice is parked.',
		'src/lib/server/cookies.ts#setCompanyChoice':
			"Parks Go's opaque company-choice token in the httpOnly picker cookie.",
		'src/lib/server/auth-refresh.ts#establishSession':
			'Writes the session cookies from the confirmation answer; the tokens never reach the page.',
		'src/lib/server/auth-refresh.ts#tokenPairSchema': 'Validates that session.',
		'src/lib/server/device.ts#readMfaRef': 'The email hash parked with the challenge.',
		'src/lib/server/device.ts#deviceHeaders':
			"The confirmation's X-Device-Token from that email's httpOnly device cookie.",
		'src/lib/server/device.ts#setChoiceRef':
			'Parks the email hash beside a company-choice token, as sign-in does.',
		'src/lib/server/form-action.ts#callGoForAction': 'Runs the Go call with outage handling.',
		'src/lib/server/form-action.ts#failForm': 'Form failure helper.',
		'src/lib/server/form-action.ts#failOutage': 'Form failure helper.',
		'src/lib/server/form-action.ts#goFailureKey': "Go's refusal in the form's words.",
		'src/lib/server/signin-continuation.ts#restartSignIn':
			'The challenge expired: cleared, notice set, back to sign-in.',
		'src/lib/server/signin-continuation.ts#refuseSignIn':
			'A refused confirmation is answered as a refused sign-in step.'
	},
	'(auth)/choose-company/+page.server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch':
			'The two anonymous choice calls: POST /v1/auth/login/companies (the list) and /v1/auth/login/company (the choice).',
		'src/lib/server/go-fetch.ts#goFetch':
			"The switch: POST /v1/auth/company-switches with the session Bearer, scoped:false (one refresh on Go's challenge).",
		'src/lib/server/go-fetch.ts#readGoError':
			'Reads the refusal: its code (the 403s) and the membership_id field (422 already_current or not).',
		'src/lib/server/go-rate-limit.ts#throwGoRateLimited':
			"The list's 429 (the person's choice budget): the error page says how long to wait.",
		'src/lib/server/capabilities.ts#loadCapabilities':
			"Switch mode: the caller's companies and current membership (capabilities `companies`).",
		'src/lib/server/device.ts#deviceHeaders':
			"Sign-in mode: the choice call's X-Device-Token, from the cookie of the email parked with the choice token (never the browser's value).",
		'src/lib/server/device.ts#readChoiceRef':
			'The email hash parked with the choice token (a cookie read, validated as 16 hex).',
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Is there a session (switch mode) at all.',
		'src/lib/server/cookies.ts#readCompanyChoice':
			'The parked choice token: present means sign-in mode.',
		'src/lib/server/cookies.ts#clearCompanyChoice':
			'The token is used once: dropped when Go refuses it (after a choice, establishSession drops it).',
		'src/lib/server/cookies.ts#setSigninNotice':
			'The company_choice_expired notice the sign-in page says once (a name from the fixed list).',
		'src/lib/server/auth-refresh.ts#establishSession':
			'Writes the session cookies from the login answer (and ends any operator scope and any parked choice), as sign-in does.',
		'src/lib/server/auth-refresh.ts#tokenPairSchema': 'Validates the login answer.',
		'src/lib/server/auth-refresh.ts#endSession':
			'A switch whose 401 survived the one refresh: the session is over (cookies cleared, notice set).',
		'src/lib/server/auth-refresh.ts#assertRefreshReachable':
			'Switch mode without an access cookie: an unreachable refresh is a 503, not a sign-in bounce.',
		'src/lib/server/auth-errors.ts#signInRefusalKey':
			"The login's after-the-password 403s in sign-in's words.",
		'src/lib/server/form-action.ts#callGoForAction': 'Runs the Go call with outage handling.',
		'src/lib/server/form-action.ts#failForm': 'Form failure helper.',
		'src/lib/server/form-action.ts#failFromStatus': 'Form failure helper.',
		'src/lib/server/form-action.ts#failOutage': 'Form failure helper.',
		'src/lib/server/form-action.ts#goFailureKey':
			'Any other 403 (impersonation_not_allowed, password_change_required) in its own words.',
		'src/lib/server/redirect.ts#safeRedirectPath': 'Validates the `next` redirect target.',
		'src/lib/server/redirect.ts#withNext': 'Carries `next` on to sign-in again: pure.',
		'src/lib/server/redirect.ts#landingAfterSignIn':
			'The forced password change first, else `next`: pure, the one landing rule after a login answer.'
	},
	// No server function at all: the gate reads Kit's `dev` and NODE_ENV, nothing else.
	'(dev)/+layout.server.ts': {},
	'auth/logout/+server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch': 'Revokes the refresh token at Go.',
		'src/lib/server/go-fetch.ts#endHeldImpersonation':
			"Ends a held impersonation session at Go first (best effort: one DELETE with the operator's token, while the access cookie is still here) and drops lk_imp.",
		'src/lib/server/cookies.ts#REFRESH_COOKIE': 'The refresh token to revoke.',
		'src/lib/server/cookies.ts#clearAuthCookies': 'Ends the session in the browser.',
		'src/lib/server/csrf.ts#assertCsrf': 'CSRF check.',
		'src/lib/server/scope.ts#clearOperatorScope': 'Sign-out ends any operator context.',
		'src/lib/server/log.ts#log': 'Records a revoke Go refused (the status only, no token).'
	},
	'api/[...path]/+server.ts': {
		'src/lib/server/device.ts#deviceHeaders':
			"X-Device-Token for step-up and the signed-in code routes, from the BFF's own cookie of the session's email (a cookie read; a browser-sent value is never copied).",
		'src/lib/server/device.ts#readDeviceRef':
			'Which email the session was signed in with (the hash, validated as 16 hex).',
		'src/lib/server/device.ts#readsDeviceToken':
			'Whether this method and path is one of the four routes that read the header (pure).',
		'src/lib/server/auth-refresh.ts#isAuthExpired':
			'Decides whether a 401 from Go is an expired session.',
		'src/lib/server/auth-refresh.ts#refreshSession': 'The one silent renewal, then one replay.',
		'src/lib/server/body-limits.ts#bodySizeRefusal':
			"The body's length against the path's cap, before it is read: 411 for an upload without a length, 413 above the cap (pure, reads headers only).",
		'src/lib/server/body-limits.ts#bodyTooLarge':
			'413 body_too_large when a body without a length runs past 1 MiB (a fixed JSON answer).',
		'src/lib/server/body-limits.ts#DEFAULT_BODY_LIMIT': 'The 1 MiB every path but an upload takes.',
		'src/lib/server/body-limits.ts#declaredLength':
			"The request's own Content-Length as a number (pure, reads headers only): the length an upload is counted to and forwarded with.",
		'src/lib/server/body-limits.ts#readBodyCapped':
			'Reads a non-upload body into memory once, stopping past 1 MiB (the buffer a refresh replays).',
		'src/lib/server/body-limits.ts#UPLOAD_IDLE_MS':
			'The 30 s an upload may go without a byte while it sends (a constant).',
		'src/lib/server/body-limits.ts#uploadLimit':
			'Is this an upload path (the one table), and its time to first byte: its body streams to Go unbuffered and is never replayed.',
		'src/lib/server/client-address.ts#setClientAddress': 'Forwards the client address to Go.',
		'src/lib/server/command-id.ts#forwardedCommandId':
			'The one browser header forwarded: X-Command-Id of a write (POST, PUT, PATCH, DELETE), only when it is a UUID.',
		'src/lib/server/config.ts#config': 'Upstream base URL and timeouts.',
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'The Bearer source.',
		'src/lib/server/cookies.ts#clearImpersonation':
			'Drops the held impersonation token: its session ended (DELETE answered) or Go refused it (401 stale_token).',
		'src/lib/server/cookies.ts#sessionEnded': 'Session check before CSRF.',
		'src/lib/server/cookies.ts#sessionRenewalPending':
			'A pending renewal is a 503, not a sign-out.',
		'src/lib/server/csrf.ts#assertCsrf': 'CSRF check.',
		'src/lib/server/json-error-response.ts#jsonError': 'JSON error answer.',
		'src/lib/server/json-error-response.ts#upstreamJsonError': 'JSON error answer for an outage.',
		'src/lib/server/impersonation.ts#bearerFor':
			'The one route table: which token a call carries while a session is held (pure, no I/O).',
		'src/lib/server/impersonation.ts#sendsOperatorScope':
			'The impersonation session calls never carry X-Tenant-Id or the reason (pure, no I/O).',
		'src/lib/server/impersonation.ts#sessionIdOf':
			'The session a create answer names, to end one the BFF could not hold (pure, no I/O).',
		'src/lib/server/go-fetch.ts#endImpersonationSession':
			"A second Go call: one best-effort DELETE of a session Go opened that the BFF could not hold, or of the held session after a 401 without a challenge to its token (the operator's token, never beside the scope).",
		'src/lib/server/go-fetch.ts#endSessionsJustOpened':
			"Second Go calls after a create with no answer: the operator's session list, then a best-effort DELETE of each session this operator opened on that company since the call went out.",
		'src/lib/server/impersonation.ts#endsHeldSession':
			'Is this the DELETE of the held session (pure, no I/O).',
		'src/lib/server/impersonation.ts#holdImpersonation':
			"Writes the create answer's scoped token into lk_imp (httpOnly, SameSite=Strict, Path=/, the session's lifetime).",
		'src/lib/server/impersonation.ts#readImpersonation':
			'The held session, bound to the signed-in operator (cookie read only).',
		'src/lib/server/log.ts#log':
			'JSON warn lines: Go answers 500 or more, Go cannot be reached (or timed out), or an impersonation answer cannot be held: the correlation id, the route id, the method, the status and the duration; never the path, query, a header or a body (allow-listed keys only, no I/O but stdout).',
		'src/lib/server/proxy.ts#buildUpstreamUrl': 'The only way a request path becomes a Go URL.',
		'src/lib/server/proxy.ts#idleBoundedBody':
			"Go's streamed answer body with an idle limit (30 s with no byte ends it, a long export that keeps sending is never cut); no I/O of its own (timers and the response's stream).",
		'src/lib/server/proxy.ts#isTokenEndpoint': 'Token endpoints are never proxied.',
		'src/lib/server/proxy.ts#pickResponseHeaders': 'Allowlist of response headers.',
		'src/lib/server/proxy.ts#scrubsTokens': 'Token fields never reach the browser.',
		'src/lib/server/proxy.ts#stripTokenFields': 'Token fields never reach the browser.',
		'src/lib/server/proxy.ts#upstreamStatus': 'Maps an upstream failure to a status.',
		'src/lib/server/proxy.ts#upstreamTimeout': 'Upstream deadline.',
		'src/lib/server/proxy.ts#uploadTransfer':
			"An upload's body as Go receives it (counted, cut past its declared length) and its clocks: 30 s idle while sending, then the path's time to first byte; no I/O of its own (timers and the request's stream).",
		'src/lib/server/scope-context.ts#pageShowsCurrentContext': 'The context fingerprint check.',
		'src/lib/server/scope.ts#clearOperatorScope':
			'A session that opens ends the operator scope (the two are exclusive).',
		'src/lib/server/scope.ts#readOperatorScope':
			'The X-Tenant-Id source (the BFF is its only writer).',
		'src/lib/server/scope.ts#scopeFingerprint':
			'The new context fingerprint the impersonation start and end answer carry.'
	},
	'api/operator/scope/+server.ts': {
		'src/lib/server/go-fetch.ts#goFetch':
			"The tenant lookup by slug (scoped:false, asOperator: the operator's token even while a session is held).",
		'src/lib/server/go-fetch.ts#endHeldImpersonation':
			"Once the entry is made, a held impersonation session ends (best effort: one DELETE with the operator's token) and lk_imp goes: the two contexts are exclusive.",
		'src/lib/server/capabilities.ts#loadCapabilities':
			"The permission check for entering a context: the operator's own (asOperator), even while a session is held.",
		'src/lib/server/auth-refresh.ts#stepUp':
			"Another company with two-step sign-in in force and no recent step-up: POST /v1/auth/step-up with the operator's own token and the code; only the access cookie is replaced.",
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Is there a session.',
		'src/lib/server/cookies.ts#sessionEnded': 'Session check before CSRF.',
		'src/lib/server/cookies.ts#sessionRenewalPending':
			'A pending renewal is a 503, not a sign-out.',
		'src/lib/server/csrf.ts#assertCsrf': 'CSRF check.',
		'src/lib/server/json-error-response.ts#jsonError': 'JSON error answer.',
		'src/lib/server/json-error-response.ts#upstreamJsonError': 'JSON error answer for an outage.',
		'src/lib/server/log.ts#log':
			'One JSON error line when a scope is not signed (502): the correlation id, the route id, the status, and for a tenant that fails a schema the failing field paths; never a value, the slug or the reason (allow-listed keys only, no I/O but stdout).',
		'src/lib/server/scope-context.ts#pageShowsCurrentContext':
			'The exit needs the fingerprint of the context shown.',
		'src/lib/server/scope.ts#clearOperatorScope': 'Leaving the context clears the cookie.',
		'src/lib/server/scope.ts#readOperatorScope': 'The context the answer names.',
		'src/lib/server/scope.ts#sameTenant':
			"Is the resolved tenant the caller's own (Go's sameID): pure, no I/O; decides whether a reason is needed.",
		'src/lib/server/scope.ts#scopeFingerprint': 'The fingerprint the answer carries.',
		'src/lib/server/scope.ts#setOperatorScope': 'Entering the context writes the signed cookie.'
	},
	'api/auth/step-up/+server.ts': {
		'src/lib/server/auth-refresh.ts#stepUp':
			"POST /v1/auth/step-up with the person's own token and known-browser header; a success replaces the access cookie only.",
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Is there a session.',
		'src/lib/server/cookies.ts#sessionEnded': 'Session check before CSRF.',
		'src/lib/server/cookies.ts#sessionRenewalPending':
			'A pending renewal is a 503, not a sign-out.',
		'src/lib/server/csrf.ts#assertCsrf': 'CSRF check.',
		'src/lib/server/json-error-response.ts#jsonError': 'JSON error answer.',
		'src/lib/server/json-error-response.ts#upstreamJsonError': 'JSON error answer for an outage.'
	},
	'api/auth/login-challenge/+server.ts': {
		'src/lib/server/proxy.ts#goAuthFetch': 'The one Go call: the public challenge.',
		'src/lib/server/json-error-response.ts#upstreamJsonError': 'JSON error answer for an outage.',
		'src/lib/server/json-error-response.ts#jsonError':
			'JSON error answer (403 cross origin, 502 from a failing upstream).',
		'src/lib/server/same-origin.ts#sameOriginSite': 'Reads Sec-Fetch-Site only: no I/O.'
	},
	'api/client-errors/+server.ts': {
		'src/lib/server/client-errors.ts#clientReportWait':
			'The rate: 30 reports a minute per client (an IPv6 client by its /64) and 300 in all (in-memory buckets; one warn line for what the ceiling refused): no Go call.',
		'src/lib/server/client-errors.ts#sameOriginReport':
			"First: 403 unless Sec-Fetch-Site is same-origin (else an Origin equal to the app's), 415 unless the body is declared JSON; reads request headers only.",
		'src/lib/server/client-errors.ts#readClientErrorReport':
			'Reads the body once, capped at 16 KiB, and parses it against the report schema: no Go call.',
		'src/lib/server/client-errors.ts#logClientError':
			'The one log line (log.ts scrubs the message and the stack): no Go call.',
		'src/lib/server/json-error-response.ts#jsonError': 'JSON error answer (429 / 400).'
	},
	'd/[token]/+page.server.ts': {
		'src/lib/server/go-fetch.ts#fetchSharedDocument':
			'The one GET to Go: the shared document by its token, no Authorization or tenant header.'
	},
	'print/[kind]/[id]/+page.server.ts': {
		'src/lib/server/auth-refresh.ts#assertRefreshReachable':
			'Go down during a refresh is 503, not a sign-out: reads locals only.',
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Reads the access cookie: no session, sign in.',
		'src/lib/server/cookies.ts#mustChangePassword':
			'A forced password change goes first: cookie read.',
		'src/lib/server/go-fetch.ts#goFetch': 'The one GET to Go: the print data of one document.',
		'src/lib/server/scope-context.ts#pageShowsContext':
			'The ctx parameter must name the context the cookies name now.',
		'src/lib/server/scope.ts#readOperatorScope': 'The operator scope that fingerprint covers.'
	},
	'open/[...path]/+server.ts': {
		'src/lib/server/cookies.ts#ACCESS_COOKIE': 'Reads the access cookie: no session, sign in.',
		'src/lib/server/cookies.ts#sessionRenewalPending':
			'A session only waiting on its refresh is not sent to sign-in.',
		'src/lib/server/file-stream.ts#IMAGE_TYPES': 'The types a stored file may answer with: data.',
		'src/lib/server/file-stream.ts#streamFile':
			"Go's body under a pinned type and a default-src none CSP: no Go call, no cookie.",
		'src/lib/server/go-fetch.ts#goFetch': 'The one GET to Go: a file.',
		'src/lib/server/plain-page.ts#plainPage': 'The fixed one-line HTML of a refusal.',
		'src/lib/server/same-origin.ts#sameOriginSite': 'Reads Sec-Fetch-Site only: no I/O.',
		'src/lib/server/scope-context.ts#pageShowsContext':
			'The ctx parameter must name the context the cookies name now.',
		'src/lib/server/scope.ts#readOperatorScope': 'The operator scope that fingerprint covers.'
	}
};

/**
 * The LOCAL modules (outside `src/lib/server`) each UNGUARDED file may import as values, EXACTLY
 * (repo-relative path with the reason). A helper there can call Go without any `#lib/server` reference,
 * so the callee pin above cannot see it: a new local value import fails until it is listed here.
 * Namespace and dynamic imports of `#lib/server/**` are refused outright (see `pinnedFileProblems`).
 */
const UNGUARDED_LOCAL_IMPORTS: Record<string, Record<string, string>> = {
	'(app)/+layout.server.ts': {
		'src/lib/config/nav.ts':
			'The nav table the layout filters by capabilities: pure data and predicates.',
		'src/lib/api/capabilities-refresh.ts':
			'Only the CAPABILITIES_DEPENDENCY constant (the layout depends on it).',
		'src/lib/api/scope-header.ts': 'Only the SCOPE_DEPENDENCY constant and the operator path test.'
	},
	'(auth)/signin/+page.server.ts': {
		'src/lib/features/auth/schemas.ts': 'The Zod schema of the login form: no I/O.'
	},
	'(auth)/signin/verify/+page.server.ts': {
		'src/lib/features/auth/mfa.ts': 'The code shapes (authenticator or recovery code): pure.'
	},
	'(auth)/signin/setup/+page.server.ts': {
		'src/lib/features/auth/mfa.ts': 'The code shapes: pure.',
		'src/lib/features/auth/schemas.ts':
			'Zod schemas of the secret and the confirmation answer: no I/O.'
	},
	'(auth)/choose-company/+page.server.ts': {
		'src/lib/api/api-errors.ts': 'parseRetryAfter only (the 429 countdown): no I/O.',
		'src/lib/features/auth/schemas.ts':
			'Zod schemas of the picker field and the company list answer: no I/O.'
	},
	'api/[...path]/+server.ts': {
		'src/lib/api/api-errors.ts': 'Error code constants: no I/O.',
		'src/lib/api/scope-header.ts':
			'The scope-context header and the scope_changed answer constants.'
	},
	'api/operator/scope/+server.ts': {
		'src/lib/api/api-errors.ts': 'Error code constants: no I/O.',
		'src/lib/api/scope-header.ts': 'The scope_changed answer constants.',
		'src/lib/api/scope-reason.ts':
			'The operator reason rule (ADR 0076 P3: trim, 1-500 printable ASCII) and its 400 code: pure, no I/O.',
		'src/lib/config/nav.ts': 'The nav table the permission check reads: pure data and predicates.'
	},
	'api/auth/step-up/+server.ts': {
		'src/lib/api/api-errors.ts': 'Error code and message constants: no I/O.'
	},
	// no local value import: everything it uses is under src/lib/server and pinned above
	'api/client-errors/+server.ts': {},
	'open/[...path]/+server.ts': {
		'src/lib/utils/uuid.ts': 'isUuid, the one record id shape: pure.'
	},
	// no local value import: everything it uses is under src/lib/server and pinned above
	'd/[token]/+page.server.ts': {
		'src/lib/api/generated/contract/documents.ts': 'The Zod schema of the print data: no I/O.'
	},
	'print/[kind]/[id]/+page.server.ts': {
		'src/lib/api/generated/contract/documents.ts': 'The Zod schema of the print data: no I/O.',
		'src/lib/features/documents/types.ts': 'The list of document kinds: pure data.',
		'src/lib/utils/date-only.ts': 'isDateOnly, the shape of a statement range: pure.',
		'src/lib/utils/uuid.ts': 'isUuid, the one record id shape: pure.'
	}
};

/**
 * The reviewed content hash of every UNGUARDED file. Two limits of the pins above are inherent: a
 * file pinned to `goFetch` may add a second Go call unnoticed, and the proxy's global `fetch` is not
 * pinned. What covers them is a person reading the file when it changes: any edit to one of these files
 * fails `the reviewed hash` test until the file has been read (every call it makes, every cookie it
 * sets) and the hash below is updated on purpose, in the same commit. Never update it from the failure
 * output alone.
 */
const UNGUARDED_REVIEWED: Record<string, string> = {
	// New (2026-12-20): one public GET to Go through goAuthFetch, no body, no cookie; status and body passed
	// through, no-store. Read in full.
	// Captcha review fixes (2026-12-20), read in full: 403 first for a cross-site request (sameOriginSite, request
	// headers only); the same one public GET; a 5xx or non-JSON answer is our own 502; a 429 keeps Retry-After. No
	// cookie read or written, no new header forwarded. Hash by scratch sha256 script (CRLF normalised).
	'api/auth/login-challenge/+server.ts': '737c718a4f6dd5568e24f08a',
	'+layout.server.ts': 'a3aa6cf586cade7fa9c7c830',
	// /home review (2026-11-26, pinned batch): the signed-in target is /home (the route /dashboard
	// became); one cookie read (the access cookie), assertRefreshReachable, no Go call, no cookie set.
	// Re-read in full.
	'+page.server.ts': '5dd762f941d0cd22c2839d05',
	// Comment-only review (2026-11-26, pinned batch, N-M9): the capabilities comment now says
	// "another 4xx" redirects and 429/5xx is thrown 503. No code, import, call or cookie changed.
	// Re-read in full.
	// Comment-only review (2026-11-29, FI4, after fix/live-people 1fd1394e): the capabilities comment now
	// says Go's 429 is thrown as the app's 429 with Go's wait (go-rate-limit.ts throwGoRateLimited, called
	// inside loadCapabilities) and 5xx as 503. Go call unchanged (the one capabilities read via
	// loadCapabilities); cookies unchanged (reads the access cookie, mustChangePassword and the scope
	// cookie; clearOperatorScope is the only write); imports and callees unchanged. Re-read in full; hash
	// computed from the file (sha256, CRLF normalised).
	'(app)/+layout.server.ts': 'e7a32c8d414b40da8acd65eb',
	// /home review (2026-11-26, pinned batch): a forced change with no ?next= (safeRedirectPath's
	// /home fallback) goes to the bare /must-change-password. Go call unchanged (the one login via
	// goAuthFetch); cookies unchanged (establishSession on success, takeSigninNotice in the load).
	// Re-read in full.
	// Go answers review (2026-11-27, BFF_API_CHANGES 4p A-2/A-3): 403 account_suspended joins the
	// after-the-password refusals (the form's suspended screen); a 401 now reads Go's body once
	// (readGoError, already pinned) and passes attempts_left only when it is an integer 1..9 (Go sends
	// it for every address, so it tells nothing Go did not; nothing logged). Go call unchanged (the one
	// login via goAuthFetch); cookies unchanged (establishSession on success, takeSigninNotice in the
	// load); no new import. Re-read in full.
	// Account recovery fix wave (2026-12-04, BFF_API_CHANGES 5l): 403 temporary_password_expired joins the
	// after-the-password refusals as its own form line (auth.errors.temporaryPasswordExpired: ask the admin for a
	// new reset), never the suspended screen. Go answers it only after the password verified, so it says nothing
	// about an account to a stranger. Go call unchanged (the one login via goAuthFetch); cookies unchanged
	// (establishSession on success, takeSigninNotice in the load); no new import, nothing logged. Re-read in full.
	// Company choice review (2026-12-07, ADR 0079, BFF_API_CHANGES 5m part 2): one more Go answer handled, 403
	// company_choice_required: the body is parsed (companyChoiceRequiredSchema: token + expires_at required, else 502
	// unexpected and nothing set) and ONE cookie is set, lk_company_choice (setCompanyChoice: Go's opaque token only,
	// httpOnly, Secure in prod, SameSite=Strict, Path=/choose-company, maxAge to its expiry within 1..300 s), then 303
	// to /choose-company with the validated next (withNext). The refusal table moved to auth-errors.ts
	// (signInRefusalKey, same four codes); the landing rule to redirect.ts (landingAfterSignIn, same targets). Go call
	// unchanged (the one login via goAuthFetch); other cookies unchanged (establishSession on success, takeSigninNotice
	// in the load); local imports unchanged (api-errors.ts, schemas.ts); the refused body is read once before the 403
	// branches; nothing logged. Re-read in full; hash computed from the file (sha256, CRLF normalised).
	// Company choice fix round (2026-12-07, review I-3): a parked choice no longer outlives the sign-in it belonged
	// to. The load now also calls clearCompanyChoice (one cookie DELETE, lk_company_choice at Path=/choose-company,
	// on every visit: the browser never sends that cookie here, so it cannot be tested first; no Go call, nothing
	// read). The 403 company_choice_required branch now calls clearAuthCookies before setCompanyChoice: the access,
	// refresh (both paths), CSRF and forced-change cookies of a session already in the browser are deleted, as a 200
	// would have replaced them, so that session's "Switch company" can never list the parked person's companies. Go
	// call unchanged (the one login via goAuthFetch); establishSession (now also dropping a parked choice) on success;
	// takeSigninNotice in the load; local imports unchanged; nothing logged. Re-read in full after prettier; hash
	// computed from the file (sha256, CRLF normalised).
	// Known browser review (2026-12-18, gap audit F7, BFF_API_CHANGES 5ap), read in full. The one Go call is unchanged
	// (goAuthFetch POST /v1/auth/login) and now carries X-Device-Token from deviceHeaders(cookies, deviceHashOf(email)):
	// the cookie of the FORM's email only, none when the browser has none; nothing the browser sent is copied. Cookies:
	// new on the company-choice branch, lk_company_choice_ref (setChoiceRef: the 16-hex hash of the email, httpOnly,
	// SameSite=Strict, Path=/choose-company, 300 s, never the address); on a 200 establishSession(cookies, tokens,
	// deviceHash) writes the per-email device cookie from the answer's device_token and lk_device_ref (the hash) -
	// device_token is parsed by tokenPairSchema and goes no further: the action only redirects, no body reaches the
	// browser. The 423 copy is words only (en.json). Imports and other callees unchanged; nothing logged. Re-read in
	// full after prettier; hash computed with a scratch sha256 script (CRLF normalised), not from a failure.
	// F7 fix wave 1 review (2026-12-18, M-2), re-read in full: the one changed line passes the choice token to
	// setChoiceRef(cookies, deviceHash, token), which now writes lk_company_choice_ref as `<hash>.<HMAC(hash, token)>`
	// (the BFF's cookie secret, its own label), so a hash planted by script is never trusted at the picker. Go call,
	// other cookies, imports and callees unchanged; nothing logged. Hash by scratch sha256 script, not from a failure.
	// Second factor review (2026-12-19, PL-WebB Task 5), read in full. The one Go call is unchanged (goAuthFetch POST
	// /v1/auth/login with the email's X-Device-Token). Its answer is now mapped by signin-continuation.ts
	// (continueSignIn: same branches, plus 403 mfa_required / mfa_enrolment_required, which parks lk_mfa and
	// lk_mfa_ref and drops a session already in the browser). The load now also calls clearMfaChallenge. Nothing
	// logged; no password or code in any returned value. Hash by scratch sha256 script, not from a failure.
	// Sign-in captcha (2026-12-20, Go ADR 0093): the action reads one more form field, captcha, and adds it to the one login
	// call's body when present. Same Go call, cookies and imports; nothing logged. Re-read in full.
	'(auth)/signin/+page.server.ts': '89aad05a21648cd7f68e1c8c',
	// New (2026-12-19, PL-WebB Task 5), read in full. load: redirect to /signin without lk_mfa; no call. Action:
	// one Go call, POST /v1/auth/login/mfa {mfa_token, code} with X-Device-Token from the parked email's cookie;
	// cookies only through continueSignIn (session on 200, choice on company_choice_required, restart on 401
	// mfa_challenge_expired). The code is never returned to the page and nothing is logged.
	'(auth)/signin/verify/+page.server.ts': '444bbdea0ec91ef326b5dd66',
	// New (2026-12-19, PL-WebB Task 5), read in full. load (no-store): POST /v1/auth/login/mfa/enrolment {mfa_token},
	// the secret and otpauth URI go to the page (they are what it shows). Action `confirm`: POST
	// .../enrolment/confirmation {mfa_token, code} with X-Device-Token; the session is written by establishSession
	// (or the company choice parked) and only the recovery codes and the next path are returned: no token reaches
	// the page. Nothing logged.
	// Comment-only review (2026-12-19, PL-WebB review M3), re-read in full: the load says why its POST is safe to
	// repeat. No code, import, call or cookie changed.
	'(auth)/signin/setup/+page.server.ts': 'f7ad341b190fae6b9e0ec5f6',
	// New (2026-12-07, ADR 0079, BFF_API_CHANGES 5m parts 2 and 3), read in full. Go calls: load, sign-in mode POST
	// /v1/auth/login/companies (goAuthFetch, the parked token in the body); load, switch mode GET capabilities
	// (loadCapabilities); action, sign-in mode POST /v1/auth/login/company (goAuthFetch, token + membership_id);
	// action, switch mode POST /v1/auth/company-switches (goFetch, session Bearer, scoped:false). Cookies: reads
	// lk_company_choice and the access cookie; writes the session only through establishSession (clears the operator
	// scope) on a 200 login answer, clearCompanyChoice after a choice and on 401, setSigninNotice
	// ('company_choice_expired') on 401 in sign-in mode, endSession('session_expired') on a switch 401 that survived
	// goFetch's one refresh. The token never reaches the page data or a URL (only {membership_id, company_name}).
	// Nothing logged. Hash computed from the file (sha256, CRLF normalised).
	// Company choice fix round (2026-12-07, review I-3/M-7/M-11): the explicit clearCompanyChoice after a 200 is gone
	// (establishSession now drops the parked choice itself; clearCompanyChoice stays for the 401 path); two comments
	// added: the load's no-JS double list call (M-11) and why switch mode has no page binding (M-7: Go refuses a
	// membership that is not the caller's, 422 not_yours). Go calls unchanged (the same four); cookies unchanged
	// otherwise; imports unchanged; nothing logged. Re-read in full after prettier; hash computed from the file
	// (sha256, CRLF normalised).
	// Known browser review (2026-12-18, gap audit F7, BFF_API_CHANGES 5ap), read in full. Go calls unchanged (the same
	// four). Sign-in mode's POST /v1/auth/login/company now carries X-Device-Token from deviceHeaders(cookies, choiceRef),
	// choiceRef = readChoiceRef(cookies) (the email hash parked with the choice token by the sign-in action, validated
	// as 16 hex): so another email's sign-in in another tab cannot swap the cookie. The switch (company-switches) sends
	// none and passes no hash to establishSession, so the session keeps its own lk_device_ref and the device cookie is
	// untouched. On a 200 in sign-in mode establishSession(..., choiceRef) overwrites that email's device cookie from
	// the answer's device_token. No new cookie name here beyond those two reads. Imports unchanged otherwise; nothing
	// logged. Re-read in full after prettier; hash computed with a scratch sha256 script, not from a failure.
	// F7 fix wave 1 review (2026-12-18, M-2/I-2), re-read in full: choiceRef is now readChoiceRef(cookies, token): the
	// parked hash is accepted only when its MAC covers THIS choice token (forged, planted or another choice's: ignored,
	// so no header, no device cookie, no ref). establishSession now also renews an existing lk_device_ref on a switch
	// (no new write here). Go calls, imports and callees unchanged; nothing logged. Hash by scratch script, not a failure.
	// F7 re-review nits (2026-12-18), re-read in full: the one changed expression passes `choiceRef ?? null` to
	// establishSession in sign-in mode, so a choice whose parked ref failed its MAC deletes a leftover lk_device_ref
	// instead of carrying it onto the new session (a switch still passes undefined and keeps its own). No new Go call,
	// cookie name or import. Hash by scratch sha256 script, not from a failure.
	'(auth)/choose-company/+page.server.ts': '29debf16807c4ec0c0cc1fe7',
	// Account recovery without email (ADR 0078, 2026-12-03): the three email-link files are REMOVED, their
	// pins with them. Each was read in full before it went: forgot-password made one Go call
	// (goAuthFetch POST /v1/auth/request-password-reset), reset-password one (goAuthFetch POST
	// /v1/auth/reset-password with the URL token), and the auth/confirm-email-change endpoint one
	// (goAuthFetch POST /v1/auth/confirm-email-change); none read or set a cookie, none logged a token.
	// Go removed all three routes, so no call, cookie or import of theirs remains.
	'(dev)/+layout.server.ts': '27bb3985dd4fd968ce81e3f9',
	// Impersonation fix round (2026-12-11, review I-3): before the revoke, endHeldImpersonation ends a held
	// impersonation session at Go (one best-effort DELETE /v1/platform/impersonation/sessions/{id} via goFetch with the
	// operator's access token, scoped:false, never throws) and deletes lk_imp, while the access cookie is still here:
	// Go's logout revokes the refresh family, not the session's token. CSRF still runs first (a refused sign-out ends
	// nothing, tested); the revoke, the cookie clearing and the answers are unchanged; no new local import; nothing
	// logged. Re-read in full after prettier; hash computed from the file (sha256, CRLF normalised).
	// Failed-revoke review (PBI-99): a non-OK answer from Go's logout is now logged with its status only; the cookies
	// are still cleared unconditionally; no new Go call or cookie. Re-read in full.
	'auth/logout/+server.ts': '3073573d7dfb318919a4d673',
	// Command-id comment review (2026-12-18, apply-credit web, ruling 5): the whole file re-read (every Go call, cookie and
	// import). The only change is the comment above forwardedCommandId, which said only bulk import routes forward
	// x-command-id; it now also names the four money writes the helper allows. No code, import, Go call, cookie or header
	// changed. Hash computed from the file with a scratch sha256 script (CRLF normalised), not from a failure.
	// Own-company review (2026-11-26, w5a): x-tenant-scope-reason is now set only when the verified
	// cookie carries one (null = the caller's own company, which Go asks no reason for); headers still
	// built from scratch, so a browser value never reaches Go. No new import, call or cookie. Re-read in full.
	// Bulk import review (2026-12-09, plan 2 Task 7): one new header source, forwardedCommandId (command-id.ts, pure):
	// x-command-id is set ONLY on a POST to a path ending /bulk and only when the browser's value is a UUID (Go
	// requires it on an import commit and scopes its replay to the verified caller); every other route still drops it.
	// The comment above setClientAddress no longer lists x-command-id among the headers never copied. No new Go call,
	// cookie or local import; the one new import is #lib/server/command-id.ts. Re-read in full; hash computed from the
	// file (sha256, CRLF normalised).
	// Impersonation token review (2026-12-11, owner-approved, ADR 0045, BFF_API_CHANGES 3 rows 35/58/66): the Bearer
	// is now chosen per route while a session is held (bearerFor: the held lk_imp token for the tenant plane and the
	// two open platform reads, the access cookie otherwise), and X-Tenant-Id / X-Tenant-Scope-Reason are never set
	// beside the scoped token. Cookies: reads lk_imp (readImpersonation, bound to the access cookie's person); writes
	// lk_imp only from a 2xx POST /v1/platform/impersonation/sessions answer (holdImpersonation: httpOnly,
	// SameSite=Strict, Path=/, Secure + __Host- in prod, maxAge = the session's expiry) and then deletes lk_op_tenant
	// (clearOperatorScope); deletes lk_imp on a 2xx DELETE of the held session and on a Go 401 + WWW-Authenticate to
	// the scoped token (never refreshed or replayed: 409 scope_changed). Answers: the create body is still scrubbed
	// (token_type now too) and carries scope_context; the held session's DELETE answers 200 {scope_context}; a create
	// answer that cannot be held is 502 upstream_invalid with a fixed log line (method and path only, no token). Go
	// call unchanged (the one fetch, one replay after the operator's own refresh); no new local import. Re-read in
	// full after prettier; hash computed from the file (sha256, CRLF normalised).
	// Impersonation fix round (2026-12-11, review I-1/I-3/M-2/M-5): bearerFor takes the path only (the marketplace and
	// lead-credits balance go out as the company for every method, so Go refuses the purchase to a session). Any 401
	// to the scoped token (a challenge or not) drops lk_imp and answers 409 scope_changed, before the refresh branch
	// (never refreshed or replayed). A create while a session is held is 409 impersonation_active before Go is called.
	// The session calls carry no X-Tenant-Id or reason (sendsOperatorScope). Two new best-effort Go calls, both with the
	// operator's access token through goFetch (scoped:false, asOperator, never throw): a create answer that cannot be
	// held ends the session it names (endImpersonationSession: one DELETE) before the same 502 and fixed log line; a
	// create whose fetch failed (timeout, connection lost) lists the operator's sessions and ends those this operator
	// opened on the request's target_tenant_id since the call went out (endSessionsJustOpened; the request body is
	// read from the buffered bytes, never logged). Cookies unchanged otherwise (goFetch may renew the operator's
	// session once on a challenged 401, as anywhere). New import: #lib/server/go-fetch.ts (pinned callees); no new local
	// import. Re-read in full after prettier; hash computed from the file (sha256, CRLF normalised).
	// Impersonation re-review (2026-12-12, N-2): a Go 401 to the scoped token WITHOUT the Bearer challenge (an audience
	// or actor mismatch; the session may still be live at Go) now also ends the held session: one best-effort DELETE
	// /v1/platform/impersonation/sessions/{id} via endImpersonationSession (goFetch, the operator's access token: the
	// session routes are bearerFor 'own', scoped:false, never throws), after lk_imp is deleted and before the same 409
	// scope_changed. stale_token (with the challenge) is unchanged: Go already ended that session, no call. The
	// helpers no longer pass asOperator (goFetch now refuses it on a write; the session routes need none). No new
	// import, cookie or answer; the header comment's item 9 says the same. Re-read in full after prettier; hash
	// computed from the file (sha256, CRLF normalised).
	// W2 marketplace (2026-12-17): the marketplace and the lead wallet left /platform (Go BFF_API_CHANGES 5au); bearerFor has no
	// platform case any more: every /v1/platform/* route goes out as the operator. The file is unchanged (no pin, no hash).
	// Correlation review (2026-12-17, production lane web Task 3, spec call 3, pre-flight F-B1): exactly two additions.
	// (1) upstreamHeaders gets x-correlation-id = event.locals.correlationId (the BFF's own id, set first in the handle
	// sequence from crypto.randomUUID() or the edge's UUID x-request-id behind ADDRESS_HEADER), beside the other headers
	// built from scratch: a browser x-correlation-id is still never copied (tested). (2) After the upstream answers, a
	// status >= 500 is one log('warn', 'upstream 5xx') line with correlation_id, route 'api/[...path]', method,
	// upstream_status and duration_ms: never the path (a record id), the query, a header or a body. One new import,
	// #lib/server/log.ts (pinned callee above; allow-listed keys only, writes to stdout). No new Go call, no cookie read
	// or written, no token or browser header newly forwarded; the replay after a refresh logs its own answer. Re-read in
	// full; hash computed from the file (sha256, CRLF normalised).
	// Body caps review (2026-12-17, program task X1): before the body is read, bodySizeRefusal checks Content-Length
	// against the path's cap from the one table (body-limits.ts): an upload path (POST v1/files, v1/files/employee-
	// documents, v1/imports/marg/convert) without a length is 411 and above its cap 413 file_too_large {max_bytes};
	// any other path's declared length above 1 MiB is 413 body_too_large. An upload's body (request.body) streams to
	// Go unbuffered (duplex 'half'), so it is never replayed: an expiry 401 still refreshes the session once (cookies as
	// before) and answers 503 upload_not_replayed instead of the replay. Every other body is read once through
	// readBodyCapped (1 MiB, a chunked body included; past it 413 body_too_large, Go never called) and replayed as
	// before. Header comment item 10. New import #lib/server/body-limits.ts (five pinned callees, pure but for reading
	// the request's own body). No new Go call, cookie, header or log line; nothing of the body is logged. Re-read in
	// full after prettier; hash computed from the file (sha256, CRLF normalised).
	// Upload transfer review (2026-12-17, production lane A fix wave: review prodweb-A-bff I1, M2, M3, M7). An upload
	// (uploadLimit: the one table, now with each path's time to first byte; MARG is POST v1/imports/marg-conversions)
	// goes to Go with its verified Content-Length (declaredLength, after bodySizeRefusal) and its body through
	// uploadTransfer (proxy.ts): counted, cut past the declared length or failed short of it (400
	// body_length_mismatch), no byte for 30 s while sending ends it (408 upload_stalled), and only once the last byte is
	// out does the path's time to first byte run (10 s; MARG 60 s); headersReceived stops it. No total budget while
	// sending. Non-upload calls keep upstreamTimeout unchanged. upload_not_replayed reads "Your session renewed. Upload
	// the file again." The two console.warn lines that wrote the path (a transport failure, an impersonation answer not
	// held) are now log('warn') lines with correlation_id, route 'api/[...path]', method and status (the transport one
	// adds duration_ms); never the path, query, a header or a body. New callees: body-limits#declaredLength,
	// #UPLOAD_IDLE_MS, #uploadLimit (replaces #uploadBodyLimit), proxy#uploadTransfer; no new import module, Go call,
	// cookie or forwarded browser header (content-length is the BFF's own verified number). Re-read in full after
	// prettier; hash computed from the file with a scratch sha256 script (CRLF normalised), not from a failure.
	// Response idle review (2026-12-17, production lane web, re-review prodweb-A Minor 2): the only change is the last
	// statement. Go's answer body, once its headers are in (the path that streams straight through), goes through
	// idleBoundedBody (proxy.ts, the clock the upload path uses): no byte from Go for 30 s (UPLOAD_IDLE_MS) cancels Go's
	// side and errors the stream the browser reads, and one log('warn', 'upstream response stalled') line is written with
	// correlation_id, route 'api/[...path]', method, status (Go's) and duration_ms; never the path, query, a header or a
	// body. A body that keeps sending is never cut (no total budget). Header comment item 10 says the same. New import
	// idleBoundedBody (pinned callee above; timers and the response's own stream, no I/O). No new Go call, cookie, header
	// or forwarded browser value; the redirect, 401, session and impersonation branches above are untouched. Re-read in
	// full after prettier; hash computed from the file with a scratch sha256 script (CRLF normalised), not from a failure.
	// Known browser review (2026-12-18, gap audit F7, BFF_API_CHANGES 5ap), read in full. New: for POST on exactly
	// v1/auth/step-up, v1/auth/me/mfa/enrolment, .../enrolment/confirmation and v1/auth/me/mfa/recovery-codes
	// (readsDeviceToken) the upstream headers gain x-device-token from the BFF's own cookie of the session's email
	// (readDeviceRef -> deviceHeaders), none when absent. The headers are still built from scratch, so a browser-sent
	// x-device-token is dropped on every route (pinned by device-token.test.ts and the known-browser e2e). No new Go
	// call, no cookie written, no forwarded browser value; impersonation, scope, redirect, 401 and streaming branches
	// untouched. Re-read in full after prettier; hash computed with a scratch sha256 script, not from a failure.
	// F7 fix wave 1 review (2026-12-18, M-6), re-read in full: the device-header block now also requires !asCompany, so
	// no X-Device-Token goes out on a call made as an impersonated person (Bearer is the scoped token). Nothing else
	// changed here: the three login-MFA paths are refused by isTokenEndpoint (proxy.ts, M-1), and deviceHeaders sends a
	// value only in Go's token spelling (M-3). No new Go call, cookie write or forwarded browser value. Hash by scratch
	// script, not from a failure.
	// Merge of feat/apply-credit-4-web with web main (2026-12-18), re-read in full: the F7 device-header block (above) and
	// apply credit 4's command-id comment now live in the one file; its comment names the leads' bulk changes besides the
	// money writes (forwardedCommandId, pinned callee above, widened by the leads bulk changes). Nothing else changed: no new
	// Go call, cookie or forwarded browser value. Hash by scratch sha256 script (CRLF normalised), not from a failure.
	// Command id on every write (2026-12-26, PBI-88), re-read in full: forwardedCommandId no longer takes the path, so
	// x-command-id goes to Go on any write when it is a UUID. Checked in Go: no stored replay holds a secret (auth routes
	// are never stored; impersonation and share links keep only an id). No new header, Go call, cookie or import.
	'api/[...path]/+server.ts': '57caaab025a89998fd6e5f41',
	// Own-company review (2026-11-26, w5a): POST decides "own" from capabilities.tenant_id (Go's answer
	// about the verified caller) against the resolved tenant id (sameTenant, pure, new pinned callee);
	// another company still needs the reason (before the lookup when the slug is not the caller's own,
	// else right after it); own signs reason null into the same lk_op_tenant cookie (flags unchanged).
	// Go calls unchanged (capabilities + the one unscoped slug lookup); DELETE unchanged; nothing logs
	// the reason; nothing in the body or headers decides "own". Re-read in full.
	// Log review (2026-11-26, pinned batch, g4 Minor 14): when setOperatorScope refuses, a ZodError
	// still logs "tenant lookup shape mismatch" with the paths; any other refusal (the token and the
	// context disagree) logs its own fixed line with no fields and no error message. Same 502, nothing
	// signed; no new import, call or cookie; the reason is still never logged. Re-read in full.
	// Impersonation token review (2026-12-11, owner-approved): POST now deletes lk_imp (clearImpersonation) after the
	// session and CSRF checks and before the capabilities read, so the permission check reads the operator and the
	// two contexts stay exclusive. Go calls unchanged (capabilities + the one unscoped slug lookup); DELETE unchanged;
	// no new local import; nothing logged. Re-read in full; hash computed from the file (sha256, CRLF normalised).
	// Impersonation fix round (2026-12-11, review I-3/M-8): POST no longer drops lk_imp before its checks. The
	// capabilities read and the slug lookup go out with the operator's token even while a session is held
	// (loadCapabilities(cookies, { asOperator: true }), goFetch asOperator; commented: without it the lookup, a tenant-
	// plane route, would go out as the company), and only once the scope cookie is set does endHeldImpersonation end the
	// held session at Go (one best-effort DELETE with the operator's token, scoped:false, never throws) and delete
	// lk_imp: a refused entry (403, 400 reason, 404, 502) keeps the session (tested). Go calls: capabilities, the
	// lookup, and that DELETE; DELETE handler unchanged; no new local import; nothing logged. Re-read in full after
	// prettier; hash computed from the file (sha256, CRLF normalised).
	// Log review (2026-12-17, production lane A fix wave, review prodweb-A-bff M7): the three console.error lines of a
	// scope not signed (Go's lookup answer or the signed tenant fails its schema; the cookie code refuses the caller)
	// are one log('error') line each through logUnsigned: correlation_id, route 'api/operator/scope', status 502, and
	// for a schema failure error_message "fields: <paths>" (field paths only, as before; never a value, the slug or the
	// reason). Same 502 answers; no new Go call, cookie or local import; new callee #lib/server/log.ts#log (pinned).
	// Re-read in full after prettier; hash computed from the file with a scratch sha256 script (CRLF normalised).
	// Step-up review (2026-12-19, production lane web Task 6), read in full. New: POST reads an optional body.code. Only
	// for another company, after the reason check: when two-step sign-in is required or enrolled and capabilities'
	// step_up_at is not within 5 minutes, no code is 403 step_up_required and a code goes to stepUp (new pinned callee:
	// POST /v1/auth/step-up, the access cookie replaced); a refusal is answered as Go gave it and no scope cookie is
	// signed. The code is never logged. Own company, DELETE and the other Go calls unchanged; no new local import. Hash
	// computed from the file with a scratch sha256 script (CRLF normalised).
	// Review (2026-12-19, PL-WebB review M6), re-read in full: STEP_UP_FRESH_MS is 4.5 minutes (a margin under Go 5 for
	// the two clocks) and its comments say so. No call, cookie, import or callee changed.
	// Review (2027-01-01, lint tool swap to oxlint), re-read in full: one lint directive comment on DELETE renamed. No call,
	// cookie, import or callee changed. Hash computed from the file with a scratch sha256 command (CRLF normalised).
	'api/operator/scope/+server.ts': 'e73c208800481187d5196c48',
	// New (2026-12-19, production lane web Task 6): POST only. In order: sessionEnded (401), assertCsrf (403), the access
	// cookie (503 while a renewal is pending, else 401), body.code a non-empty string (400), then stepUp: 204 with the new
	// access cookie, or Go's refusal as JSON (an outage through upstreamJsonError). The code is never logged and never in
	// a URL; no other cookie written, no forwarded browser header. Read in full; hash computed with the same script.
	'api/auth/step-up/+server.ts': 'daa9afe90d061b8c4994e8c2',
	// New (2026-12-17, production lane Task 4): POST only. In order: assertCsrf (403), clientReportWait (429 with
	// Retry-After; an in-memory bucket per client address), readClientErrorReport (the body read once, capped at 16 KiB,
	// zod-strict: 400), logClientError (one error line, kind client), 204 no-store. No Go call, no fetch, no cookie read
	// but lk_csrf (assertCsrf), none written; no local import. Read in full after prettier; hash computed from the file
	// (sha256, CRLF normalised).
	// Same-origin review (2026-12-17, production lane A fix wave, review prodweb-A-bff I4 and M1): the double-submit
	// check (assertCsrf) is gone, because lk_csrf exists only after sign-in, so a signed-out page could never report.
	// It is replaced by sameOriginReport, run first: 403 cross_origin unless Sec-Fetch-Site is same-origin (else, from a
	// browser without it, an Origin equal to event.url.origin), 415 unless the content type is application/json, which
	// a cross-site page cannot send without a CORS preflight this app never answers. Then clientReportWait (now 30 a
	// minute per client, an IPv6 client by its /64, and 300 in all, with one warn line for what the ceiling refused),
	// the capped body and the one log line, as before. No cookie read or written any more, no Go call, no local import.
	// Read in full after prettier; hash computed from the file with a scratch sha256 script (CRLF normalised).
	'api/client-errors/+server.ts': '2a136940ecba1e1aa7db231f',
	// New (W1 documents): GET only; two path shapes, else 404 without a call; session, Sec-Fetch-Site and the ctx
	// fingerprint checked before the one goFetch; no cookie written; no-store. Read in full after prettier.
	// Documents review fixes (2026-12-20), read in full: the answer goes out through streamFile (pinned type, else 502,
	// default-src none CSP, sandboxed for images); a Go 403 and a closed tab have their own answers. Same single GET, no cookie written, no new header
	// forwarded. Hash by scratch sha256 script (CRLF normalised), not from a failure.
	// Captcha review F1 (2026-12-20): the Sec-Fetch-Site test moved to same-origin.ts sameOriginSite, same rule
	// (absent passes; same-origin or none pass). Same single GET, no cookie change. Read in full; scratch sha256.
	// Customer statement (PBI-15, 2026-12-24), read in full: a document address may also carry `from` and `to`,
	// forwarded to the same single GET only when isDateOnly (else 404 without a call). No cookie read or written
	// anew, no new header. Hash by scratch sha256 script (CRLF normalised).
	// PBI-86 (2026-12-30), read in full: documents are no longer streamed here; only files/{id}/content, same checks
	// in the same order, the same single GET, no cookie written. PDF types gone from streamFile.
	'open/[...path]/+server.ts': '0d181af66dbb9475a5347328',
	// PBI-86 (2026-12-30), read in full: the file is now a page load. Token shape checked before any call; the one
	// call is go-fetch.ts fetchSharedDocument (x-forwarded-for only); no cookie read or written; noindex, no-referrer,
	// no-store set before the checks; the body is parsed against PrintDocument before it reaches the page.
	'd/[token]/+page.server.ts': 'b033eeb7d215db286b1d0f9f',
	// New (PBI-86, 2026-12-30), read in full: no session is a 303 to sign-in (503 when Go could not refresh), a forced
	// change 303s, kind/id/ctx/from/to are checked before the one goFetch; no cookie written; no-store.
	'print/[kind]/[id]/+page.server.ts': '8d243891ca039a778d17fc4a'
};

/**
 * Held files that are under (app) but NOT under a guardAppRoute layout, EXACTLY, with the reason. The
 * location rule (under src/routes/(app)/) has no exception.
 */
const OUTSIDE_GUARD_CHAIN: Record<string, string> = {
	'(app)/must-change-password/+page.server.ts':
		'The forced-change page has no permission and no nav entry (the (app) layout sends the user here); its one action holds authoriseSelfService (session, then the person-bound context fingerprint).'
};

/**
 * Actions exempt from the PERMISSION part of `authoriseAction`, EXACTLY, keyed `<file>#<action>`. Each
 * acts on the caller's own account (the calls pass scoped:false, so a tenant context never changes
 * their target) and needs no permission beyond being signed in; Go enforces the rest. They are NOT
 * exempt from the page binding: each holds the same positional pair with `authoriseSelfService`
 * (session, then the context fingerprint, which is bound to the person).
 */
const SELF_SERVICE_ACTIONS: Record<string, string> = {
	'(app)/must-change-password/+page.server.ts#default':
		"Sets the caller's own password during the forced change.",
	'(app)/settings/account/profile/+page.server.ts#default':
		"Edits the caller's own profile (their membership, scoped:false).",
	'(app)/settings/account/security/+page.server.ts#changePassword':
		"Changes the caller's own password (scoped:false)."
};

const SERVER_FILE = /(\+(page|layout)\.server\.ts|\+server\.ts)$/;
const relRoute = (file: string) => relative(ROUTES_DIR, file).split(sep).join('/');
const ALL = sourceFiles(ROUTES_DIR).filter((f) => SERVER_FILE.test(f.split(sep).join('/')));
const HELD = ALL.filter((f) => !(relRoute(f) in UNGUARDED));

/* -------------------------------------------------------------------------------------------- */
/* The synthetic offenders: in-memory files inside the app tree, ONE program with the repository. */
/* -------------------------------------------------------------------------------------------- */

const entries = (list: Offender[], prefix: string) =>
	list.map((o, i) => ({ ...o, file: join(SYNTH_DIR, `${prefix}-${i}.server.ts`) }));
const loadOk = entries(LOAD_OK, 'load-ok');
const loadRefused = entries(LOAD_REFUSED, 'load-refused');
const moduleOk = entries(MODULE_OK, 'module-ok');
const moduleRefused = [
	...entries(MODULE_REFUSED, 'module-refused'),
	...entries(MODULE_REFUSED_MORE, 'module-refused-more')
];
const moduleOkMore = entries(MODULE_OK_MORE, 'module-ok-more');
const selfRefused = entries(SELF_REFUSED, 'self-refused');
const actionOk = entries(ACTION_OK, 'action-ok');
const selfOk = entries(SELF_OK, 'self-ok');
const actionRefused = entries(ACTION_REFUSED, 'action-refused');
const placementFiles = Object.assign(
	{},
	...[...PLACEMENT_REFUSED, ...PLACEMENT_OK].map((c) => c.files)
) as Record<string, string>;
const calleeFiles = CALLEE_CASES.map((c, i) => ({
	...c,
	file: join(SYNTH_DIR, `callee-${i}.server.ts`)
}));
const pinnedCases = [...PINNED_OK, ...PINNED_REFUSED].map((c, i) => ({
	...c,
	file: join(SYNTH_DIR, `pinned-${i}.server.ts`)
}));
const OVERLAY: Record<string, string> = {
	...SUPPORT_MODULES,
	...Object.fromEntries(pinnedCases.map((c) => [c.file, c.src])),
	...placementFiles,
	...Object.fromEntries(calleeFiles.map((c) => [c.file, c.src])),
	...Object.fromEntries(
		[
			...loadOk,
			...loadRefused,
			...moduleOk,
			...moduleOkMore,
			...moduleRefused,
			...selfRefused,
			...actionOk,
			...selfOk,
			...actionRefused
		].map((c) => [c.file, c.src])
	)
};

let an: Analysis;
let buildMs = 0;
beforeAll(() => {
	const start = performance.now();
	// ALL (not only HELD): the pinned files are read for their callees and the layouts for the guard chain.
	an = createAnalysis(ALL, OVERLAY);
	for (const f of HELD) an.loadProblems(f);
	buildMs = performance.now() - start;
}, 120_000);

const actionProblemsOf = (file: string, selfService = false): string[] => {
	const r = an.actionReports(file, () => selfService);
	if (!r) return ['no actions export'];
	return [...r.errors, ...r.reports.flatMap((x) => x.problems.map((p) => `${x.name}: ${p}`))];
};

describe('every server route file is held to the contract or pinned as unguarded', () => {
	it('finds the route files', () => {
		expect(ALL.length).toBeGreaterThan(20);
	});

	it('a file nobody listed is HELD to the contract (the default): it cannot be added unguarded', () => {
		const held = ALL.filter((f) => !(relRoute(f) in UNGUARDED));
		expect(held.length + Object.keys(UNGUARDED).length).toBe(ALL.length);
	});

	it('the unguarded list is exact: real files, each with a reason, none under (app) but its root layout', () => {
		for (const [file, reason] of Object.entries(UNGUARDED)) {
			expect(existsSync(join(ROUTES_DIR, file)), `${file} exists`).toBe(true);
			expect(reason.length, `${file} has a reason`).toBeGreaterThan(20);
			if (file.startsWith('(app)/')) expect(file).toBe('(app)/+layout.server.ts');
		}
	});

	it('analyses the whole repository set in one program, quickly', () => {
		console.info(
			`[server-file walker] one program, ${HELD.length} files: ${Math.round(buildMs)} ms`
		);
		expect(buildMs).toBeLessThan(60_000);
	});
});

describe('unguarded files: the server functions each may reference are pinned', () => {
	it.each(Object.keys(UNGUARDED))('%s', (name) => {
		const pinned = Object.keys(UNGUARDED_CALLEES[name] ?? {}).sort();
		expect(an.serverCallees(join(ROUTES_DIR, name)), name).toEqual(pinned);
	});

	it('every unguarded file has a pin, and every pin has a reason', () => {
		expect(Object.keys(UNGUARDED_CALLEES).sort()).toEqual(Object.keys(UNGUARDED).sort());
		for (const [name, callees] of Object.entries(UNGUARDED_CALLEES)) {
			for (const [callee, reason] of Object.entries(callees)) {
				expect(reason.length, `${name} ${callee}`).toBeGreaterThan(10);
			}
		}
	});
});

/**
 * Server modules that hold session and cookie writes moved OUT of the unguarded routes: the routes' pins no longer
 * see those calls, so the module carries its own reviewed hash, under the same rule as the files above.
 */
const SHARED_REVIEWED: Record<string, string> = {
	// New row (2026-12-19, PL-WebB review M11), read in full. No Go call of its own. Writes: clearAuthCookies then
	// setCompanyChoice/setChoiceRef (company choice) or setMfaChallenge/setMfaRef (second factor), each then a 303 to
	// a fixed path with the checked `next`; establishSession + clearMfaChallenge on 200; clearMfaChallenge +
	// setSigninNotice on an expired challenge. No token in any returned value; nothing logged.
	// Sign-in captcha (2026-12-20, Go ADR 0093): 422 captcha_required / captcha_invalid become the form's own line.
	// No cookie, redirect, call or import changed. Re-read in full.
	'src/lib/server/signin-continuation.ts': '60c11ab9bff87cd7be8ee36b'
};

describe('server modules behind unguarded files: the reviewed hash', () => {
	it.each(Object.entries(SHARED_REVIEWED))(
		'%s: any edit is acknowledged on purpose',
		(path, reviewed) => {
			const now = contentHash(readFileSync(join(process.cwd(), path), 'utf8'));
			expect(
				now,
				`${path} changed since it was reviewed. Read it (every cookie, every redirect), then set its hash in SHARED_REVIEWED to ${now}`
			).toBe(reviewed);
		}
	);
});

describe('unguarded files: what they may import, and the reviewed hash', () => {
	it.each(Object.keys(UNGUARDED))(
		'%s: no namespace / dynamic server import, local imports pinned',
		(name) => {
			const pinned = Object.keys(UNGUARDED_LOCAL_IMPORTS[name] ?? {}).sort();
			expect(an.pinnedFileProblems(join(ROUTES_DIR, name), pinned), name).toEqual([]);
		}
	);

	it('every local import pin has a reason', () => {
		for (const [name, imports] of Object.entries(UNGUARDED_LOCAL_IMPORTS)) {
			expect(Object.keys(UNGUARDED), name).toContain(name);
			for (const [path, reason] of Object.entries(imports)) {
				expect(existsSync(join(process.cwd(), path)), `${name} ${path} exists`).toBe(true);
				expect(reason.length, `${name} ${path}`).toBeGreaterThan(10);
			}
		}
	});

	it('the reviewed hash: any edit to an unguarded file is acknowledged on purpose', () => {
		expect(Object.keys(UNGUARDED_REVIEWED).sort()).toEqual(Object.keys(UNGUARDED).sort());
		for (const [name, reviewed] of Object.entries(UNGUARDED_REVIEWED)) {
			const now = contentHash(readFileSync(join(ROUTES_DIR, name), 'utf8'));
			expect(
				now,
				`${name} changed since it was reviewed. Read it (every Go call, every cookie, every import), then set its hash in UNGUARDED_REVIEWED to ${now}`
			).toBe(reviewed);
		}
	});
});

describe('files Kit routes: .js modules and layout resets cannot hide a server file', () => {
	it('no .js route module or hooks file under src (Kit routes .js too; the walkers read .ts)', () => {
		const files = listFiles(join(process.cwd(), 'src')).map((f) =>
			relative(process.cwd(), f).split(sep).join('/')
		);
		expect(files.length).toBeGreaterThan(100);
		expect(kitModuleFileProblems(files)).toEqual([]);
	});

	it('no Kit layout reset (+page@*.svelte, +layout@*.svelte) under src/routes unless pinned with a reason', () => {
		expect(layoutResetProblems(listFiles(ROUTES_DIR))).toEqual([]);
		for (const [file, reason] of Object.entries(PINNED_LAYOUT_RESETS)) {
			expect(existsSync(join(process.cwd(), file)), file).toBe(true);
			expect(reason.length, file).toBeGreaterThan(20);
		}
	});
});

describe('held files: the guard is the first thing a load or an action does', () => {
	it.each(HELD.map(relRoute))('%s', (name) => {
		const file = join(ROUTES_DIR, name);
		expect(an.loadProblems(file) ?? [], `${name}: load`).toEqual([]);
		const actions = an.actionReports(file, (action) => `${name}#${action}` in SELF_SERVICE_ACTIONS);
		if (actions) {
			expect(actions.errors, `${name}: actions`).toEqual([]);
			expect(actions.reports.length, `${name} has actions`).toBeGreaterThan(0);
			for (const r of actions.reports) expect(r.problems, `${name}#${r.name}`).toEqual([]);
		}
		expect(an.moduleProblems(file), `${name}: module level`).toEqual([]);
		expect(
			an.placementProblems(file, { guardChain: !(name in OUTSIDE_GUARD_CHAIN) }),
			`${name}: placement`
		).toEqual([]);
	});

	it('the guard-chain exceptions are exact: real held files, each with a reason', () => {
		for (const [file, reason] of Object.entries(OUTSIDE_GUARD_CHAIN)) {
			expect(HELD.map(relRoute), file).toContain(file);
			expect(reason.length, file).toBeGreaterThan(20);
			// ... and the file really is outside the chain (a stale exception is a hidden hole)
			expect(an.placementProblems(join(ROUTES_DIR, file)), file).not.toEqual([]);
		}
	});

	it('every held file has a load or actions (a file with neither is dead weight or hides one)', () => {
		for (const f of HELD) {
			expect(an.loadProblems(f) !== null || an.actionReports(f) !== null, relRoute(f)).toBe(true);
		}
	});

	it('the self-service list is exact: real actions, each on authoriseSelfService, none on a permission', () => {
		for (const [key, reason] of Object.entries(SELF_SERVICE_ACTIONS)) {
			const [file, action] = key.split('#') as [string, string];
			expect(reason.length, key).toBeGreaterThan(10);
			const held = an.actionReports(join(ROUTES_DIR, file), (a) => a === action);
			const found = held?.reports.find((x) => x.name === action);
			expect(found, key).toBeDefined();
			expect(found!.problems, key).toEqual([]);
			expect(found!.guard, key).toBe('authoriseSelfService');
		}
		// No other action uses authoriseSelfService.
		for (const f of HELD) {
			const r = an.actionReports(join(f), (a) => `${relRoute(f)}#${a}` in SELF_SERVICE_ACTIONS);
			for (const x of r?.reports ?? []) {
				if (x.guard === 'authoriseSelfService') {
					expect(
						`${relRoute(f)}#${x.name}` in SELF_SERVICE_ACTIONS,
						`${relRoute(f)}#${x.name}`
					).toBe(true);
				}
			}
		}
	});

	it('the pinned action helper is itself held to the action contract', () => {
		expect(an.pinnedHelperProblems()).toEqual([]);
	});
});

/* -------------------------------------------------------------------------------------------- */
/* Self-test: the walker against synthetic offenders, one per bypass. Not the repository.        */
/* -------------------------------------------------------------------------------------------- */

describe('walker self-test: loads', () => {
	it.each(loadOk.map((c) => [c.name, c.file] as const))('accepts %s', (_n, file) => {
		expect(an.loadProblems(file)).toEqual([]);
	});

	it.each(loadRefused.map((c) => [c.name, c.file, c.reason] as const))(
		'refuses %s',
		(_n, file, reason) => {
			const problems = an.loadProblems(file) ?? ['no load export'];
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain(reason);
		}
	);
});

describe('walker self-test: module level', () => {
	it.each([...moduleOk, ...moduleOkMore].map((c) => [c.name, c.file] as const))(
		'accepts %s',
		(_n, file) => {
			expect(an.moduleProblems(file)).toEqual([]);
		}
	);

	it.each(moduleRefused.map((c) => [c.name, c.file, c.reason] as const))(
		'refuses %s',
		(_n, file, reason) => {
			const problems = an.moduleProblems(file);
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain(reason);
		}
	);

	it('the pinned helper call is the one call allowed at module level', () => {
		const pinned = actionOk.find((c) => c.name.includes('pinned saveTenantSection'))!;
		expect(an.moduleProblems(pinned.file)).toEqual([]);
	});
});

describe('walker self-test: placement', () => {
	it.each(PLACEMENT_OK.map((c) => [c.name, Object.keys(c.files)[0]!] as const))(
		'accepts %s',
		(_n, file) => {
			expect(an.placementProblems(file)).toEqual([]);
		}
	);

	it.each(PLACEMENT_REFUSED.map((c) => [c.name, Object.keys(c.files)[0]!, c.reason] as const))(
		'refuses %s',
		(_n, file, reason) => {
			const problems = an.placementProblems(file);
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain(reason);
		}
	);

	it('a guard chain can be waived by a pinned exception, the location never', () => {
		const misplaced = Object.keys(PLACEMENT_REFUSED[0]!.files)[0]!;
		expect(an.placementProblems(misplaced, { guardChain: false })).not.toEqual([]);
		const unguarded = Object.keys(PLACEMENT_REFUSED[3]!.files)[0]!;
		expect(an.placementProblems(unguarded, { guardChain: false })).toEqual([]);
	});
});

describe('walker self-test: the server functions a file references', () => {
	it.each(calleeFiles.map((c) => [c.name, c.file, c.callees] as const))(
		'%s',
		(_n, file, callees) => {
			expect(an.serverCallees(file)).toEqual(callees);
		}
	);
});

describe('walker self-test: pinned files', () => {
	it.each(pinnedCases.filter((c) => !c.reason).map((c) => [c.name, c.file, c.allowed] as const))(
		'accepts %s',
		(_n, file, allowed) => {
			expect(an.pinnedFileProblems(file, allowed)).toEqual([]);
		}
	);

	it.each(
		pinnedCases.filter((c) => c.reason).map((c) => [c.name, c.file, c.allowed, c.reason] as const)
	)('refuses %s', (_n, file, allowed, reason) => {
		const problems = an.pinnedFileProblems(file, allowed);
		expect(problems).not.toEqual([]);
		expect(problems.join(' | ')).toContain(reason);
	});

	it('the content hash ignores line endings and changes with any edit', () => {
		expect(contentHash('a\r\nb\r\n')).toBe(contentHash('a\nb\n'));
		expect(contentHash('a\nb\n')).not.toBe(contentHash('a\nb \n'));
		expect(contentHash('a\nb\n')).toMatch(/^[0-9a-f]{24}$/);
	});
});

describe('walker self-test: Kit files', () => {
	it.each(KIT_FILES_OK)('accepts %s', (path) => {
		expect(kitModuleFileProblems([path])).toEqual([]);
	});

	it.each(KIT_FILES_REFUSED)('refuses %s', (path) => {
		const problems = kitModuleFileProblems([path]);
		expect(problems).not.toEqual([]);
		expect(problems.join(' | ')).toContain('.js');
	});
});

describe('walker self-test: layout resets', () => {
	const local = (files: Record<string, string>) =>
		createAnalysis([], { ...SUPPORT_MODULES, ...files });

	it.each(RESET_REFUSED.map((c) => [c.name, c.files] as const))(
		'refuses %s (the placement check sees it)',
		(_n, files) => {
			const first = Object.keys(files).find((f) => f.endsWith('+page.server.ts'))!;
			const problems = local(files).placementProblems(first);
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain('layout reset');
		}
	);

	it.each(RESET_OK.map((c) => [c.name, c.files] as const))('accepts %s', (_n, files) => {
		const first = Object.keys(files).find((f) => f.endsWith('+page.server.ts'))!;
		expect(local(files).placementProblems(first)).toEqual([]);
	});

	it('a pinned reset (with a reason) is allowed, one without a reason is not', () => {
		const path = join(ROUTES_DIR, '(app)/x/+page@(app).svelte');
		expect(layoutResetProblems([path])).not.toEqual([]);
		expect(layoutResetProblems([path], { '(app)': 'x' })).not.toEqual([]);
		expect(
			layoutResetProblems([path], {
				'src/routes/(app)/x/+page@(app).svelte': 'A print page that needs no shell: reviewed.'
			})
		).toEqual([]);
	});

	it('an ordinary page and layout are not resets', () => {
		expect(
			layoutResetProblems([
				join(ROUTES_DIR, '(app)/+page.svelte'),
				join(ROUTES_DIR, '(app)/+layout.svelte'),
				join(ROUTES_DIR, '(app)/a@b/+page.svelte')
			])
		).toEqual([]);
	});
});

describe('walker self-test: actions', () => {
	it.each(actionOk.map((c) => [c.name, c.file] as const))('accepts %s', (_n, file) => {
		expect(actionProblemsOf(file)).toEqual([]);
	});

	it.each(actionRefused.map((c) => [c.name, c.file, c.reason] as const))(
		'refuses %s',
		(_n, file, reason) => {
			const problems = actionProblemsOf(file);
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain(reason);
		}
	);

	it.each(selfRefused.map((c) => [c.name, c.file, c.reason] as const))(
		'refuses %s (a pinned self-service action)',
		(_n, file, reason) => {
			const problems = actionProblemsOf(file, true);
			expect(problems).not.toEqual([]);
			expect(problems.join(' | ')).toContain(reason);
		}
	);

	it('checks EACH action: one authorised action does not cover its sibling', () => {
		const src = actionOk[0]!.src.replace(
			'export const actions = { a:',
			'export const actions = { b: async (event) => { await goFetch(event.cookies, "/v1/x"); }, a:'
		);
		const file = join(SYNTH_DIR, 'siblings.server.ts');
		const local = createAnalysis([], { ...OVERLAY, [file]: src });
		const r = local.actionReports(file)!;
		expect(r.reports.find((x) => x.name === 'a')!.problems).toEqual([]);
		expect(r.reports.find((x) => x.name === 'b')!.problems).not.toEqual([]);
	});

	it('a self-service exemption drops the permission, never the page binding', () => {
		for (const c of selfOk) {
			expect(actionProblemsOf(c.file, true)).toEqual([]);
			// the same file is refused when its action is not pinned as self-service
			expect(actionProblemsOf(c.file, false).join(' | ')).toContain('self-service');
		}
		// a pinned self-service action that uses a permission guard is refused too
		expect(actionProblemsOf(actionOk[0]!.file, true).join(' | ')).toContain('self-service');
	});
});
