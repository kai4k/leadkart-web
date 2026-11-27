/**
 * The sign-in family is rendered on the server (SSR on, owner decision 2026-11-26): the frame and every form paint on
 * the first byte, and the forms work without JavaScript. It is safe because the page carries no secret (the BFF sets
 * the cookies in the form action, never in a page) and because nothing on the path touches a browser global while it
 * renders. This runs in plain node (no `window`, no `document`), so a browser global used at render time fails here.
 */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { addMessages, init } from 'svelte-i18n';
import { beforeAll, describe, expect, it } from 'vitest';
import en from '../../../src/lib/i18n/locales/en.json';
import AuthShell from '#lib/layouts/AuthShell.svelte';
import SigninForm from '#lib/features/auth/components/SigninForm.svelte';
import ForgotPasswordForm from '#lib/features/auth/components/ForgotPasswordForm.svelte';

beforeAll(async () => {
	addMessages('en', en);
	await init({ fallbackLocale: 'en', initialLocale: 'en' });
});

describe('the (auth) group is server-rendered', () => {
	it('opts out of nothing: no layout or page of the group switches SSR off', () => {
		expect(existsSync('src/routes/(auth)/+layout.ts')).toBe(false);
		for (const file of globSync('src/routes/(auth)/**/+{layout,page}.ts')) {
			expect(readFileSync(file, 'utf8'), file).not.toMatch(/ssr\s*=\s*false/);
		}
		expect(readFileSync('src/routes/+layout.ts', 'utf8')).not.toMatch(
			/export const ssr\s*=\s*false/
		);
	});

	it('runs without a browser: there is no window here', () => {
		expect(typeof window).toBe('undefined');
	});
});

describe('server render of the frame and the screens', () => {
	it('the frame paints the brand panel, the proof points, the one main landmark and the children', () => {
		const { body } = render(AuthShell, {
			props: {
				children: createRawSnippet(() => ({ render: () => '<form id="child">x</form>' }))
			}
		});
		expect(body).toContain(en.auth.brand.headline);
		expect(body).toContain(en.auth.brand.features.dataInIndia);
		expect(body).toContain('id="main-content"');
		expect(body).toContain('id="child"');
		expect(body).toContain('data-auth-frame');
	});

	it('sign-in paints its heading, both fields and the one submit button', () => {
		const { body } = render(SigninForm, { props: {} });
		expect(body).toContain(en.auth.signin.title);
		expect(body).toContain('autocomplete="username"');
		expect(body).toContain('autocomplete="current-password"');
		expect(body).toContain(en.auth.signin.submit);
		expect(body).toContain(en.auth.signin.note);
	});

	/** The opening tag of the form's submit button. */
	const submitTag = (body: string): string =>
		/<button[^>]*type="submit"[^>]*>/.exec(body)?.[0] ?? '';
	/** The `disabled` attribute (not a `disabled:` utility class). */
	const DISABLED_ATTR = /\sdisabled(=""|\s|>)/;

	it.each([
		['auth.errors.accountLocked', 423],
		['auth.errors.rateLimitedWait', 429],
		['auth.errors.serviceBusyWait', 503]
	])(
		'a first paint after %s says the wait in words and leaves the button on (no script would ever turn it back on)',
		(formErrorKey) => {
			const { body } = render(SigninForm, {
				props: {
					form: {
						values: { email: 'a@b.co' },
						fieldKeys: {},
						fieldMessages: {},
						formErrorKey,
						retryAfterSeconds: 90
					} as never
				}
			});
			expect(body).toContain('90 seconds');
			expect(submitTag(body)).not.toMatch(DISABLED_ATTR);
		}
	);

	it('forgot password, answered without JavaScript, names the address typed (the answer echoes it)', () => {
		const { body } = render(ForgotPasswordForm, {
			props: { form: { submitted: true, values: { email: 'priya@shreelifecare.in' } } }
		});
		expect(body).toContain('If priya@shreelifecare.in has a LeadKart account');
		expect(body).not.toContain('If  has');
	});

	it('"Send it again" is a link, so it works without JavaScript', () => {
		const { body } = render(ForgotPasswordForm, {
			props: { form: { submitted: true, values: { email: 'priya@shreelifecare.in' } } }
		});
		expect(body).toMatch(
			new RegExp(`<a[^>]*href="[^"]*forgot-password"[^>]*>${en.auth.checkEmail.again}</a>`)
		);
	});

	it('forgot password, refused (429) without JavaScript: the wait in words, the button on', () => {
		const { body } = render(ForgotPasswordForm, {
			props: {
				form: {
					values: { email: 'priya@shreelifecare.in' },
					fieldKeys: {},
					fieldMessages: {},
					formErrorKey: 'auth.errors.rateLimitedWait',
					retryAfterSeconds: 30
				} as never
			}
		});
		expect(body).toContain('30 seconds');
		expect(submitTag(body)).not.toMatch(DISABLED_ATTR);
	});

	it('a suspended company is told on the server too, with no form', () => {
		const { body } = render(SigninForm, { props: { notice: 'tenant_suspended' } });
		expect(body).toContain(en.auth.suspended.company.title);
		expect(body).not.toContain('<form');
	});

	it('forgot password paints its form', () => {
		const { body } = render(ForgotPasswordForm, { props: {} });
		expect(body).toContain(en.auth.forgotPassword.title);
		expect(body).toContain(en.auth.forgotPassword.submit);
	});
});
