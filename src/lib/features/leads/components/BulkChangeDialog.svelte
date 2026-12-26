<script
	lang="ts"
	generics="S extends AnyObjectSchema, TReq extends { lead_ids: readonly string[] }"
>
	/**
	 * The shell of the three bulk dialogs (stage, temperature, follow-up): a `FormDialog` over the ticked leads whose
	 * submit sends one request under the open dialog's command id and hands the result to the list.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import FormDialog from '#lib/components/form/FormDialog.svelte';
	import type {
		AnyObjectSchema,
		FormSurfaceProps
	} from '#lib/components/form/form-surface.svelte.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import type { z } from 'zod';
	import type { BulkChangeResult } from '../schemas';

	type Props = Omit<FormSurfaceProps<S, void>, 'onSubmit' | 'closeOnSuccess' | 'done' | 'open'> & {
		open: boolean;
		ids: readonly string[];
		/** the feature's bulk mutation: `mutateAsync({ req, commandId })` */
		mutation: {
			mutateAsync: (v: { req: TReq; commandId: string }) => Promise<BulkChangeResult>;
			reset: () => void;
		};
		/** the request for the ticked leads from the form's values */
		request: (values: z.output<S>, ids: readonly string[]) => TReq;
		onDone: (result: BulkChangeResult) => void;
	};
	let { open = $bindable(false), ids, mutation, request, onDone, ...form }: Props = $props();

	// svelte-ignore state_referenced_locally
	const submit = createCommandSubmit(mutation, () => open);
	useResetOnChange(() => open, mutation);
</script>

<FormDialog
	bind:open
	{...form}
	validateOn="blur"
	onSubmit={async (values) => {
		onDone(await submit({ req: request(values, ids) }));
	}}
/>
