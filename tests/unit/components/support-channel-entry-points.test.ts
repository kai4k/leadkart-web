/**
 * Contact support (production lane Task 9): where it shows (the legal links, a sign-in refusal, an error page with
 * its reference, the account menu and the phone's More sheet), and that it hides when no channel is configured.
 */
import { readFileSync } from 'node:fs';
import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as SupportModule from '#lib/config/support-channel.ts';
import type { SupportChannel } from '#lib/config/support-channel.ts';

const state = vi.hoisted(() => ({ channel: null as SupportChannel | null }));
vi.mock('#lib/config/support-channel.ts', async (importOriginal) => ({
	...(await importOriginal<typeof SupportModule>()),
	supportChannel: () => state.channel
}));

const LegalLinks = (await import('#lib/layouts/LegalLinksWithSupport.svelte')).default;
const Footer = (await import('#lib/layouts/Footer.svelte')).default;
const SuspendedCard = (await import('#lib/features/auth/components/SuspendedCard.svelte')).default;
const RouteError = (await import('#lib/components/feedback/RouteError.svelte')).default;
const { visibleAccountEntries } = await import('#lib/layouts/account-entries.ts');
const { createShellContext } = await import('#lib/layouts/shell-context.svelte.ts');

const CHANNEL: SupportChannel = {
	whatsapp: '919876543210',
	phone: '+919876543210',
	hours: 'Mon to Sat, 10 am to 7 pm IST'
};
const REFERENCE = '0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const render = (c: unknown, props: Record<string, unknown> = {}) => {
	component = mount(c as Component<Record<string, unknown>>, { target, props });
	flushSync();
};
const supportLink = () => target.querySelector<HTMLAnchorElement>('a[data-contact-support]');

beforeEach(() => {
	state.channel = CHANNEL;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('Contact support', () => {
	it('the legal links with support (sign-in, legal pages) show Contact support only when configured', () => {
		render(LegalLinks);
		expect(supportLink()?.textContent?.trim()).toBe('Contact support');
		unmount(component!);
		state.channel = null;
		render(LegalLinks);
		expect(supportLink()).toBeNull();
		expect(target.querySelectorAll('a')).toHaveLength(3);
	});

	it("the app footer's legal links carry no Contact support: the account menu has it (size plan step 4)", () => {
		render(Footer);
		expect(supportLink()).toBeNull();
		expect(target.querySelectorAll('nav a')).toHaveLength(3);
	});

	it('the app footer grows with its links instead of clipping them, in one text size (review M6)', () => {
		render(Footer);
		const footer = target.querySelector('footer')!;
		const classes = footer.className.split(/\s+/);
		expect(classes).toContain('min-h-(--shell-footer-height)');
		expect(classes).not.toContain('h-(--shell-footer-height)');
		expect(classes).toContain('text-meta');
		expect(classes).not.toContain('text-sm');
	});

	it('a modified click (new tab, new window) follows the link; a plain one opens the sheet (review M9)', () => {
		render(LegalLinks);
		const click = (init: MouseEventInit) => {
			const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
			supportLink()!.dispatchEvent(event);
			return event.defaultPrevented;
		};
		expect(click({ ctrlKey: true })).toBe(false);
		expect(click({ metaKey: true })).toBe(false);
		expect(click({ shiftKey: true })).toBe(false);
		expect(click({ button: 1 })).toBe(false);
		expect(click({})).toBe(true);
	});

	it('the link works without JavaScript: it is the WhatsApp chat', () => {
		render(LegalLinks);
		expect(supportLink()?.getAttribute('href')).toBe(
			'https://wa.me/919876543210?text=Hello%20LeadKart%20support.'
		);
	});

	it('SuspendedCard links support', () => {
		render(SuspendedCard, { kind: 'account', onback: () => {} });
		expect(supportLink()).not.toBeNull();
	});

	it('RouteError links support with the reference', () => {
		render(RouteError, {
			status: 500,
			error: { message: 'x', reference: REFERENCE },
			homeHref: '/home',
			homeLabel: 'Back to home'
		});
		expect(supportLink()?.getAttribute('href')).toContain(
			encodeURIComponent(`Reference: ${REFERENCE}`)
		);
	});

	it('the account entry appears in both the user menu and the More sheet', () => {
		const entry = visibleAccountEntries(null).find((e) => e.key === 'contactSupport');
		expect(entry).toBeDefined();
		// both render this one list by iteration
		for (const file of ['src/lib/layouts/UserMenu.svelte', 'src/lib/layouts/TabBar.svelte']) {
			expect(readFileSync(file, 'utf8'), file).toContain('visibleAccountEntries');
		}
		// it opens the shell's one support sheet, focus going back to the control that asked
		const shell = createShellContext();
		const from = document.createElement('button');
		if (entry && 'run' in entry) entry.run(shell, from);
		expect(shell.supportOpen).toBe(true);
		expect(shell.supportReturn).toBe(from);
	});

	it('the entry is hidden when no channel is configured', () => {
		state.channel = null;
		expect(visibleAccountEntries(null).map((e) => e.key)).not.toContain('contactSupport');
	});
});
