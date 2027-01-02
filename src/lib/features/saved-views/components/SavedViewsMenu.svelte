<script lang="ts">
	/**
	 * SavedViewsMenu: a list's saved views, in `ListToolbar`'s `views` slot. Pick one to apply it; the one applied
	 * can be renamed, made the default or removed (archived). A team view someone else made is read-only here.
	 */
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { ConfirmDialog, Dropdown } from '#lib/components/ui/index.ts';
	import { Bookmark, Icon } from '#lib/icons/index.ts';
	import { createSavedViews } from '../service.svelte';
	import type { ViewSource } from '../saved-view-source.ts';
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

	const may = $derived({
		save: offers(session.capabilities, 'POST /v1/saved-views'),
		setDefault: offers(session.capabilities, 'PUT /v1/saved-view-defaults'),
		rename: offers(session.capabilities, 'PATCH /v1/saved-views/{viewId}'),
		remove: offers(session.capabilities, 'POST /v1/saved-views/{viewId}/archivals')
	});
</script>

<!-- with no view to apply and none to save there is no menu -->
{#if saved.views.length > 0 || may.save}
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
			{#if saved.views.length > 0 && (may.save || (current && may.setDefault))}
				<Dropdown.Separator />
			{/if}
			{#if may.save}
				<Dropdown.Item onSelect={() => (naming = 'save')}>Save current view</Dropdown.Item>
			{/if}
			{#if current}
				{#if may.setDefault}
					<Dropdown.Item onSelect={() => saved.toggleDefault()}>
						{current.is_default ? 'Stop using as default' : 'Use as default'}
					</Dropdown.Item>
				{/if}
				{#if current.mine}
					{#if may.rename && list.config.saved?.alerts}
						<Dropdown.Item onSelect={() => saved.toggleAlerts()}>
							{current.alerts ? 'Stop telling me about new matches' : 'Tell me about new matches'}
						</Dropdown.Item>
					{/if}
					{#if may.rename}
						<Dropdown.Item onSelect={() => (naming = 'rename')}>Rename view</Dropdown.Item>
					{/if}
					{#if may.remove}
						<Dropdown.Item onSelect={() => (removing = true)}>Remove view</Dropdown.Item>
					{/if}
				{/if}
			{/if}
		</Dropdown.Menu>
	</Dropdown.Root>
{/if}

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
