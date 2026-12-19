<script lang="ts">
	/**
	 * The company's lead allowance above the storefront: what the pilot gives ("Free during pilot · 38 of 50 left · ends
	 * 31 Mar"), or, when something blocks buying, why, in a sentence. A blocked complimentary account still quotes free;
	 * the banner says why Buy is off. One tray for the storefront, the detail and the wallet, so the wording is one.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import type { WalletView } from '../view-models';

	let {
		wallet,
		block = null
	}: {
		/** the account's read, when the caller may read it */
		wallet?: WalletView | null;
		/** Go's `account_block` / the wallet's `block`: why buying is refused today */
		block?: string | null;
	} = $props();

	const sentence = $derived(block ? (codeCopy(block) ?? 'Buying is not available right now.') : '');
	const summary = $derived(
		wallet
			? [wallet.modeText, wallet.allowanceText, wallet.endsText].filter(Boolean).join(' · ')
			: ''
	);
</script>

{#if block}
	<Alert variant="tray" tone="warning" compact data-testid="allowance-banner">
		{#if summary}<span class="font-medium">{summary}.</span>{/if}
		{sentence}
	</Alert>
{:else if summary}
	<Alert variant="tray" tone="info" compact data-testid="allowance-banner">{summary}</Alert>
{/if}
