/**
 * The impersonation banner shows the session the BFF acts in, and nothing else: `capabilities.impersonation` (Go
 * answers it only to the session's own token, which the BFF sends while it holds one). The operator's list adds the
 * held session's reason and expiry and is read only while one is held; End stops the HELD session.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	caps: {} as Record<string, unknown>,
	list: {
		data: undefined as undefined | { sessions: unknown[] },
		isError: false,
		dataUpdatedAt: 0,
		refetch: vi.fn()
	},
	listEnabled: [] as boolean[],
	stop: { mutate: vi.fn(), isPending: false, error: null as unknown },
	refreshCapabilities: vi.fn(() => Promise.resolve())
}));
vi.mock('#lib/features/auth/index.ts', () => ({
	session: {
		get capabilities() {
			return h.caps;
		}
	}
}));
vi.mock('#lib/features/operator/impersonation/queries.ts', () => ({
	impersonationSessionsQuery: (held: () => boolean) => {
		h.listEnabled.push(held());
		return h.list;
	},
	stopImpersonationMutation: () => h.stop
}));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({
	refreshCapabilities: h.refreshCapabilities
}));

import ImpersonationBanner from '#lib/features/operator/impersonation/components/ImpersonationBanner.svelte';
import { hardReset } from '#lib/api/hard-reset.ts';
import { resetBlock } from '#lib/api/reset-block.svelte.ts';
import { ImpersonationContextDto } from '#lib/api/generated/index.ts';
import { fake, fakeImpersonationSession } from '../../../../support/fake/vitest.ts';
import en from '../../../../../src/lib/i18n/locales/en.json';

const HELD = '00000000-0000-4000-8000-00000000c001';
const OTHER = '00000000-0000-4000-8000-00000000c002';
const heldContext = (tenant_display_name: string) =>
	fake(ImpersonationContextDto, { session_id: HELD, tenant_display_name });
const session = (id: string, reason: string, expires = '2099-01-01T00:00:00Z') =>
	fakeImpersonationSession(
		{ session_id: id, reason, expires_at: expires },
		{ seed: `session:${id}`, lenient: true }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	sessionStorage.clear();
	h.caps = { impersonation: heldContext('Beta Meds') };
	h.list.data = undefined;
	h.list.isError = false;
	h.listEnabled = [];
	h.stop.isPending = false;
	h.stop.error = null;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	window.dispatchEvent(new Event('pageshow'));
	if (component) unmount(component);
	component = undefined;
	resetBlock.clear();
	vi.useRealTimers();
	document.body.innerHTML = '';
});

const render = () => {
	component = mount(ImpersonationBanner, { target });
	flushSync();
};
const region = () => document.querySelector('[role="region"]');
const button = (text: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === text
	);

describe('what the banner shows', () => {
	it('the held session: "Impersonating <company>" with End, from the capabilities alone', () => {
		render();
		expect(region()?.getAttribute('aria-label')).toBe(en.shell.impersonation.region);
		expect(document.querySelector('bdi')?.textContent).toBe('Beta Meds');
		expect(button(en.shell.impersonation.end)).toBeDefined();
	});

	it('nothing without a held session, and no list read (it would be the operator listing sessions nobody acts in)', () => {
		h.caps = {};
		render();
		expect(region()).toBeNull();
		expect(h.listEnabled).toEqual([false]);
	});

	it('a held session reads the list once for its details (the query is enabled)', () => {
		render();
		expect(h.listEnabled).toEqual([true]);
	});

	it('an empty name (the company row is gone) says "a company"', () => {
		h.caps = { impersonation: heldContext('') };
		render();
		expect(document.body.textContent).toContain(en.shell.impersonation.impersonatingCompany);
		expect(document.querySelector('bdi')).toBeNull();
	});

	it("the held session's reason from the list, never another session's; the others are counted", () => {
		h.list.data = { sessions: [session(OTHER, 'other reason'), session(HELD, 'ticket 4412')] };
		render();
		expect(document.body.textContent).toContain('ticket 4412');
		expect(document.body.textContent).not.toContain('other reason');
		expect(document.body.textContent).toContain('+1 more');
	});

	it('a list that failed keeps the banner (the capabilities say so) and offers Retry, which reads again', () => {
		h.list.isError = true;
		render();
		expect(document.querySelector('bdi')?.textContent).toBe('Beta Meds');
		expect(document.body.textContent).toContain(en.shell.impersonation.refreshFailed);
		button(en.shell.impersonation.retry)!.click();
		expect(h.list.refetch).toHaveBeenCalledTimes(1);
		expect(h.stop.mutate).not.toHaveBeenCalled();
	});
});

describe('End', () => {
	it('stops the HELD session, once per click', () => {
		render();
		button(en.shell.impersonation.end)!.click();
		expect(h.stop.mutate).toHaveBeenCalledExactlyOnceWith(HELD);
	});

	it('does nothing while a stop is already running', () => {
		h.stop.isPending = true;
		render();
		[...document.querySelectorAll<HTMLButtonElement>('button')].at(-1)!.click();
		expect(h.stop.mutate).not.toHaveBeenCalled();
	});

	it('a failed stop is said in the banner and the button says "Try ending again"', () => {
		h.stop.error = new Error('boom');
		render();
		expect(document.querySelector('[role="alert"]')).not.toBeNull();
		expect(button(en.shell.impersonation.endRetry)).toBeDefined();
	});

	it('is aria-disabled and does nothing while a reset is pending (the page is out of date)', () => {
		render();
		hardReset('context', undefined, 'announcement');
		flushSync();
		const end = button(en.shell.impersonation.end)!;
		expect(end.getAttribute('aria-disabled')).toBe('true');
		end.click();
		expect(h.stop.mutate).not.toHaveBeenCalled();
	});
});

describe('the expiry', () => {
	it('times the expiry from the seconds left when the list was read, not from this clock', () => {
		vi.useFakeTimers({ now: new Date('2030-01-01T00:00:00Z') });
		h.list.dataUpdatedAt = Date.now();
		h.list.data = {
			sessions: [{ ...session(HELD, 'ticket 4412'), expires_in_seconds: 30 * 60 }]
		};
		render();
		vi.advanceTimersByTime(29 * 60_000);
		expect(h.refreshCapabilities).not.toHaveBeenCalled();
		vi.advanceTimersByTime(2 * 60_000);
		expect(h.refreshCapabilities).toHaveBeenCalledTimes(1);
	});

	it('reads the sessions again when the tab wakes: its timers slept with it', () => {
		vi.useFakeTimers({ now: new Date('2026-12-11T10:00:00Z') });
		render();
		vi.setSystemTime(new Date('2026-12-11T11:00:00Z'));
		window.dispatchEvent(new Event('focus'));
		expect(h.list.refetch).toHaveBeenCalledTimes(1);
	});
});
