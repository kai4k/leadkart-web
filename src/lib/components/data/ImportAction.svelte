<script lang="ts">
	/**
	 * ImportAction — an app's way into its import page: one secondary link with the upload mark, beside the app's
	 * primary action. "Import" unless the app names what it brings in ("Import team").
	 */
	import type { ResolvedPathname } from '$app/types';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Icon, Upload } from '#lib/icons/index.ts';

	type Props = { href: ResolvedPathname; label?: string };
	let { href, label = 'Import' }: Props = $props();
</script>

<Button size="sm" variant="secondary" {href}>
	<Icon icon={Upload} size="xs" />
	{label}
</Button>
