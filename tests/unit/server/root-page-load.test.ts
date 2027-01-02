/**
 * The root page only redirects, from the access cookie alone: a signed-in caller to Home, anyone
 * else to sign-in (or 503 when only the refresh outage hides the session). No call to Go.
 */
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { load } from '../../../src/routes/+page.server.ts';
import { eventFrom, cookiesFrom } from '../../support/server-event-fakes.ts';

function run(access: string | undefined, refreshOutcome?: App.Locals['refreshOutcome']): unknown {
	try {
		load(
			eventFrom({
				cookies: cookiesFrom({ get: (n: string) => (n === 'lk_access' ? access : undefined) }),
				locals: { refreshOutcome }
			})
		);
	} catch (e) {
		return e;
	}
	return undefined;
}

describe('root page load', () => {
	it('a signed-in caller goes to Home', () => {
		const thrown = run('token');
		expect(isRedirect(thrown)).toBe(true);
		expect(thrown).toMatchObject({ status: 307, location: '/home' });
	});

	it('without an access cookie the caller goes to sign-in', () => {
		expect(run(undefined)).toMatchObject({ status: 307, location: '/signin' });
	});

	it('a refresh outage is a 503, not a sign-out', () => {
		const thrown = run(undefined, 'unavailable');
		expect(isHttpError(thrown)).toBe(true);
		expect(thrown).toMatchObject({ status: 503 });
	});
});
