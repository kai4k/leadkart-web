/**
 * `createContactText`: the WhatsApp texts a record or a row opens a chat with (W3 lists 4, Task 3), from the one
 * dictionary (`contact.whatsapp.*`) and the caller's own name and company (their capabilities). `greeting` is the
 * first hello, `followUp` the nudge on a lead with a follow-up. Call it during component setup.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { page } from '$app/state';
import { contactSender } from '#lib/utils/contact-links.ts';

type SenderCapabilities = Parameters<typeof contactSender>[0];

export interface ContactText {
	greeting(name: string): string;
	followUp(name: string): string;
}

export function createContactText(): ContactText {
	const sender = $derived(
		contactSender((page.data as { capabilities?: SenderCapabilities }).capabilities)
	);
	return {
		greeting: (name) => get(_)('contact.whatsapp.lead', { values: { name, ...sender } }),
		followUp: (name) => get(_)('contact.whatsapp.followUp', { values: { name } })
	};
}
