/**
 * Whether to offer an action: while an operator impersonates a company, Go refuses the operations its spec marks
 * `x-impersonation-refused` (generated), when the call goes out with the session's token. Every such action asks
 * `offers(caps, op)`; `tests/unit/contract/impersonation-offers.test.ts` fails when one is called and never asked.
 * The BFF picks the token with the same `bearerFor` (lib/server/impersonation.ts).
 */
import { IMPERSONATION_REFUSED, type Operation } from './generated/impersonation-refused.ts';

export type { Operation };

/** Which token a call carries while a session is held. */
export type Bearer = 'impersonation' | 'own';

/**
 * The operator's own account, which Go refuses a session (change password, step-up, the sessions list and sign-out
 * of devices, own activity): tenant-independent and about the person, so they go out as the operator.
 */
const OWN_ACCOUNT = /^v1\/auth\/(?:change-password|step-up|me\/activity|sessions(?:\/[^/]+)?)$/;

/**
 * THE route decision while a session is held, the same for every method: the scoped token for the tenant plane
 * (the marketplace and the lead wallet included: they left `/platform`, Go refuses the purchase to a session), the
 * operator's own for every `/v1/platform/*` route (listing, opening and ending sessions included) and for the
 * operator's own account. Everything else is the tenant plane: the routes Go refuses a session there
 * (permission and email-change decisions, search, tenant registration and lifecycle, preferences) go out as the
 * company and Go answers 403 `impersonation_not_allowed`, because the operator's token would act in the operator's
 * home company on ids read from the impersonated company's pages. `path` is `v1/...` (the proxy) or `/v1/...` with a
 * query (`goFetch`).
 */
export function bearerFor(path: string): Bearer {
	const [route = ''] = path.replace(/^\//, '').split('?');
	if (route === 'v1/platform' || route.startsWith('v1/platform/')) return 'own';
	return OWN_ACCOUNT.test(route) ? 'own' : 'impersonation';
}

export function offers(
	caps: { impersonation?: unknown } | null | undefined,
	op: Operation
): boolean {
	if (!caps?.impersonation || !IMPERSONATION_REFUSED.has(op)) return true;
	return bearerFor(op.slice(op.indexOf(' ') + 1)) === 'own';
}
