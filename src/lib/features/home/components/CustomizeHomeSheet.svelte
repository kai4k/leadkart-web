<script lang="ts">
	/**
	 * Customize Home: which cards the member sees, in which of the four columns and in what order. The world is not a
	 * card here. A card the role may not see has no row, but keeps its place in what is saved.
	 */
	import { _ } from 'svelte-i18n';
	import { Select } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { ChangedElsewhere } from '#lib/components/feedback/index.ts';
	import { Button, ConfirmDialog, Sheet } from '#lib/components/ui/index.ts';
	import { createDraft } from '#lib/hooks/use-draft.svelte.ts';
	import { ArrowDown, ArrowUp, Icon } from '#lib/icons/index.ts';
	import { arrangement, MAX_LANES, type WebCardKey } from '../home-layout.ts';
	import { addCard, moveCard, moveToLane, setHidden } from '../layout-edit.ts';
	import { resetHomeLayoutMutation, saveHomeLayoutMutation } from '../queries.ts';
	import type { HomeSummary } from '../schemas.ts';

	type Props = {
		summary: HomeSummary;
		webCards: ReadonlySet<WebCardKey>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { summary, webCards, open, onOpenChange }: Props = $props();

	const draft = createDraft(() => arrangement(summary.kind, summary.layout));
	const save = saveHomeLayoutMutation();
	const reset = resetHomeLayoutMutation();
	let confirming = $state(false);

	const offered = $derived(
		new Set<string>([...Object.keys(summary.widgets), ...webCards, ...summary.addable])
	);
	const hasRow = (key: string) =>
		key !== 'campus' && (offered.has(key) || draft.value.hidden.includes(key));
	const lanes = $derived(draft.value.lanes.map((lane) => lane.filter(hasRow)));
	const addable = $derived(
		summary.addable.filter((key) => !draft.value.lanes.flat().includes(key))
	);
	const laneOptions = $derived(
		Array.from({ length: MAX_LANES }, (_unused, i) => ({
			value: String(i),
			label: $_('home.customize.column', { values: { n: i + 1 } })
		}))
	);

	function close() {
		draft.reset();
		onOpenChange(false);
	}

	function submit() {
		if (!summary.layout) return;
		save.mutate(
			{ kind: summary.kind, body: { ...draft.value, version: summary.layout.version } },
			{ onSuccess: close }
		);
	}

	function restore() {
		reset.mutate(
			{ kind: summary.kind },
			{
				onSuccess: () => {
					confirming = false;
					close();
				}
			}
		);
	}
</script>

<Sheet.Root bind:open={() => open, (next) => (next ? onOpenChange(true) : close())}>
	<Sheet.Content size="md">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>{$_('home.customize.title')}</Sheet.Title>
		</Sheet.Header>
		<Sheet.Body>
			<!-- locked while it saves: the sheet closes on the answer -->
			<fieldset disabled={save.isPending} class="stack m-0 min-w-0 border-0 p-0">
				{#if draft.changedElsewhere}
					<ChangedElsewhere noun={$_('home.customize.noun')} onReload={draft.reset} />
				{/if}
				{#each lanes as lane, i (i)}
					{#if lane.length > 0}
						<section class="stack stack-tight">
							<h3 class="overline">{laneOptions[i].label}</h3>
							<ul class="stack stack-tight">
								{#each lane as key, row (key)}
									{@const name = $_(`home.cards.${key}`)}
									<li class="flex flex-wrap items-center gap-2" data-testid="customize-{key}">
										<Switch
											class="me-auto w-auto"
											label={name}
											checked={!draft.value.hidden.includes(key)}
											onCheckedChange={(on) => (draft.value = setHidden(draft.value, key, !on))}
										/>
										<Button
											variant="ghost"
											size="icon"
											aria-label={$_('home.customize.up', { values: { card: name } })}
											disabled={row === 0}
											onclick={() => (draft.value = moveCard(draft.value, key, -1, hasRow))}
										>
											<Icon icon={ArrowUp} />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											aria-label={$_('home.customize.down', { values: { card: name } })}
											disabled={row === lane.length - 1}
											onclick={() => (draft.value = moveCard(draft.value, key, 1, hasRow))}
										>
											<Icon icon={ArrowDown} />
										</Button>
										<Select
											label={$_('home.customize.columnOf', { values: { card: name } })}
											srLabel
											class="w-auto"
											options={laneOptions}
											value={String(i)}
											onchange={(e) =>
												(draft.value = moveToLane(draft.value, key, Number(e.currentTarget.value)))}
										/>
									</li>
								{/each}
							</ul>
						</section>
					{/if}
				{/each}
				{#if addable.length > 0}
					<section class="stack stack-tight">
						<h3 class="overline">{$_('home.customize.add')}</h3>
						<div class="flex flex-wrap gap-2">
							{#each addable as key (key)}
								<Button
									variant="secondary"
									size="sm"
									onclick={() => (draft.value = addCard(draft.value, key))}
								>
									{$_(`home.cards.${key}`)}
								</Button>
							{/each}
						</div>
					</section>
				{/if}
			</fieldset>
		</Sheet.Body>
		<Sheet.Footer>
			<Button variant="ghost" onclick={() => (confirming = true)}>
				{$_('home.customize.reset')}
			</Button>
			<Button onclick={submit} disabled={!draft.dirty || save.isPending}>
				{$_('common.save')}
			</Button>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>

<ConfirmDialog
	bind:open={confirming}
	title={$_('home.customize.resetTitle')}
	description={$_('home.customize.resetBody')}
	confirmLabel={$_('home.customize.reset')}
	loading={reset.isPending}
	onConfirm={restore}
/>
