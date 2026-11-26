<script lang="ts">
	/**
	 * HomeViewSwitch: "The world" or "Widgets only" (the reference's choice for the Homes that have a world). A
	 * segmented control, one choice always on: pressing the one that is on keeps it.
	 */
	import { _ } from 'svelte-i18n';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { Icon, LayoutDashboard, MapPin } from '#lib/icons/index.ts';
	import { HOME_VIEWS, type HomeView } from '../view-models.ts';

	let { value = $bindable() }: { value: HomeView } = $props();

	const ICONS = { world: MapPin, widgets: LayoutDashboard } as const;
	const LABELS = { world: 'home.view.world', widgets: 'home.view.widgets' } as const;

	function change(next: string | undefined): void {
		const found = HOME_VIEWS.find((v) => v === next);
		if (found) value = found;
	}
</script>

<ToggleGroup.Root
	type="single"
	aria-label={$_('home.view.label')}
	{value}
	onValueChange={change}
	data-testid="home-view"
>
	{#each HOME_VIEWS as view (view)}
		<ToggleGroup.Item value={view} class="gap-1.5 px-3">
			<Icon icon={ICONS[view]} size="sm" />
			{$_(LABELS[view])}
		</ToggleGroup.Item>
	{/each}
</ToggleGroup.Root>
