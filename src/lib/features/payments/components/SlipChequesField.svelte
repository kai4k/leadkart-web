<script lang="ts">
	/**
	 * The cheques a deposit slip carries, as a checklist with a running total: the one picker of the slip's two forms
	 * (make a slip, change a draft). A slip is never empty, so the form shows what is missing under the list.
	 */
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import type { SlipPickerRow } from '../view-models';

	type Props = {
		rows: SlipPickerRow[];
		picked: string[];
		onPickedChange: (picked: string[]) => void;
		/** still reading the list */
		pending?: boolean;
		/** Go has more due cheques than the page the picker shows */
		more?: boolean;
		error?: string | null;
	};
	let { rows, picked, onPickedChange, pending = false, more = false, error }: Props = $props();

	const total = $derived(
		rows.filter((c) => picked.includes(c.id)).reduce((s, c) => s + c.amount_paise, 0)
	);
	const toggle = (id: string, on: boolean) =>
		onPickedChange(on ? [...picked, id] : picked.filter((p) => p !== id));
</script>

<fieldset class="stack stack-tight" data-testid="slip-cheques">
	<legend class="h6">Cheques to deposit</legend>
	{#each rows as c (c.id)}
		<label class="flex items-center gap-3">
			<Checkbox
				checked={picked.includes(c.id)}
				onCheckedChange={(on) => toggle(c.id, on === true)}
				aria-label={`Cheque ${c.number} of ${c.drawer_name}`}
			/>
			<span class="flex-1">
				<span class="block">{c.drawer_name} · {c.number}</span>
				<span class="text-muted-foreground text-meta">
					{c.drawee_bank} · dated {formatDate(c.cheque_date)}
				</span>
			</span>
			<span>{formatMoney(c.amount_paise)}</span>
		</label>
	{:else}
		<p class="text-muted-foreground text-sm">
			{pending ? 'Reading the cheques...' : 'No cheque is ready to deposit.'}
		</p>
	{/each}
	{#if more}
		<p class="text-muted-foreground text-meta" data-testid="slip-more">
			More cheques are ready than are listed here. Make this slip first; the rest go on the next
			one.
		</p>
	{/if}
	{#if picked.length > 0}
		<p class="text-meta" data-testid="slip-total">
			{picked.length}
			{picked.length === 1 ? 'cheque' : 'cheques'} · {formatMoney(total)}
		</p>
	{/if}
	{#if error}<Field.Error>{error}</Field.Error>{/if}
</fieldset>
