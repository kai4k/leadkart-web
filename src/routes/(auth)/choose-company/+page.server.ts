/**
 * The company picker (ADR 0079; leadkart-go docs/BFF_API_CHANGES.md 5m parts 2 and 3). One page, two modes:
 *
 *   sign-in  the login answered 403 company_choice_required and the sign-in action parked Go's opaque, single-use
 *            choice token in the httpOnly `lk_company_choice` cookie (Path=/choose-company). The load lists the
 *            companies Go still offers for it (POST /v1/auth/login/companies); the action opens the session in the
 *            chosen one (POST /v1/auth/login/company) and forgets the token. 401 company_choice_expired (expired,
 *            already used, or another session opened since) goes back to sign-in with its notice.
 *   switch   no choice parked: a signed-in person with more than one company (capabilities `companies`) opens
 *            another. POST /v1/auth/company-switches with the session's Bearer (goFetch, never scoped: the switch is
 *            about the caller, never the company an operator is looking at). Go ends every other session.
 *
 * Either way Go's answer is a login answer: `establishSession` writes the session cookies (and ends any operator
 * scope), then the person lands as after a sign-in (`landingAfterSignIn`). In sign-in mode no session exists yet, so
 * this file is pinned unguarded (tests/unit/server/app-server-files.test.ts): Go checks the token and the membership.
 * Works without JavaScript: each company is a submit button of the one form, posting `membership_id`.
 */
import { error, redirect, type Cookies } from '@sveltejs/kit';
import { parseRetryAfter } from '#lib/api/api-errors.ts';
import { signInRefusalKey } from '#lib/server/auth-errors.ts';
import {
	assertRefreshReachable,
	endSession,
	establishSession,
	tokenPairSchema
} from '#lib/server/auth-refresh.ts';
import { loadCapabilities } from '#lib/server/capabilities.ts';
import {
	ACCESS_COOKIE,
	clearCompanyChoice,
	readCompanyChoice,
	setSigninNotice
} from '#lib/server/cookies.ts';
import {
	callGoForAction,
	failForm,
	failFromStatus,
	failOutage,
	goFailureKey
} from '#lib/server/form-action.ts';
import { throwGoRateLimited } from '#lib/server/go-rate-limit.ts';
import { deviceHeaders, readChoiceRef } from '#lib/server/device.ts';
import { goAuthFetch, goFetch, readGoError } from '#lib/server/go-fetch.ts';
import { landingAfterSignIn, safeRedirectPath, withNext } from '#lib/server/redirect.ts';
import {
	companyChoiceFormSchema,
	companyChoiceListSchema,
	type CompanyOption
} from '#lib/features/auth/schemas.ts';
import type { Actions, PageServerLoad } from './$types';

type Picker = {
	mode: 'signin' | 'switch';
	companies: CompanyOption[];
	/** The membership the session is in (switch mode): its button is off. */
	current: string | null;
};

const UNREADABLE = 'The service answered in a way this app cannot read. Please try again later.';
const NOT_AVAILABLE = 'auth.errors.companyNotAvailable';

/** What the page shows and posts of a company: nothing else of Go's answer reaches the browser. */
const optionOf = ({ membership_id, company_name }: CompanyOption): CompanyOption => ({
	membership_id,
	company_name
});

/** Where they were going, checked (never a raw `?next=`). */
const nextOf = (url: URL): string => safeRedirectPath(url.searchParams.get('next'), url.origin);

/** The choice is spent or too old: forget it and say so on sign-in, where they start again. */
function choiceExpired(cookies: Cookies, url: URL): never {
	clearCompanyChoice(cookies);
	setSigninNotice(cookies, 'company_choice_expired');
	redirect(303, withNext('/signin', nextOf(url)));
}

/**
 * Sign-in mode asks Go for the list on every load. Without JavaScript a refused choice re-runs this load after the
 * action, so it spends two of the person's 10-a-minute choice attempts instead of one (review M-11): accepted, the
 * picker still shows the refusal, and a person retrying that fast meets Go's countdown either way.
 */
