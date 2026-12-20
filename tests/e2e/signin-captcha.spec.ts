/**
 * Sign-in when Go requires the captcha (ADR 0093), on the built app: the challenge is read only once the form is
 * touched, the real workers solve it under the real CSP, the solution goes to Go with the password, and a refused
 * sign-in reads a new one. The challenge is a real one, made by altcha-lib-go (counter 1234).
 */
import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { landOnHome, registerSessionMocks } from './helpers/sign-in';
import { listMockCalls, registerMock, resetMock } from './helpers/mock';

const CHALLENGE = {
	parameters: {
		algorithm: 'PBKDF2/SHA-256',
		nonce: 'e633423ac127873abad87b023c759076',
		salt: '0edd28b4b3ad0bbcde437c39205f112a',
		cost: 5000,
		keyLength: 32,
		keyPrefix: '36b21f0e71b1bfce5c87a2d3c539a037',
		keySignature: '39ec7d8b17bdffac9c9431ad7a9b79f8eb23e6b0af60000a9a22cd9d3fae1141',
		expiresAt: 4102444800
	},
	signature: '2698e19268146a041c0241b8679ad99e6b152b108c977ec85498c5ccdfb1734a'
};

const calls = async (path: string) => (await listMockCalls()).filter((c) => c.path === path);
const challengeCalls = () => calls('/api/v1/auth/login/challenges');

async function open(page: Page) {
	await page.goto('/signin');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

async function submit(page: Page) {
	await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
	await page.getByRole('textbox', { name: /password/i }).fill('Test1234!');
	await page.getByRole('button', { name: /^sign in$/i }).click();
}

test.beforeEach(async () => {
	await resetMock();
	await registerMock({
		method: 'GET',
		path: '/api/v1/auth/login/challenges',
		status: 200,
		body: CHALLENGE
	});
});

test('the solution of the challenge goes to Go with the sign-in', async ({ page }) => {
	const violations: string[] = [];
	page.on('console', (m) => {
		if (/content security policy/i.test(m.text())) violations.push(m.text());
	});
	await registerSessionMocks(page, { tier: 'tenant-user' });
	await open(page);
	expect(await challengeCalls(), 'nothing is read on page load').toEqual([]);

	await submit(page);
	await landOnHome(page);

	const [challenge] = await challengeCalls();
	expect(challenge['x-forwarded-for']).not.toBeNull();
	const [login] = await calls('/api/v1/auth/login');
	const sent = JSON.parse(login.body) as { captcha: string };
	const payload = JSON.parse(Buffer.from(sent.captcha, 'base64').toString()) as {
		challenge: unknown;
		solution: { counter: number };
	};
	expect(payload.challenge).toEqual(CHALLENGE);
	expect(payload.solution.counter).toBe(1234);
	expect(violations).toEqual([]);
});

test('a refused captcha says so and reads a new challenge', async ({ page }) => {
	await registerMock({
		method: 'POST',
		path: '/api/v1/auth/login',
		status: 422,
		body: {
			type: 'https://leadkart.api/errors/captcha_invalid',
			title: 'Unprocessable Entity',
			status: 422,
			error: 'captcha_invalid'
		}
	});
	await open(page);
	await submit(page);
	await expect(
		page.getByRole('alert').filter({ hasText: 'The browser check expired or did not pass.' })
	).toBeVisible();
	await expect.poll(async () => (await challengeCalls()).length).toBe(2);
});
