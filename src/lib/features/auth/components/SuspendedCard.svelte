<script lang="ts" module>
	/** Which refusal: a person's own sign-in, a suspended company, a company that is not active yet. */
	export type Suspension = 'account' | 'company_suspended' | 'company_inactive';
</script>

<script lang="ts">
	/**
	 * SuspendedCard: the screen for a person or a company that cannot sign in right now. Shown ONLY after the right
	 * password (Go answers these after the password verified, so naming the state tells a stranger nothing). It says
	 * what is true, that nothing was deleted, and who can fix it (Contact support); the one way on is back to sign-in.
	 */
	import { _ } from 'svelte-i18n';
	import { Button, AuthCard } from '#lib/components/ui/index.ts';
	import { Ban, Building2 } from '#lib/icons/index.ts';
	import ContactSupportLink from '#lib/components/feedback/ContactSupportLink.svelte';

	let { kind, onback }: { kind: Suspension; onback: () => void } = $props();

	const COPY = {
		account: {
			title: 'auth.suspended.account.title',
			body: 'auth.suspended.account.body'
		},
		company_suspended: {
			title: 'auth.suspended.company.title',
			body: 'auth.suspended.company.body'
		},
		company_inactive: {
			title: 'auth.suspended.inactive.title',
			body: 'auth.suspended.inactive.body'
		}
	} as const;
	const copy = $derived(COPY[kind]);
</script>

<AuthCard
	title={$_(copy.title)}
	subtitle={$_(copy.body)}
	icon={kind === 'account' ? Ban : Building2}
	tone="danger"
>
	<Button variant="secondary" size="lg" class="w-full" onclick={onback}>
		{$_('auth.suspended.back')}
	</Button>
	<!-- who can fix it: LeadKart support (a link that works without JavaScript; nothing when no channel is configured) -->
	<p class="text-meta text-center empty:hidden"><ContactSupportLink /></p>
</AuthCard>
