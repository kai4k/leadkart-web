<script lang="ts">
	/**
	 * SavedViewsMenu: a list's views in `ListToolbar`'s `views` slot (W3 lists spec §5). One menu: the app's presets
	 * (`createSavedViews`), then the caller's own views, then the team's. Picking a view puts its filters, sort and
	 * layout back on the list (one replace navigation). The view in use can be updated with the list as it is now,
	 * shared with the team, made the caller's default or archived (never deleted), by its creator only: a team view
	 * of another is read-only (it can still be the caller's default). Save view names the list as it is now.
	 */
	import { _ } from 'svelte-i18n';
	import { session } from '#lib/features/auth/index.ts';
	import type { SavedViews } from '#lib/hooks/use-saved-views.svelte.ts';
	import type { UrlFiltersBase } from '#lib/hooks/use-url-filters.svelte.ts';
	import { Dropdown } from '#lib/components/ui/index.ts';
	import { Bookmark, Icon } from '#lib/icons/index.ts';
	import { createSavedViewMutations, savedViewsQuery } from '../queries.ts';
	import type { SaveViewForm } from '../schemas.ts';
	import {
		applySavedView,
		listSnapshot,
		savedPageKeys,
		useDefaultSavedView,
		type AnyListState,
		type SavedViewLayout
	} from '../service.svelte.ts';
	import { savedViewGroups, toSavedPayload, type SavedViewRow } from '../view-models.ts';
	import SaveViewDialog from './SaveViewDialog.svelte';

	type Props = {
		/** the list's state (`createListState`) */
		list: AnyListState;
		/** the app's preset views, first in the menu */
		presets?: SavedViews<UrlFiltersBase>;
		/** the list's layout switch, when it has one: a view keeps it */
		layout?: SavedViewLayout;
	};
	let { list, presets, layout }: Props = $props();

	const views = savedViewsQuery(() => list.config.key);
	const writes = createSavedViewMutations(() => list.config.key);
	useDefaultSavedView(
		() => list,
		() => views.data,
		() => layout
	);

	const groups = $derived(savedViewGroups(views.data ?? [], session.principal?.membershipId ?? ''));
	let activeId = $state<string | null>(null);
	const active = $derived([...groups.mine, ...groups.team].find((v) => v.id === activeId) ?? null);
	const presetLabel = $derived(
		presets?.views.find((v) => v.id === presets.activeId)?.label ?? null
	);
	let saving = $state(false);

	const payloadNow = () => toSavedPayload(listSnapshot(list, layout), savedPageKeys(list));

	function open(view: SavedViewRow) {
		activeId = view.id;
		applySavedView(list, view.payload, layout);
	}

	function openPreset(id: string) {
		activeId = null;
		presets?.activate(id);
	}

	async function save(values: SaveViewForm) {
		const made = await writes.create.mutateAsync({
			list_key: list.config.key,
			name: values.name,
			visibility: values.visibility,
			payload: payloadNow()
		});
		activeId = made?.id ?? null;
	}
</script>

<Dropdown.Root>
	<Dropdown.Trigger variant="secondary" size="sm" data-testid="saved-views-menu">
		<Icon icon={Bookmark} />
		{active?.name ?? presetLabel ?? $_('list.views')}
	</Dropdown.Trigger>
	<Dropdown.Menu align="start" class="w-64" aria-label={$_('list.views')}>
		{#if presets && presets.views.length > 0}
			<Dropdown.Group>
				<Dropdown.GroupHeading>{$_('list.presets')}</Dropdown.GroupHeading>
				{#each presets.views as preset (preset.id)}
					<Dropdown.Item onSelect={() => openPreset(preset.id)}>{preset.label}</Dropdown.Item>
				{/each}
			</Dropdown.Group>
		{/if}
		{#each [{ heading: $_('list.myViews'), rows: groups.mine }, { heading: $_('list.teamViews'), rows: groups.team }] as group (group.heading)}
			{#if group.rows.length > 0}
				<Dropdown.Group>
					<Dropdown.GroupHeading>{group.heading}</Dropdown.GroupHeading>
					{#each group.rows as view (view.id)}
						<Dropdown.Item onSelect={() => open(view)}>
							<span class="min-w-0 flex-1 truncate">{view.name}</span>
							{#if view.isDefault}<span class="caption text-muted-foreground">
									{$_('list.default')}
								</span>{/if}
						</Dropdown.Item>
					{/each}
				</Dropdown.Group>
			{/if}
		{/each}
		<Dropdown.Separator />
		<Dropdown.Item onSelect={() => (saving = true)}>
			{active ? $_('list.saveAsNew') : $_('list.saveView')}
		</Dropdown.Item>
		{#if active}
			{#if active.editable}
				<Dropdown.Item
					onSelect={() => writes.update.mutate({ id: active.id, body: { payload: payloadNow() } })}
				>
					{$_('list.updateView')}
				</Dropdown.Item>
				{#if active.visibility === 'private'}
					<Dropdown.Item
						onSelect={() => writes.update.mutate({ id: active.id, body: { visibility: 'team' } })}
					>
						{$_('list.shareWithTeam')}
					</Dropdown.Item>
				{/if}
			{/if}
			{#if !active.isDefault}
				<Dropdown.Item onSelect={() => writes.makeDefault.mutate(active.id)}>
					{$_('list.makeDefault')}
				</Dropdown.Item>
			{/if}
			{#if active.editable}
				<Dropdown.Item
					onSelect={() => {
						writes.archive.mutate(active.id);
						activeId = null;
					}}
				>
					{$_('list.archiveView')}
				</Dropdown.Item>
			{/if}
		{/if}
	</Dropdown.Menu>
</Dropdown.Root>

<SaveViewDialog bind:open={saving} onOpenChange={(o) => (saving = o)} onSave={save} />
