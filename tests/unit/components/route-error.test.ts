/**
 * RouteError: the one body of every error page: a Card with a status-aware destructive Alert and
 * link-buttons (an `<a>` styled as a button, never a `<button>` inside an `<a>`). It renders no
 * heading of its own beyond the page's single `<h1>`.
 */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import RouteError, { routeErrorTitleKey } from '#lib/components/feedback/RouteError.svelte';
import en from '../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const render = (props: ComponentProps<typeof RouteError>) => {
	component = mount(RouteError, { target, props });
	flushSync();
};

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const base = { homeHref: '/home', homeLabel: 'Back to home' };

describe('RouteError', () => {
	it('404 says the page was not found', () => {
		render({ status: 404, ...base });
		expect(document.body.textContent).toContain(en.errors.route.notFound);
		expect(document.body.textContent).toContain('404');
	});

	it('403 says access is not allowed', () => {
		render({ status: 403, ...base });
		expect(document.body.textContent).toContain(en.errors.route.forbidden);
	});

	it('429 says to wait, not "Something went wrong" and not a raw "Error 429"', () => {
		render({
			status: 429,
			error: { status: 429, message: 'Could not load tenant settings' },
			...base
		});
		const text = document.body.textContent ?? '';
		expect(text).toContain(en.errors.route.rateLimited);
		expect(text).toContain(en.errors.route.rateLimitedStatus);
		expect(text).not.toContain(en.errors.route.generic);
		expect(text).not.toContain('Error 429');
		// the loader's own line named the failed read; the wait is the answer
		expect(text).not.toContain('Could not load tenant settings');
		expect(routeErrorTitleKey(429)).toBe('errors.route.title.rateLimited');
		expect(en.errors.route.title.rateLimited).toBeTruthy();
	});

	it('429 with the wait Go asked for says how long: "Try again in N seconds"', () => {
		render({
			status: 429,
			error: { status: 429, message: 'Too many requests', retryAfterSeconds: 7 },
			...base
		});
		const text = document.body.textContent ?? '';
		expect(text).toContain('Too many requests. Try again in 7 seconds.');
		expect(text).not.toContain(en.errors.route.rateLimited);
		unmount(component!);
		render({
			status: 429,
			error: { status: 429, message: 'Too many requests', retryAfterSeconds: 1 },
			...base
		});
		expect(document.body.textContent).toContain('Too many requests. Try again in 1 second.');
	});

	it('a wait is only ever the copy of a 429', () => {
		render({ status: 503, error: { status: 503, message: 'down', retryAfterSeconds: 7 }, ...base });
		expect(document.body.textContent).not.toContain('Try again in');
		expect(document.body.textContent).toContain(en.errors.route.generic);
	});

	it('anything else is the generic copy, and a given message is shown', () => {
		render({ status: 502, error: { status: 502, message: 'Go is down' }, ...base });
		expect(document.body.textContent).toContain(en.errors.route.generic);
		expect(document.body.textContent).toContain('Go is down');
	});

	it('takes the whole App.Error: no error (null) is the status copy alone', () => {
		render({ status: 500, error: null, ...base });
		expect(document.body.textContent).toContain(en.errors.route.generic);
	});

	it('the home action is a link with button styling, with no button inside it', () => {
		render({ status: 404, ...base });
		const home = [...document.querySelectorAll('a')].find((a) =>
			a.textContent?.includes(base.homeLabel)
		)!;
		expect(home.getAttribute('href')).toBe('/home');
		expect(home.querySelector('button')).toBeNull();
		expect(home.className).toMatch(/inline-flex/);
		expect(home.closest('button')).toBeNull();
	});

	it('offers sign in as a second link when asked to', () => {
		render({ status: 401, signInHref: '/signin', ...base });
		expect(document.querySelector('a[href="/signin"]')).not.toBeNull();
	});

	it('has a destructive alert region and no heading of its own', () => {
		render({ status: 500, ...base });
		expect(document.querySelector('[role="alert"]')).not.toBeNull();
		expect(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).toHaveLength(0);
	});
});

describe('RouteError: the reference support asks for', () => {
	it('RouteError shows the first 8 characters of the reference', () => {
		render({
			status: 500,
			error: {
				status: 500,
				message: 'Internal Error',
				reference: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f'
			},
			...base
		});
		const ref = document.querySelector('[data-testid="route-error-reference"]');
		expect(ref?.textContent?.replace(/\s+/g, ' ')).toContain(
			`${en.errors.route.reference}: 1c2d3e4f`
		);
		expect(ref?.textContent).not.toContain('5a6b');
		// the code itself is selectable text (support reads it out), never hidden behind a button
		const code = ref?.querySelector('code');
		expect(code?.textContent).toBe('1c2d3e4f');
		expect(code?.classList.contains('select-all')).toBe(true);
	});

	it('no reference line without a reference', () => {
		render({ status: 500, error: { status: 500, message: 'Internal Error' }, ...base });
		expect(document.querySelector('[data-testid="route-error-reference"]')).toBeNull();
	});
});
