<script lang="ts">
	/**
	 * The three steps of a cheque that need something typed: the bank's return memo (a bounce), handing it back to the
	 * drawer, and the Section 138 demand notice. One dialog, three small forms; Go has the last word on each (a stale
	 * screen is a 409 the dialog reads).
	 */
	import {
		DatePicker,
		FormDialog,
		NumberInput,
		Select,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { bounceChequeMutation, noticeChequeMutation, returnChequeMutation } from '../queries';
	import { bounceFormSchema, noticeFormSchema, returnFormSchema } from '../schemas';
	import { returnReasonOptions } from '../view-models';

	type Props = {
		chequeId: string;
		kind: 'bounce' | 'return' | 'notice' | null;
		onClose: () => void;
	};
	let { chequeId, kind, onClose }: Props = $props();

	const bounce = bounceChequeMutation();
	const handBack = returnChequeMutation();
	const notice = noticeChequeMutation();
	useResetOnChange(() => kind, bounce, handBack, notice);
	const close = (o: boolean) => {
		if (!o) onClose();
	};
	const reasons = returnReasonOptions();
</script>

<FormDialog
	open={kind === 'bounce'}
	onOpenChange={close}
	title="Record the bounce"
	description="What the bank's return memo says. If the reason is a Section 138 one, the notice clock starts from the memo date."
	submitLabel="Record bounce"
	schema={bounceFormSchema}
	initial={() => ({
		reason: 'insufficient_funds' as const,
		memo_received_on: '',
		bank_charge_rupees: 0
	})}
	onSubmit={async (v) => {
		await bounce.mutateAsync({
			id: chequeId,
			req: {
				reason: v.reason,
				memo_received_on: v.memo_received_on || undefined,
				bank_charge_paise: rupeesToPaise(v.bank_charge_rupees ?? 0)
			}
		});
	}}
	formId="cheque-bounce-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Reason on the memo"
			name="reason"
			bind:value={form.values.reason as string}
			options={reasons}
			required
			error={form.errors.reason}
		/>
		<DatePicker
			label="Memo received on (blank is today)"
			valueString={form.values.memo_received_on ?? ''}
			onValueStringChange={(v) => (form.values.memo_received_on = v)}
			error={form.errors.memo_received_on}
		/>
		<NumberInput
			label="Bank's charge"
			name="bank_charge_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.bank_charge_rupees || null,
				(v) => (form.values.bank_charge_rupees = v ?? 0)
			}
			error={form.errors.bank_charge_rupees}
		/>
	{/snippet}
</FormDialog>

<FormDialog
	open={kind === 'return'}
	onOpenChange={close}
	title="Hand the cheque back"
	description="The cheque goes back to the customer. Nothing is deleted; the number is free to be used again."
	submitLabel="Hand back"
	schema={returnFormSchema}
	initial={() => ({ reason: '' })}
	onSubmit={async (v) => {
		await handBack.mutateAsync({ id: chequeId, req: { reason: v.reason } });
	}}
	formId="cheque-return-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextareaField
			label="Why"
			name="reason"
			required
			maxlength={300}
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>

<FormDialog
	open={kind === 'notice'}
	onOpenChange={close}
	title="Record the demand notice"
	description="The day the Section 138 notice was sent, and the day it was served on the drawer. The drawer has 15 days from service to pay."
	submitLabel="Record notice"
	schema={noticeFormSchema}
	initial={() => ({ sent_on: '', served_on: '' })}
	onSubmit={async (v) => {
		await notice.mutateAsync({
			id: chequeId,
			req: { sent_on: v.sent_on, served_on: v.served_on || undefined }
		});
	}}
	formId="cheque-notice-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="Sent on"
			required
			valueString={form.values.sent_on ?? ''}
			onValueStringChange={(v) => (form.values.sent_on = v)}
			error={form.errors.sent_on}
		/>
		<DatePicker
			label="Served on (when known)"
			valueString={form.values.served_on ?? ''}
			onValueStringChange={(v) => (form.values.served_on = v)}
			error={form.errors.served_on}
		/>
	{/snippet}
</FormDialog>
