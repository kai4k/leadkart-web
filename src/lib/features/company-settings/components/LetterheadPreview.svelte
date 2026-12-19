<script lang="ts">
	/**
	 * The top of a printed document as these settings would head it, drawn from what is typed (not yet saved). The
	 * company's name, address, GSTIN and PAN come from its profile, so they are named rather than shown.
	 */
	type Props = {
		logoSrc: string | null;
		phone: string;
		email: string;
		website: string;
	};
	let { logoSrc, phone, email, website }: Props = $props();

	const contact = $derived([phone, email, website].map((v) => v.trim()).filter(Boolean));
</script>

<figure class="stack stack-tight" data-testid="letterhead-preview">
	<figcaption class="label text-muted-foreground">Preview</figcaption>
	<div class="border-border bg-card cluster rounded-md border p-4">
		{#if logoSrc}
			<img src={logoSrc} alt="Logo on the letterhead" class="h-16 max-w-48 object-contain" />
		{/if}
		<div class="stack stack-tight">
			<p class="body-sm text-muted-foreground">
				Company name, address, GSTIN and PAN from your company profile
			</p>
			{#if contact.length > 0}
				<p class="body-sm">{contact.join(' · ')}</p>
			{/if}
		</div>
	</div>
</figure>
