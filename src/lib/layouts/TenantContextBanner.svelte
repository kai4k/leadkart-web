<script lang="ts">
	/**
	 * "You are acting in <company>" for an operator inside a tenant context, with the one Exit control.
	 * The text comes from the COMMITTED page data (`page.data.tenantContext`, set by the (app) layout
	 * load from the signed scope cookie): never from a store a preload could change. Exit is the
	 * existing flow (`exitScopeMutation`: cookie, cache, layout reload, navigate to the tenants list).
	 *
	 * In the company scope tree (its layout load sets `tenantContextTitle`) the banner is also the page's one
	 * compact header: the company's name is the `<h1>`, inside the same sentence, and the tree's sheet starts right
	 * under it. A load that failed leaves the flag out, so an error page above the tree keeps its own `<h1>`.
	 */
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import { Building2, Icon, LogOut } from '#lib/icons/index.ts';
	import { exitScopeMutation } from '#lib/features/operator/scope/index.ts';
	import StepUpPrompt from './StepUpPrompt.svelte';
	import { resetPending } from '#lib/api/hard-reset.ts';
	import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';
	import ContextBanner from './ContextBanner.svelte';
	import EntityName from './EntityName.svelte';
	import { bannerIsHeading, TENANT_CONTEXT_TITLE_ID } from './tenant-context.ts';

	type BannerData = { tenantContext?: { displayName: string; isPlatform: boolean } | null };
	const data = $derived(page.data as BannerData);
	const context = $derived(data.tenantContext ?? null);
	// the shell labels <main> by this heading under the same rule, so the id it names always exists
	const heading = $derived(bannerIsHeading(page.data));
	const exit = exitScopeMutation();
	// a reset can start between the last render and this click (`resetPending` is not reactive)
	function exitNow(): void {
		// leaving the company moves the page: a user action, so unsaved input is asked about first
		if (!resetPending() && confirmLeave()) exit.mutate();
	}
</script>

{#if context}
	<ContextBanner tone="warning" icon={Building2} label={$_('shell.tenantContext.region')}>
		<!-- a div (shown inline): it may hold the page's <h1>, which a span may not -->
		<div class="inline font-medium">
			<EntityName
				messageKey="shell.tenantContext.actingIn"
				name={context.displayName}
				{heading}
				headingId={TENANT_CONTEXT_TITLE_ID}
			/>
		</div>
		{#if context.isPlatform}
			<Badge variant="brand" size="sm" class="ms-2">{$_('shell.tenantContext.platform')}</Badge>
		{/if}
		{#snippet action({ stale })}
			<Button
				variant="secondary"
				size="sm"
				loading={exit.isPending}
				aria-disabled={stale ? 'true' : undefined}
				onclick={stale ? undefined : exitNow}
			>
				<Icon icon={LogOut} size="sm" />
				{$_('shell.tenantContext.exit')}
			</Button>
		{/snippet}
	</ContextBanner>
	<!-- a scoped page left open past Go's step-up window asks for the code here -->
	<StepUpPrompt />
{/if}
