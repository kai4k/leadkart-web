import { expect, test } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';
import { fakeImpersonationSession, FAKE_NOW } from '../support/fake/playwright';

/**
 * An operator whose session list cannot be read: the banner says the status is unknown (never "none"), Retry reads
 * again, and nothing ever ends a session.
 */
test.describe('impersonation: unknown status', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('a failed read shows the unknown state; Retry reads again and clears it; no DELETE is ever sent', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'platform-super', permissions: [] });
		await registerMock({
			method: 'GET',
			path: '/api/v1/platform/impersonation/sessions',
			status: 500,
			body: { error: 'internal_error' }
		});
		await page.goto('/home');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const banner = page.getByRole('region', { name: 'Impersonation session' });
		await expect(banner).toContainText('Could not check impersonation status.');
		// the status is readable again: Retry clears the state
		await registerMock({
			method: 'GET',
			path: '/api/v1/platform/impersonation/sessions',
			status: 200,
			body: { sessions: [] }
		});
		await banner.getByRole('button', { name: 'Retry' }).click();
		await expect(banner).toHaveCount(0);
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(0);
	});

	test('a tab that read "none" a moment ago and reloads after a session started elsewhere shows it; refused twice, it says it could not check (RR2-I1)', async ({
		page
	}) => {
		const SESSIONS = '/api/v1/platform/impersonation/sessions';
		await signInAsTier(page, { tier: 'platform-super', permissions: [] });
		await registerMock({ method: 'GET', path: SESSIONS, status: 200, body: { sessions: [] } });
		await page.goto('/home');
		await page.waitForLoadState('networkidle');
		const banner = page.getByRole('region', { name: 'Impersonation session' });
		await expect(banner).toHaveCount(0);

		// another tab started a session (this tab may have missed its signal): the next load reads Go, seconds later
		await registerMock({
			method: 'GET',
			path: SESSIONS,
			status: 200,
			body: {
				sessions: [
					fakeImpersonationSession({
						session_id: '00000000-0000-4000-8000-000000000190',
						tenant_display_name: 'Beta Meds',
						// the browser's clock is pinned at FAKE_NOW: the session is live for the next half hour
						expires_at: new Date(FAKE_NOW + 30 * 60_000).toISOString()
					})
				]
			}
		});
		await page.reload();
		await expect(banner).toContainText('Impersonating Beta Meds');

		// Go refuses the next load's read and its one retry: the indicator never falls back to "none"
		await registerMock({
			method: 'GET',
			path: SESSIONS,
			status: 429,
			headers: { 'retry-after': '1' },
			body: { error: 'rate_limited', message: 'too many requests' }
		});
		await page.reload();
		await expect(banner).toContainText('Could not check impersonation status.');
	});
});
