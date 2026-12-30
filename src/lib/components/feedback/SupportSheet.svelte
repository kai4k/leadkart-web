<script lang="ts">
	/**
	 * SupportSheet: how to reach LeadKart support (spec call 13): a chat on WhatsApp (the message names the reference
	 * an error page showed, when there is one), a call, and the hours. A side sheet on a desk, a bottom sheet on a
	 * phone. Opened by ContactSupportLink and by the account menu's "Contact support" (AppShell mounts one); always
	 * loaded lazily. Renders nothing when no channel is configured (outside production only).
	 */
	import { _ } from 'svelte-i18n';
	// Through the ui barrel, as every other reader of these primitives: a lazy entry that imports ui/<x>/index.ts
	// directly makes the bundler split the shared dialog chunk in two, about 4 kB on every key route.
	import { Button, Sheet } from '#lib/components/ui/index.ts';
	import { Icon, MessageCircle, Phone } from '#lib/icons/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import {
		supportChannel,
		supportMessage,
		telLink,
		type SupportChannel
	} from '#lib/config/support-channel.ts';
	import { waMeLink } from '#lib/utils/whatsapp.ts';

	let {
		open,
		onOpenChange,
		reference,
		returnFocusTo = null,
		channel = supportChannel()
	}: {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		reference?: string;
		returnFocusTo?: HTMLElement | null;
		/** the configured one; the catalogue passes a sample */
		channel?: SupportChannel | null;
	} = $props();

	// a bottom sheet on the phone shell (the tab bar's condition; outside the shell, the phone media query)
	const phone = usePhoneShell();
</script>

{#if channel}
	<Sheet.Root {open} {onOpenChange}>
		<Sheet.Content
			side={phone.current ? 'bottom' : 'right'}
			size="sm"
			onCloseAutoFocus={(event: Event) => {
				if (!returnFocusTo) return;
				event.preventDefault();
				returnFocusTo.focus();
			}}
		>
			<Sheet.Header class="border-border border-b pe-14">
				<Sheet.Title>{$_('support.title')}</Sheet.Title>
				<Sheet.Description>{$_('support.description')}</Sheet.Description>
			</Sheet.Header>
			<Sheet.Body class="stack">
				<Button
					href={waMeLink(supportMessage(reference), channel.whatsapp)}
					target="_blank"
					rel="noopener noreferrer"
					size="lg"
					class="w-full"
				>
					<Icon icon={MessageCircle} size="sm" />
					{$_('support.whatsapp')}
				</Button>
				<Button href={telLink(channel.phone)} variant="secondary" size="lg" class="w-full">
					<Icon icon={Phone} size="sm" />
					{$_('support.call', { values: { phone: channel.phone } })}
				</Button>
				<p class="text-muted-foreground text-meta">
					{$_('support.hours', { values: { hours: channel.hours } })}
				</p>
				{#if reference}
					<p class="text-muted-foreground text-meta">
						{$_('support.reference', { values: { reference } })}
					</p>
				{/if}
			</Sheet.Body>
		</Sheet.Content>
	</Sheet.Root>
{/if}
