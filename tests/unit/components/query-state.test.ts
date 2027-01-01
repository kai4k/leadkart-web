import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte';
import QueryState, { showsData } from '#lib/components/feedback/QueryState.svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import {
	ApiError,
	AuthError,
	ConflictError,
	NetworkError,
	NotFoundError,
	RateLimitError,
	ServerError,
	TimeoutError
} from '#lib/api/api-errors.ts';

type Lead = { name: string };
interface FakeQuery {
	isPending: boolean;
	isError: boolean;
	error: unknown;
	data: Lead | undefined;
	isFetching?: boolean;
	refetch?: () => unknown;
}

const content = createRawSnippet<[unknown]>((lead) => ({
	render: () => `<p data-testid="content">Hello ${(lead() as Lead).name}</p>`
}));
const emptySnippet = createRawSnippet(() => ({
	render: () => '<p data-testid="custom-empty">Nothing</p>'
}));
const skeletonSnippet = createRawSnippet(() => ({
	render: () => '<p data-testid="custom-skeleton">...</p>'
}));

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(query: FakeQuery, extra: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	const props = reactiveProps({ query, noun: 'lead', children: content, ...extra });
	component = mount(QueryState, { target, props });
	flushSync();
	return props;
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const base: FakeQuery = { isPending: false, isError: false, error: null, data: undefined };
const q = (over: Partial<FakeQuery>): FakeQuery => ({ ...base, ...over });
const text = () => target.textContent ?? '';

describe('QueryState', () => {
	it('shows the default skeleton while pending, announced as a status with visually hidden text', () => {
		render(q({ isPending: true }));
		const busy = target.querySelector('[role="status"]');
		expect(busy).not.toBeNull();
		// aria-label on a div with no role is ignored by screen readers: the region is a status
		// and the words are real (visually hidden) text.
		expect(busy?.getAttribute('role')).toBe('status');
		expect(busy?.hasAttribute('aria-label')).toBe(false);
		expect(busy?.querySelector('.sr-only')?.textContent).toBe('Loading lead');
		expect(target.querySelectorAll('[data-slot="skeleton"]').length).toBe(2);
		expect(target.querySelector('[data-testid="content"]')).toBeNull();
	});

	it('uses the caller skeleton inside the same busy region', () => {
		render(q({ isPending: true }), { skeleton: skeletonSnippet });
		expect(target.querySelector('[role="status"] [data-testid="custom-skeleton"]')).not.toBeNull();
		expect(target.querySelector('[data-slot="skeleton"]')).toBeNull();
	});

	it('renders the children snippet with the data', () => {
		render(q({ data: { name: 'Asha' } }));
		expect(target.querySelector('[data-testid="content"]')?.textContent).toBe('Hello Asha');
		expect(target.querySelector('[role="alert"]')).toBeNull();
	});

	it('says "not found" for a 404, with no retry', () => {
		const refetch = vi.fn();
		render(q({ isError: true, error: new NotFoundError('/v1/leads/1'), refetch }));
		const alert = target.querySelector('[role="alert"]');
		expect(alert?.textContent).toContain('Not found');
		expect(alert?.textContent).toContain('This item is no longer available.');
		expect(target.querySelector('button')).toBeNull();
	});

	it('uses the caller 404 copy', () => {
		render(q({ isError: true, error: new NotFoundError('/x') }), {
			notFound: 'This lead is gone.'
		});
		expect(text()).toContain('This lead is gone.');
	});

	it('says "No access" for a 403, with no retry', () => {
		render(q({ isError: true, error: new AuthError(403) }));
		const alert = target.querySelector('[role="alert"]');
		expect(alert?.textContent).toContain('No access');
		expect(alert?.textContent).toContain("You don't have permission to view lead.");
		expect(target.querySelector('button')).toBeNull();
	});

	it('a network failure is a danger alert with a working Try again', () => {
		const refetch = vi.fn();
		render(q({ isError: true, error: new NetworkError(new TypeError('x')), refetch }));
		const alert = target.querySelector('[role="alert"]');
		expect(alert?.textContent).toContain("Couldn't load lead");
		expect(alert?.textContent).toContain('Connection problem');
		const retry = [...target.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Try again')
		);
		expect(retry).toBeDefined();
		retry?.click();
		expect(refetch).toHaveBeenCalledTimes(1);
	});

	it('Try again shows its progress while the retry runs: busy, inert and still focusable, the alert stays', () => {
		const refetch = vi.fn();
		const props = render(
			q({ isError: true, error: new NetworkError(new TypeError('x')), refetch: vi.fn() })
		);
		props.query = q({
			isError: true,
			error: new NetworkError(new TypeError('x')),
			refetch,
			isFetching: true
		});
		flushSync();
		const retry = [...target.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Try again')
		);
		expect(retry?.getAttribute('aria-busy')).toBe('true');
		expect(retry?.getAttribute('aria-disabled')).toBe('true');
		// it keeps the focus the press gave it (a disabled button would drop it to <body>)
		expect(retry?.disabled).toBe(false);
		retry?.click();
		expect(refetch).not.toHaveBeenCalled();
		expect(target.querySelector('[role="alert"]')).not.toBeNull();
	});

	it('a 429 that survived the retry says to wait, with the seconds, never "Something went wrong"', () => {
		render(q({ isError: true, error: new RateLimitError(7), refetch: vi.fn() }));
		expect(text()).toContain('Too many requests. Try again in 7 seconds.');
		expect(text()).not.toContain('Something went wrong');
	});

	it('an unknown error gets the generic line, never its own text', () => {
		render(q({ isError: true, error: new Error('RAW boom'), refetch: vi.fn() }));
		expect(text()).toContain("Couldn't load lead");
		expect(text()).toContain('Something went wrong. Please try again.');
		expect(text()).not.toContain('RAW boom');
	});

	it('a failed REFETCH keeps showing the data, with an inline notice and a working Try again', () => {
		const refetch = vi.fn();
		render(
			q({
				isError: true,
				error: new NetworkError(new TypeError('x')),
				data: { name: 'Asha' },
				refetch
			})
		);
		expect(target.querySelector('[data-testid="content"]')?.textContent).toBe('Hello Asha');
		const alert = target.querySelector('[role="alert"]');
		expect(alert?.textContent).toContain("Couldn't refresh lead");
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Try again'))
			?.click();
		expect(refetch).toHaveBeenCalledTimes(1);
	});

	it.each([
		['a network failure', () => new NetworkError(new TypeError('x'))],
		['a timeout', () => new TimeoutError()],
		['a 5xx', () => new ServerError(503, null)],
		['a 429', () => new RateLimitError(5)]
	])('%s on a refetch keeps the data (it may pass)', (_n, make) => {
		render(q({ isError: true, error: make(), data: { name: 'Asha' }, refetch: vi.fn() }));
		expect(target.querySelector('[data-testid="content"]')?.textContent).toBe('Hello Asha');
		expect(target.querySelector('[role="alert"]')?.textContent).toContain("Couldn't refresh lead");
	});

	it.each([
		['a 404 (the record may be gone)', () => new NotFoundError('/v1/leads/1'), 'Not found'],
		['a 403 (access may be lost)', () => new AuthError(403), 'No access'],
		['a 409', () => new ConflictError(undefined), "Couldn't load lead"],
		['an unknown error', () => new Error('boom'), "Couldn't load lead"]
	])('%s on a refetch REPLACES the stale data with the error state', (_n, make, title) => {
		render(q({ isError: true, error: make(), data: { name: 'Asha' }, refetch: vi.fn() }));
		expect(target.querySelector('[data-testid="content"]')).toBeNull();
		expect(target.querySelector('[role="alert"]')?.textContent).toContain(title);
		expect(text()).not.toContain('Asha');
	});

	it('the loading region is a status with no aria-busy (busy can hold back the announcement)', () => {
		render(q({ isPending: true }));
		const status = target.querySelector('[role="status"]');
		expect(status?.textContent).toContain('Loading lead');
		expect(status?.hasAttribute('aria-busy')).toBe(false);
	});

	it('an error with no data yet still replaces the content with the alert', () => {
		render(q({ isError: true, error: new NetworkError(new TypeError('x')), refetch: vi.fn() }));
		expect(target.querySelector('[data-testid="content"]')).toBeNull();
		expect(target.querySelector('[role="alert"]')?.textContent).toContain("Couldn't load lead");
	});

	it('shows no Try again when the query cannot refetch', () => {
		render(q({ isError: true, error: new ApiError(500) }));
		expect(target.querySelector('button')).toBeNull();
	});

	it('renders the empty snippet when isEmpty says so', () => {
		render(q({ data: { name: '' } }), {
			isEmpty: (d: Lead) => d.name === '',
			empty: emptySnippet
		});
		expect(target.querySelector('[data-testid="custom-empty"]')).not.toBeNull();
		expect(target.querySelector('[data-testid="content"]')).toBeNull();
	});

	it('the default empty state is a plain icon and caption', () => {
		render(q({ data: { name: '' } }), { isEmpty: () => true, noun: 'members' });
		expect(text()).toContain('No members yet');
		expect(target.querySelector('svg')).not.toBeNull();
	});

	it('follows the query as it changes (pending, then data)', () => {
		const props = render(q({ isPending: true }));
		expect(target.querySelector('[role="status"]')).not.toBeNull();
		props.query = q({ data: { name: 'Zed' } });
		flushSync();
		expect(target.querySelector('[data-testid="content"]')?.textContent).toBe('Hello Zed');
		expect(target.querySelector('[role="status"]')).toBeNull();
	});

	it('showsData is the one rule for whether the data is on screen (the gate a caller holds on reads it too)', () => {
		const lead = { name: 'Asha' };
		expect(showsData(q({ isPending: true }))).toBe(false);
		expect(showsData(q({ data: lead }))).toBe(true);
		expect(showsData(q({ isError: true, error: new NetworkError(new TypeError('x')) }))).toBe(
			false
		);
		// a refetch that may pass keeps the data; a 403 / 404 over it does not
		expect(
			showsData(q({ isError: true, error: new NetworkError(new TypeError('x')), data: lead }))
		).toBe(true);
		expect(showsData(q({ isError: true, error: new AuthError(403), data: lead }))).toBe(false);
		expect(showsData(q({ isError: true, error: new NotFoundError('/x'), data: lead }))).toBe(false);
	});

	describe('focus after a Try again that worked (the button it was on is gone)', () => {
		const retryButton = () =>
			[...target.querySelectorAll('button')].find((b) => b.textContent?.includes('Try again'))!;
		const failed = (over: Partial<FakeQuery> = {}) =>
			q({ isError: true, error: new NetworkError(new TypeError('x')), refetch: vi.fn(), ...over });

		it('moves to the content that replaced the alert, never to <body>', async () => {
			const props = render(failed());
			retryButton().focus();
			retryButton().click();
			props.query = q({ data: { name: 'Asha' }, refetch: vi.fn() });
			flushSync();
			await tick();
			const content = target.querySelector<HTMLElement>('[data-testid="content"]')!;
			expect(document.activeElement).toBe(content);
			expect(content.getAttribute('tabindex')).toBe('-1');
		});

		it('moves to the content when the "Couldn\'t refresh" notice goes', async () => {
			const props = render(failed({ data: { name: 'Asha' } }));
			retryButton().focus();
			retryButton().click();
			props.query = q({ data: { name: 'Asha' }, refetch: vi.fn() });
			flushSync();
			await tick();
			expect(document.activeElement).toBe(target.querySelector('[data-testid="content"]'));
		});

		it('leaves focus alone when the person has moved on, and when the retry failed again', async () => {
			const outside = document.body.appendChild(document.createElement('button'));
			const props = render(failed());
			retryButton().click();
			outside.focus();
			props.query = q({ data: { name: 'Asha' }, refetch: vi.fn() });
			flushSync();
			await tick();
			expect(document.activeElement).toBe(outside);
			outside.remove();

			unmount(component!);
			target.remove();
			const again = render(failed());
			retryButton().focus();
			retryButton().click();
			again.query = failed({ isFetching: false });
			flushSync();
			await tick();
			expect(document.activeElement).toBe(retryButton());
		});

		it('a retry that failed is over: a later background success does not take the focus', async () => {
			const props = render(failed());
			retryButton().focus();
			retryButton().click();
			props.query = failed({ isFetching: true });
			flushSync();
			props.query = failed({ isFetching: false });
			flushSync();
			await tick();
			// the person leaves the page's controls; a background refetch then answers on its own
			(document.activeElement as HTMLElement | null)?.blur();
			props.query = q({ data: { name: 'Asha' }, refetch: vi.fn() });
			flushSync();
			await tick();
			expect(document.activeElement).toBe(document.body);
		});
	});
});
