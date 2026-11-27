<script lang="ts">
	/**
	 * HomeEmpty: the one quiet line under the greeting when Home has nothing for the caller (Go sent no widget, Go
	 * refused the summary, or a staff member may not read the company counts). Home is everyone's landing page, so
	 * this is never an access alert.
	 */
	import { _ } from 'svelte-i18n';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { LayoutDashboard } from '#lib/icons/index.ts';
</script>

<EmptyState
	icon={LayoutDashboard}
	title={$_('home.empty.title')}
	description={$_('home.empty.description')}
/>
