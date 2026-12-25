<script lang="ts">
	/** Write a member's review of a month, or change one not yet acknowledged. Saving does not share it. */
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createReviewMutation, editReviewMutation } from '../queries';
	import { reviewFormSchema, type Review } from '../schemas';
	import { RATINGS } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The review being changed; absent when starting one for `member` in `month`. */
		review?: Review;
		member?: string;
		month?: string;
		onCreated?: (id: string) => void;
	};
	let { open, onOpenChange, review, member = '', month = '', onCreated }: Props = $props();

	const create = createReviewMutation();
	const edit = editReviewMutation();
	useResetOnChange(() => open, create, edit);

	const TEXTS = [
		['strengths', 'Strengths'],
		['improvements', 'To improve'],
		['goals', 'Goals for next month'],
		['manager_note', 'Private note (the member never sees it)']
	] as const;
</script>

<FormDialog
	{open}
	{onOpenChange}
	title={review ? 'Edit review' : 'Write review'}
	submitLabel="Save"
	schema={reviewFormSchema}
	initial={() => ({
		rating: review?.rating ? String(review.rating) : '',
		strengths: review?.strengths ?? '',
		improvements: review?.improvements ?? '',
		goals: review?.goals ?? '',
		manager_note: review?.manager_note ?? ''
	})}
	onSubmit={async (values) => {
		if (review) await edit.mutateAsync({ id: review.id, form: values });
		else onCreated?.((await create.mutateAsync({ member, month, form: values })).id);
	}}
	formId="review-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Rating"
			name="rating"
			bind:value={() => form.values.rating ?? '', (v) => (form.values.rating = v)}
			options={[{ value: '', label: 'Not rated' }, ...RATINGS]}
			error={form.errors.rating}
		/>
		{#each TEXTS as [name, label] (name)}
			<TextareaField
				{label}
				{name}
				maxlength={4000}
				bind:value={() => form.values[name] ?? '', (v) => (form.values[name] = v)}
				error={form.errors[name]}
			/>
		{/each}
	{/snippet}
</FormDialog>