export const load: PageServerLoad = async ({ cookies, url, locals }): Promise<Picker> => {
	const token = readCompanyChoice(cookies);
	if (token !== null) {
		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/login/companies', { body: { company_choice_token: token } })
		);
		if (!call.ok) error(call.status, 'Service temporarily unavailable');
		const resp = call.resp;
		if (resp.status === 401) choiceExpired(cookies, url);
		// the person's choice budget (10 a minute): the error page says how long to wait
		if (resp.status === 429) throwGoRateLimited(resp);
		if (!resp.ok) error(resp.status >= 500 ? 503 : 502, UNREADABLE);
		const parsed = companyChoiceListSchema.safeParse(await resp.json().catch(() => null));
		if (!parsed.success) error(502, UNREADABLE);
		return { mode: 'signin', current: null, companies: parsed.data.companies.map(optionOf) };
	}

	if (!cookies.get(ACCESS_COOKIE())) {
		// the hook's renewal could not reach Go: the session is not known to be over (503, not a sign-in bounce)
		assertRefreshReachable(locals);
		redirect(303, '/signin');
	}
	const capabilities = await loadCapabilities(cookies);
	if (!capabilities) redirect(303, '/signin');
	// one company (or an impersonation session, which lists none): nothing to switch to
	if (capabilities.companies.length <= 1) redirect(303, '/home');
	return {
		mode: 'switch',
		current: capabilities.membership_id,
		companies: capabilities.companies.map(optionOf)
	};
};

/**
 * No page binding (`authoriseSelfService`) in switch mode, unlike the other self-service actions (review M-7): the
 * only input is a membership id, and Go refuses one that is not the caller's (422 `not_yours`); goFetch answers 503
 * while a renewal is pending. In sign-in mode there is no session to bind to.
 */
export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const token = readCompanyChoice(cookies);
		if (token === null && !cookies.get(ACCESS_COOKIE())) redirect(303, '/signin');

		const parsed = companyChoiceFormSchema.safeParse({
			membership_id: formData.get('membership_id')
		});
		if (!parsed.success) return failForm(422, { formErrorKey: NOT_AVAILABLE });
		const { membership_id } = parsed.data;

		const choiceRef = token !== null ? readChoiceRef(cookies, token) : undefined;
		const call = await callGoForAction(() =>
			token !== null
				? goAuthFetch('/v1/auth/login/company', {
						body: { company_choice_token: token, membership_id },
						// the email of the password step (parked with the token): its cookie, whatever other tab signed in since
						headers: deviceHeaders(cookies, choiceRef)
					})
				: goFetch(cookies, '/v1/auth/company-switches', {
						method: 'POST',
						body: JSON.stringify({ membership_id }),
						scoped: false
					})
		);
		if (!call.ok) return failOutage(call);
		const resp = call.resp;

		if (resp.ok) {
			const tokens = tokenPairSchema.safeParse(await resp.json().catch(() => null));
			if (!tokens.success) return failForm(502, { formErrorKey: 'auth.errors.unexpected' });
			// the same cookies as a sign-in (the operator scope ends with the old session); establishSession also
			// forgets the parked token, which is used once
			// sign-in mode: this email's token is stored and the session remembers the email; a switch passes none (no new token)
			establishSession(cookies, tokens.data, token !== null ? (choiceRef ?? null) : undefined);
			redirect(303, landingAfterSignIn(tokens.data.must_change_password, nextOf(url)));
		}

		if (resp.status === 401) {
			if (token !== null) choiceExpired(cookies, url);
			// The switch: goFetch already refreshed once on Go's Bearer challenge (stale_token, session_replaced) and,
			// when that refresh was refused, ended the session and redirected. A 401 that is still here survived the one
			// refresh: the session is over, never a second refresh.
			endSession(cookies, 'session_expired');
			redirect(303, '/signin');
		}

		const body = await readGoError(resp);
		const code = body.error;
		// the login's after-the-password refusals (a suspended company or person, an expired temporary password) in
		// sign-in's words; any other 403 (impersonation_not_allowed, password_change_required) in its own
		if (resp.status === 403) {
			return failForm(403, { formErrorKey: signInRefusalKey(code) ?? goFailureKey(403, code) });
		}
		// 422 validation_failed on membership_id: not offered, not yours (left, switched off) or already the current one
		if (resp.status === 422) {
			const already = body.errors?.membership_id?.includes('already_current') === true;
			return failForm(422, {
				formErrorKey: already ? 'auth.errors.companyAlreadyCurrent' : NOT_AVAILABLE
			});
		}
		// the person's choice budget: the form counts Go's wait down, as sign-in does
		if (resp.status === 429) {
			const retryAfterSeconds = parseRetryAfter(resp.headers.get('retry-after'));
			return retryAfterSeconds
				? failForm(429, { formErrorKey: 'auth.errors.rateLimitedWait' }, { retryAfterSeconds })
				: failFromStatus(resp);
		}
		return failFromStatus(resp);
	}
};
