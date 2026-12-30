<script lang="ts">
	/**
	 * ContactSupportLink: "Contact support", the one way to it from a refusal, an error page or the legal links. A
	 * link to the WhatsApp chat (so it works without JavaScript, on a sign-in refusal), which opens the SupportSheet
	 * (chat, call, hours) once the page runs. `reference` (an error page's) goes into the first message. Nothing is
	 * shown when no channel is configured (outside production only).
	 */
	import { _ } from 'svelte-i18n';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		supportChannel,
		supportMessage,
		type SupportChannel
	} from '#lib/config/support-channel.ts';
	import { waMeLink } from '#lib/utils/whatsapp.ts';
	import { cn } from '#lib/utils/cn.ts';

	let {
		reference,
		channel = supportChannel(),
		class: className = ''
	}: {
		reference?: string;
		/** the configured one; the catalogue passes a sample */
		channel?: SupportChannel | null;
		class?: string;
	} = $props();
	let open = $state(false);
	let trigger = $state<HTMLAnchorElement | null>(null);
</script>

{#if channel}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- an external chat (wa.me), not an app route -->
	<a
		bind:this={trigger}
		href={waMeLink(supportMessage(reference), channel.whatsapp)}
		target="_blank"
		rel="noopener noreferrer"
		data-contact-support
		class={cn(
			'text-primary-text focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none',
			className
		)}
		onclick={(event) => {
			// a modified click (a new tab or window) goes to the chat itself, as any link does
			if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
				return;
			}
			event.preventDefault();
			open = true;
		}}
	>
		{$_('support.contact')}
	</a>
	<LazyComponent
		load={() => import('./SupportSheet.svelte')}
		when={open}
		onerror={() => (open = false)}
		props={{
			open,
			onOpenChange: (o: boolean) => (open = o),
			reference,
			returnFocusTo: trigger,
			channel
		}}
	/>
{/if}
