/** ContactActions (W3 lists 4, Task 3): two links on a number, nothing without one; WhatsApp through `waMeLink`. */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContactActions from '#lib/components/data/ContactActions.svelte';
import { waMeLink } from '#lib/utils/whatsapp.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(
	props: Partial<ComponentProps<typeof ContactActions>> &
		Pick<ComponentProps<typeof ContactActions>, 'phone'>
) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ContactActions, {
		target,
		props: { name: 'Mahesh Agarwal', whatsappText: 'Hello Mahesh', ...props }
	});
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});
const link = (kind: 'call' | 'whatsapp') =>
	target.querySelector<HTMLAnchorElement>(`a[data-contact="${kind}"]`);

describe('ContactActions', () => {
	it('renders nothing without a phone', () => {
		render({ phone: null });
		expect(target.querySelector('a')).toBeNull();
		unmount(component!);
		component = undefined;
		target.remove();
		render({ phone: 'call the shop' });
		expect(target.querySelector('a')).toBeNull();
	});

	it('calls with a tel link named for the person', () => {
		render({ phone: '+919876543210' });
		expect(link('call')?.getAttribute('href')).toBe('tel:+919876543210');
		expect(link('call')?.getAttribute('aria-label')).toBe('Call Mahesh Agarwal');
	});

	it('builds its WhatsApp href through waMeLink, with the text typed in', () => {
		render({ phone: '+919876543210', whatsappText: 'Hello Mahesh, a word?' });
		expect(link('whatsapp')?.getAttribute('href')).toBe(
			waMeLink('Hello Mahesh, a word?', '+919876543210')
		);
		expect(link('whatsapp')?.getAttribute('aria-label')).toBe('WhatsApp Mahesh Agarwal');
		expect(link('whatsapp')?.getAttribute('rel')).toContain('noopener');
	});

	it('a number typed without the country code gets it for WhatsApp too', () => {
		render({ phone: '98765 43210', whatsappText: 'Hi' });
		expect(link('whatsapp')?.getAttribute('href')).toBe(waMeLink('Hi', '+919876543210'));
	});

	it('tells the page a call was tapped, and a chat', () => {
		const onCall = vi.fn();
		const onWhatsapp = vi.fn();
		render({ phone: '+919876543210', onCall, onWhatsapp });
		// a click on a link goes to the phone: the test stops the navigation, not the handler
		link('call')!.addEventListener('click', (e) => e.preventDefault());
		link('whatsapp')!.addEventListener('click', (e) => e.preventDefault());
		link('call')!.click();
		expect(onCall).toHaveBeenCalledTimes(1);
		link('whatsapp')!.click();
		expect(onWhatsapp).toHaveBeenCalledTimes(1);
	});

	it('says the words in its larger size and only the icons in a row', () => {
		render({ phone: '+919876543210', size: 'md' });
		expect(link('call')?.textContent).toContain('Call');
		expect(link('whatsapp')?.textContent).toContain('WhatsApp');
		unmount(component!);
		component = undefined;
		target.remove();
		render({ phone: '+919876543210' });
		expect(link('call')?.textContent?.trim()).toBe('');
	});
});
