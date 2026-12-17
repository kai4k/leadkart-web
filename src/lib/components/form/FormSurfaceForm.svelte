<script lang="ts" generics="S extends AnyObjectSchema">
	import type { Snippet } from 'svelte';
	import FormOutcome from './FormOutcome.svelte';
	import type { Form } from '#lib/hooks/use-form.svelte.ts';
	import type { AnyObjectSchema } from './form-surface.svelte.ts';

	/**
	 * The `<form>` inside a FormSheet or FormDialog: the one banner (`FormOutcome`: a form-level failure, `role="alert"`, opaque)
	 * above the fields, which the caller renders from the form state. Not a public component: use FormSheet / FormDialog.
	 */
	let {
		form,
		formId,
		onsubmit,
		resetKey,
		fields
	}: {
		form: Form<S>;
		formId: string;
		onsubmit: (e: SubmitEvent) => void;
		/** Changes when the form is reset: the fields are rebuilt (typed date fields keep their own text otherwise). */
		resetKey: number;
		fields: Snippet<[Form<S>]>;
	} = $props();

	// `validateOn: 'blur'`: a field is re-checked when it is left (after the first submit attempt), and its message
	// goes the moment the text passes. One listener for every field, keyed by the `name` of the control or of the
	// group it is in: the fields of a line and the adder of a list have none of their own, the list's fieldset has one.
	const fieldName = (e: Event): string | null => {
		const el = e.target;
		return el instanceof HTMLElement ? (el.closest('[name]')?.getAttribute('name') ?? null) : null;
	};
	function onfocusout(e: FocusEvent) {
		const name = fieldName(e);
		if (name) form.validateField(name);
	}
	// Ctrl/Cmd+Enter saves from any field (config/shortcuts.ts, 'forms'), as the footer's submit button does
	let formEl = $state<HTMLFormElement | null>(null);
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented) return;
		e.preventDefault();
		formEl?.requestSubmit();
	}
	function oninput(e: Event) {
		const name = fieldName(e);
		if (name) form.clearIfValid(name);
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Ctrl/Cmd+Enter from any field of the form submits it) -->
<form
	bind:this={formEl}
	id={formId}
	class="stack stack-relaxed"
	{onsubmit}
	{onfocusout}
	{oninput}
	{onkeydown}
	novalidate
>
	<FormOutcome error={form.bannerError} />
	{#key resetKey}
		{@render fields(form)}
	{/key}
</form>
