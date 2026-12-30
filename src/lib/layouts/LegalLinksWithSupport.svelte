<script lang="ts">
	/**
	 * LegalLinksWithSupport: the legal links with Contact support last, when a channel is configured (always, in
	 * production): where a person has no account menu to find it (the sign-in shell, the legal pages).
	 */
	import ContactSupportLink from '#lib/components/feedback/ContactSupportLink.svelte';
	import { supportChannel, type SupportChannel } from '#lib/config/support-channel.ts';
	import LegalLinks from './LegalLinks.svelte';

	let {
		align = 'start',
		class: className = '',
		channel = supportChannel()
	}: {
		align?: 'start' | 'center';
		class?: string;
		/** the configured one; the catalogue passes a sample */
		channel?: SupportChannel | null;
	} = $props();
</script>

{#snippet contactSupport()}
	<ContactSupportLink {channel} class="text-muted-foreground hover:text-foreground" />
{/snippet}

<LegalLinks {align} class={className} support={channel ? contactSupport : undefined} />
