<script lang="ts">
	import { cn, type WithElementRef } from '#lib/utils/cn.ts';
	import { fieldSurface } from '#lib/components/ui/field/field-surface.ts';
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from 'svelte/elements';

	const inputClass =
		'h-10 px-4 py-2 text-base md:text-sm w-full min-w-0 file:h-6 file:text-sm file:font-medium file:inline-flex file:border-0 file:bg-transparent file:text-foreground';

	type InputType = Exclude<HTMLInputTypeAttribute, 'file'>;

	// `bare`: no field look of its own (no trough, no ring), for an input that sits inside a wrapper that draws the
	// field (TagInput's frame). The wrapper owns the material, so nothing has to be overridden with `!`.
	const bareClass = 'outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, 'type'> & { bare?: boolean } & (
				| { type: 'file'; files?: FileList | null }
				| { type?: InputType; files?: undefined }
			)
	>;

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		bare = false,
		class: className,
		'data-slot': dataSlot = 'input',
		...restProps
	}: Props = $props();
</script>

{#if type === 'file'}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(bare ? bareClass : fieldSurface, inputClass, className)}
		type="file"
		bind:files
		bind:value
		{...restProps}
	/>
{:else}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(bare ? bareClass : fieldSurface, inputClass, className)}
		{type}
		bind:value
		{...restProps}
	/>
{/if}
