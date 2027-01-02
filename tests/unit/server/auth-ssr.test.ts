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
			// not a literal at the prop: ActionData does not name the wait, the card reads it anyway
			const form = {
				values: { email: 'a@b.co' },
				fieldKeys: {},
				fieldMessages: {},
				formErrorKey,
				retryAfterSeconds: 90
			};
			const { body } = render(SigninForm, {
				props: {
					form
				}
			});
			expect(body).toContain('90 seconds');
			expect(submitTag(body)).not.toMatch(DISABLED_ATTR);
		}
	);

	it('the sign-in sheet says who resets a forgotten password, as plain text (no link, so no script needed)', () => {
		const { body } = render(SigninForm, { props: {} });
		expect(body).toContain('Ask your company admin to reset your password.');
		expect(body).not.toMatch(/href="[^"]*(forgot|reset)-password/);
	});

	it('a suspended company is told on the server too, with no form', () => {
		const { body } = render(SigninForm, { props: { notice: 'tenant_suspended' } });
		expect(body).toContain(en.auth.suspended.company.title);
		expect(body).not.toContain('<form');
	});
});
