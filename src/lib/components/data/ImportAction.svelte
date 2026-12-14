<script lang="ts">
	/**
	 * ImportAction — an app's way into its import page: one secondary link with the upload mark, beside the app's
	 * primary action. "Import" unless the app names what it brings in ("Import team"). It guards itself: `route` is the
	 * import's nav entry (`NAV_ROUTES`, the one rule the page's own guard reads), and a caller who may not see it in
	 * this context gets nothing. `href` is the import page the app opens on (an entry may guard several). The caller
	 * passes its capabilities: a shared component never reads the auth feature.
	 */
	import type { ResolvedPathname } from '$app/types';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { canSee, type Caps, type NavRoute } from '#lib/config/nav.ts';
	import { Icon, Upload } from '#lib/icons/index.ts';

	type Props = {
		route: NavRoute;
		caps: Caps;
		/** Whether the page is drawn inside an operator's company scope (`session.inTenantContext`): no default, so an
		 * app that renders in scope can never forget it and offer an import its page refuses there. */
		inTenantContext: boolean;
		href: ResolvedPathname;
		label?: string;
	};
	let { route, caps, inTenantContext, href, label = 'Import' }: Props = $props();
</script>

{#if canSee(caps, route, inTenantContext)}
	<Button size="sm" variant="secondary" {href}>
		<Icon icon={Upload} size="xs" />
		{label}
	</Button>
{/if}
