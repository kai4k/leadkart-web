<script lang="ts">
	/**
	 * ContactActions: call and WhatsApp a person in one tap (W3 lists 4, Task 3), on a lead, a customer's invoice or a
	 * supplier: the same two links wherever a phone number is shown. They are links, not buttons: `tel:` hands the call
	 * to the phone, `wa.me` opens WhatsApp with `whatsappText` typed in (`waMeLink`, the one builder). Nothing renders
	 * without a number a phone can call. `onCall` runs on the call tap (a record arms "Log this call" with it),
	 * `onWhatsapp` on the chat tap; neither stops the link. `size="sm"` is icon-only (a row), `md` says the word (a
	 * record's header); both are named for the person ("Call Mahesh Agarwal").
	 */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Icon, MessageCircle, Phone } from '#lib/icons/index.ts';
	import { telLink } from '#lib/utils/contact-links.ts';
	import { waMeLink } from '#lib/utils/whatsapp.ts';

	type Props = {
		phone: string | null | undefined;
		name: string;
		whatsappText?: string;
		size?: 'sm' | 'md';
		onCall?: () => void;
		onWhatsapp?: () => void;
		/** false: the call link alone (a row with no room for the chat; its record offers both) */
		chat?: boolean;
	};
	let {
		phone,
		name,
		whatsappText = '',
		size = 'sm',
		onCall,
		onWhatsapp,
		chat: withChat = true
	}: Props = $props();

	const tel = $derived(telLink(phone));
	// the number `telLink` read (E.164): wa.me wants the country code too, which a typed `98765 43210` lacks
	const chat = $derived(tel && withChat ? waMeLink(whatsappText, tel.slice('tel:'.length)) : null);
	const buttonSize = $derived(size === 'sm' ? 'icon-sm' : 'sm');
</script>

{#if tel}
	<span class="inline-flex shrink-0 items-center gap-1" data-slot="contact-actions">
		<Button
			variant="secondary"
			size={buttonSize}
			href={tel}
			aria-label={$_('contact.callName', { values: { name } })}
			data-contact="call"
			onclick={() => onCall?.()}
		>
			<Icon icon={Phone} size="xs" />
			{#if size === 'md'}{$_('contact.call')}{/if}
		</Button>
		{#if chat}<Button
				variant="secondary"
				size={buttonSize}
				href={chat}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={$_('contact.chatName', { values: { name } })}
				data-contact="whatsapp"
				onclick={() => onWhatsapp?.()}
			>
				<Icon icon={MessageCircle} size="xs" />
				{#if size === 'md'}{$_('contact.chat')}{/if}
			</Button>{/if}
	</span>
{/if}
