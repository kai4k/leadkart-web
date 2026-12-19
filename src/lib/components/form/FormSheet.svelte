<script lang="ts" generics="S extends AnyObjectSchema, R = void">
	import { _ } from 'svelte-i18n';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import ActionFooter from './ActionFooter.svelte';
	import FormSurfaceForm from './FormSurfaceForm.svelte';
	import {
		createFormSurface,
		type AnyObjectSchema,
		type FormSurfaceProps
	} from './form-surface.svelte.ts';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';

	/**
	 * FormSheet: a form in a side sheet (the create / edit / assign pattern). The sheet is the
	 * `material-milk`; header and footer are separated by opaque `border-border` hairlines and add no surface
	 * of their own (no glass on glass). The form resets from `initial()` on every open, the sheet refuses to
	 * close while the save is in flight (`busy`), one banner shows a form-level failure, field errors show on
	 * their fields (the first invalid one gets focus), and leaving the page with unsaved input asks first.
	 * The submit button is in the footer and points at the form by `formId`.
	 */
	let {
		open = $bindable(false),
		onOpenChange,
		title,
		description,
		submitLabel,
		submitVariant = 'primary',
		schema,
		initial,
		onSubmit,
		fields,
		formId,
		size = 'md',
		guardLeave = true,
		closeOnSuccess = true,
		validateOn,
		errorLines,
		says,
		done,
		side = 'right'
	}: FormSurfaceProps<S, R> & {
		/** `'bottom'`: the sheet rises from the foot of the screen (a phone's form over its bulk bar). */
		side?: 'right' | 'bottom';
	} = $props();

	// Mod Enter saves (FormSurfaceForm), Escape closes: the keys of a page with a form open
	useShortcuts(() => (open ? ['form-save', 'form-close'] : []));
	const surface = createFormSurface<S, R>(() => ({
		open,
		onOpenChange,
		schema,
		initial,
		onSubmit,
		guardLeave,
		closeOnSuccess,
		validateOn,
		errorLines,
		says
	}));
	const form = $derived(surface.form);
</script>

<Sheet.Root
	bind:open
	busy={form.isSubmitting}
	hold={surface.holdsClose}
	onHeld={surface.ask}
	{onOpenChange}
>
	<Sheet.Content {size} {side} class={side === 'bottom' ? 'max-h-[90dvh]' : undefined}>
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>{title}</Sheet.Title>
			{#if description}<Sheet.Description>{description}</Sheet.Description>{/if}
		</Sheet.Header>
		<Sheet.Body>
			{#if done && surface.result}
				{@render done(surface.result.value, { again: surface.again })}
			{:else}
				<FormSurfaceForm
					{form}
					{formId}
					onsubmit={surface.submit}
					resetKey={surface.resetKey}
					{fields}
				/>
			{/if}
		</Sheet.Body>
		{#if !(done && surface.result)}
			<Sheet.Footer class="border-border flex-row justify-end border-t">
				<ActionFooter stack="none">
					<Sheet.Close>
						{#snippet child({ props })}
							<Button {...props} variant="secondary" disabled={form.isSubmitting}>
								{$_('common.cancel')}
							</Button>
						{/snippet}
					</Sheet.Close>
					<Button type="submit" form={formId} variant={submitVariant} loading={form.isSubmitting}>
						{submitLabel}
					</Button>
				</ActionFooter>
			</Sheet.Footer>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<!-- unsaved input: every way out asks first (an alert dialog, opaque over the sheet); "Keep editing" has focus -->
<ConfirmDialog
	bind:open={() => surface.asking, (v) => (v ? surface.ask() : surface.keepEditing())}
	title={$_('form.discard.title')}
	description={$_('form.discard.description')}
	cancelLabel={$_('form.discard.keep')}
	confirmLabel={$_('form.discard.confirm')}
	variant="danger"
	onConfirm={() => {
		surface.discard();
		open = false;
	}}
/>
