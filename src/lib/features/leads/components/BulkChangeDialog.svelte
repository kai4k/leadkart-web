<script
	lang="ts"
	generics="S extends AnyObjectSchema, TReq extends { lead_ids: readonly string[] }"
>
	/**
	 * The shell of the three bulk dialogs (stage, temperature, follow-up): a `FormDialog` over the ticked leads whose
	 * submit sends one request under its command id and hands the result to the list. The command ids live with the
	 * list (not here): a dialog that is closed and opened again with the same request sends the same command.
	 */
	import FormDialog from '#lib/components/form/FormDialog.svelte';
	import type {
		AnyObjectSchema,
		FormSurfaceProps
	} from '#lib/components/form/form-surface.svelte.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import type { CommandIds } from '#lib/utils/command-ids.ts';
	import type { z } from 'zod';
	import type { BulkChangeResult } from '../schemas';

	type Props = Omit<FormSurfaceProps<S, void>, 'onSubmit' | 'closeOnSuccess' | 'done' | 'open'> & {
		open: boolean;
		ids: readonly string[];
		commandIds: CommandIds;
		/** the feature's bulk mutation: `mutateAsync({ req, commandIds })` */
		mutation: {
			mutateAsync: (v: { req: TReq; commandIds: CommandIds }) => Promise<BulkChangeResult>;
			reset: () => void;
		};
		/** the request for the ticked leads from the form's values */
		request: (values: z.output<S>, ids: readonly string[]) => TReq;
		onDone: (result: BulkChangeResult) => void;
	};
	let {
		open = $bindable(false),
		ids,
		commandIds,
		mutation,
		request,
		onDone,
		...form
	}: Props = $props();

	useResetOnChange(() => open, mutation);
</script>

<FormDialog
	bind:open
	{...form}
	validateOn="blur"
	onSubmit={async (values) => {
		onDone(await mutation.mutateAsync({ req: request(values, ids), commandIds }));
	}}
/>
