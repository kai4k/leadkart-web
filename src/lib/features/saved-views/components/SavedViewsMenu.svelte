<script lang="ts">
	/**
	 * SavedViewsMenu: a list's saved views, in `ListToolbar`'s `views` slot. Pick one to apply it; the one applied
	 * can be renamed, made the default or removed (archived). A team view someone else made is read-only here.
	 */
	import { ConfirmDialog, Dropdown } from '#lib/components/ui/index.ts';
	import { Bookmark, Icon } from '#lib/icons/index.ts';
	import { createSavedViews } from '../service.svelte';
	import type { ViewSource } from '../source.ts';
	import { groupViews, keptText } from '../view-models';
	import SaveViewDialog from './SaveViewDialog.svelte';

	let { list, layout }: ViewSource = $props();

	const saved = createSavedViews(() => ({ list, layout }));
	const current = $derived(saved.current);
	let naming = $state<'save' | 'rename' | null>(null);
	let removing = $state(false);
	const kept = $derived(
		keptText(list.config, list.sort.spec.options.length, layout !== undefined, list.filters.filters)
	);
</script>

<Dropdown.Root>
	<Dropdown.Trigger variant="secondary" size="sm" data-testid="saved-views-menu">
		<Icon icon={Bookmark} size="xs" />
		{current ? current.name : 'Views'}
	</Dropdown.Trigger>
	<Dropdown.Menu align="end">
		<Dropdown.RadioGroup
			aria-label="Saved views"
			value={current?.id ?? ''}
			onValueChange={(id) => {
				const view = saved.views.find((v) => v.id === id);
				if (view) saved.apply(view);
			}}
		>
			{#each groupViews(saved.views) as group (group.label)}
				<Dropdown.Group>
					<Dropdown.GroupHeading>{group.label}</Dropdown.GroupHeading>
					{#each group.views as view (view.id)}
						<Dropdown.RadioItem value={view.id} closeOnSelect>
							{view.name}{view.is_default ? ' (default)' : ''}
						</Dropdown.RadioItem>
					{/each}
				</Dropdown.Group>
			{/each}
		</Dropdown.RadioGroup>
		{#if saved.views.length > 0}
			<Dropdown.Separator />
		{/if}
		<Dropdown.Item onSelect={() => (naming = 'save')}>Save current view</Dropdown.Item>
		{#if current}
			<Dropdown.Item onSelect={() => saved.toggleDefault()}>
				{current.is_default ? 'Stop using as default' : 'Use as default'}
			</Dropdown.Item>
			{#if current.mine}
				<Dropdown.Item onSelect={() => (naming = 'rename')}>Rename view</Dropdown.Item>
				<Dropdown.Item onSelect={() => (removing = true)}>Remove view</Dropdown.Item>
			{/if}
		{/if}
	</Dropdown.Menu>
</Dropdown.Root>

{#if naming}
	<SaveViewDialog
		open
		name={naming === 'rename' ? current?.name : undefined}
		{kept}
		onClose={() => (naming = null)}
		onSubmit={(name, visibility) =>
			naming === 'rename' ? saved.rename(name) : saved.save(name, visibility)}
	/>
{/if}

<ConfirmDialog
	bind:open={removing}
	title="Remove view"
	description="It leaves the menu. It is archived, not deleted."
	confirmLabel="Remove view"
	onConfirm={async () => {
		await saved.remove();
		removing = false;
	}}
/>
