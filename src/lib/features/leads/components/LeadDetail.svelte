<script lang="ts">
	/**
	 * One lead, in the detail pane: who and where, the stage stones (a person who may manage the lead presses a stone
	 * to move it), the owner and temperature, the facts Go holds, the records linked to it and the tabs of what has
	 * happened. The footer carries the lead's actions; the one primary is "Log call".
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { loadMissingFieldsTray } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ContactActions from '#lib/components/data/ContactActions.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { createCallReturn, createContactText } from '#lib/hooks/index.ts';
	import { telLink } from '#lib/utils/contact-links.ts';
	import { waMeLink } from '#lib/utils/whatsapp.ts';
	import { Select } from '#lib/components/form/index.ts';
	import {
		Badge,
		Button,
		ConfirmDialog,
		DescriptionList,
		Stepper,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { Edit, Icon, Phone, UserCheck } from '#lib/icons/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';

	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		changeStageMutation,
		changeTemperatureMutation,
		convertLeadMutation,
		leadDetailQuery,
		reopenLeadMutation
	} from '../queries';
	import { leadSettingsQuery } from '../settings/queries';
	import type { CrmLeadDto, LeadTemperature } from '../schemas';
	import {
		billingFacts,
		channelLabel,
		customFieldFacts,
		isTerminal,
		leadStateText,
		locationLabel,
		LOST_REASON_LABEL,
		profileLabels,
		stageStones,
		STAGE_LABEL,
		stageVariant,
		TEMPERATURE_LABEL,
		TEMPERATURES
	} from '../view-models';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import LeadActivity from './LeadActivity.svelte';

	// the lead's sheets and dialogs, each fetched when it is first opened (LazyComponent): not on the lead's first load
	const loadLeadFormSheet = () => import('./LeadFormSheet.svelte');
	const loadLogCallDialog = () => import('./LogCallDialog.svelte');
	const loadReassignDialog = () => import('./ReassignDialog.svelte');
	const loadReminderDialog = () => import('./ReminderDialog.svelte');
	const loadLoseDialog = () => import('./LoseDialog.svelte');
	// below the fold, and Leads is a key route: fetched after the lead shows
	const loadLeadDepth = () => import('./LeadRelatedRecords.svelte');

	let { id, credit }: { id: string; credit?: Snippet<[string]> } = $props();
	const uid = $props.id();

	const detail = leadDetailQuery(() => id);
	const settings = leadSettingsQuery();
	const owner = memberNamesQuery(() =>
		detail.data?.assignee_membership_id ? [detail.data.assignee_membership_id] : []
	);

	// a merged lead is closed for good: Go takes no change to it
	const canManage = $derived(
		detail.data?.stage !== 'merged' && session.canAny(...ACTION.leadManage)
	);
	const canAssign = $derived(session.canAny(...ACTION.leadAssign));
	const canSeeOrders = $derived(session.canAny(P.ordersOrdersRead));
	const canSeeQuotations = $derived(session.canAny(P.ordersQuotationsRead));

	const stage = changeStageMutation();
	const temperature = changeTemperatureMutation();
	const convert = convertLeadMutation();
	const reopen = reopenLeadMutation();

	let logCall = $state(false);
	// after a call link is tapped and the person is back, the pane offers to log it (once)
	let offerLog = $state(false);
	const callReturn = createCallReturn(() => (offerLog = true));
	$effect(() => () => callReturn.dispose());
	const contactText = createContactText();
	// a lead with a follow-up pending is nudged, a lead without one is greeted
	const chatText = (lead: { contact_name: string; next_follow_up_at?: string }) =>
		lead.next_follow_up_at
			? contactText.followUp(lead.contact_name)
			: contactText.greeting(lead.contact_name);
	// the record's keys (DetailPane): the same actions as its Edit and Log call buttons, under the same rules
	const recordKeys = (lead: {
		stage: Parameters<typeof isTerminal>[0];
		contact_name: string;
		next_follow_up_at?: string;
		phone_e164?: string | null;
	}) => ({
		...(telLink(lead.phone_e164)
			? {
					c: () => {
						callReturn.called();
						window.location.href = telLink(lead.phone_e164) ?? '';
					},
					w: () =>
						window.open(waMeLink(chatText(lead), lead.phone_e164), '_blank', 'noopener,noreferrer')
				}
			: {}),
		...(canManage ? { e: () => (edit = true) } : {}),
		...(canManage && !isTerminal(lead.stage) && lead.phone_e164
			? { l: () => (logCall = true) }
			: {})
	});
	let reminder = $state(false);
	let reassign = $state(false);
	let edit = $state(false);
	let losing = $state(false);
	let converting = $state(false);

	/**
	 * A stone pressed: an open stage moves the lead, the last stone wins it (after a confirmation). A press while a
	 * stage change is still in flight is ignored (a second POST would be a 409); the stones stay buttons so focus stays.
	 */
	function pick(lead: CrmLeadDto, key: string) {
		if (stage.isPending) return;
		if (key === 'converted') converting = true;
		else if ((lead.next_stages as string[]).includes(key))
			stage.mutate({ id: lead.id, req: { new_stage: key as 'new' } });
	}

	function facts(lead: CrmLeadDto): DescriptionItem[] {
		const yes = (v: boolean) => (v ? 'Yes' : 'No');
		const profile = profileLabels(lead);
		return [
			{ label: 'Mobile', value: phoneLabel(lead.phone_e164) },
			{ label: 'Place', value: locationLabel(lead) },
			{ label: 'District', value: lead.district },
			// a quotation's GST is worked out from the state: a lead without one says so (GOR-I1)
			{ label: 'GST state', value: leadStateText(lead) },
			{ label: 'Business', value: profile.business },
			{ label: 'Medicine system', value: profile.medicineSystem },
			{ label: 'Expected order', value: profile.orderValue },
			{ label: 'Wants to buy', value: profile.buyTimeline },
			{ label: 'Drug licence', value: yes(lead.has_drug_licence) },
			{ label: 'GST', value: lead.has_gst ? (lead.gst_verified ? 'Yes, verified' : 'Yes') : 'No' },
			{ label: 'Products', value: lead.product_ranges?.join(', ') },
			{ label: 'Dosage forms', value: lead.dosage_forms?.join(', ') },
			{ label: 'Channel', value: channelLabel(lead.channel) },
			{ label: 'Campaign', value: lead.campaign },
			{ label: 'Tags', value: lead.tags?.join(', ') },
			...customFieldFacts(lead, settings.data?.custom_fields ?? []),
			{ label: 'Added', value: formatDateTime(lead.created_at) },
			...(lead.converted_at ? [{ label: 'Won', value: formatDateTime(lead.converted_at) }] : []),
			...(lead.lost_at
				? [
						{ label: 'Lost', value: formatDateTime(lead.lost_at) },
						{
							label: 'Lost reason',
							value: lead.lost_reason_code && LOST_REASON_LABEL[lead.lost_reason_code]
						},
						{ label: 'Why', value: lead.lost_reason, span: 2 as const, multiline: true }
					]
				: [])
		];
	}

	function related(lead: CrmLeadDto) {
		const q = `?customer_lead_id=${encodeURIComponent(lead.id)}`;
		return [
			...(canSeeOrders
				? [
						{
							href: `${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' })}${q}`,
							label: `Orders of ${lead.contact_name}`,
							app: 'orders' as const
						}
					]
				: []),
			...(canSeeQuotations
				? [
						{
							href: `${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'quotations' })}${q}`,
							label: `Quotations of ${lead.contact_name}`,
							app: 'orders' as const
						}
					]
				: [])
		];
	}
</script>

<QueryState query={detail} noun="lead" notFound="This lead is no longer available to you.">
	{#snippet children(lead)}
		{@const stones = stageStones(lead.stage)}
		<DetailPane
			testId="lead-detail"
			footer={canManage && lead.stage !== 'converted' ? leadActions : undefined}
			keys={recordKeys(lead)}
		>
			{#snippet title()}<span data-testid="lead-name">{lead.contact_name}</span>{/snippet}
			{#snippet meta()}
				<p>
					{[phoneLabel(lead.phone_e164), locationLabel(lead)].filter(Boolean).join(' · ')}
				</p>
			{/snippet}
			{#snippet badge()}
				<Badge variant={stageVariant(lead.stage)}>{STAGE_LABEL[lead.stage]}</Badge>
				<ContactActions
					size="md"
					phone={lead.phone_e164}
					name={lead.contact_name}
					whatsappText={chatText(lead)}
					onCall={() => callReturn.called()}
				/>
				{#if canManage}
					<Button variant="ghost" size="sm" onclick={() => (edit = true)}>
						<Icon icon={Edit} size="xs" /> Edit
					</Button>
				{/if}
			{/snippet}

			{#if offerLog && canManage && !isTerminal(lead.stage) && lead.phone_e164}
				<div class="flex flex-wrap items-center gap-2" role="status" data-testid="log-call-offer">
					<Button
						variant="secondary"
						size="sm"
						onclick={() => {
							offerLog = false;
							logCall = true;
						}}
					>
						<Icon icon={Phone} size="xs" />
						{$_('contact.logCall')}
					</Button>
					<Button variant="ghost" size="sm" onclick={() => (offerLog = false)}>Not now</Button>
				</div>
			{/if}

			<Stepper.Root
				variant="stones"
				ariaLabel="Lead stage"
				onselect={canManage && !isTerminal(lead.stage) ? (key) => pick(lead, key) : undefined}
			>
				{#each stones as stone, i (stone.key)}
					<Stepper.Step
						index={i + 1}
						label={stone.label}
						state={stone.state}
						stepKey={stone.key}
						last={i === stones.length - 1}
					/>
				{/each}
			</Stepper.Root>

			<div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
				<div class="flex items-end gap-2">
					<div class="min-w-0 flex-1">
						<p class="caption text-muted-foreground">Owner</p>
						<p class="truncate text-sm font-medium" data-testid="lead-owner">
							{lead.assignee_membership_id
								? attributionName(owner.data ?? new Map(), lead.assignee_membership_id)
								: 'Unassigned'}
						</p>
					</div>
					{#if canAssign}
						<Button variant="secondary" size="sm" onclick={() => (reassign = true)}>
							<Icon icon={UserCheck} size="xs" />
							{lead.assignee_membership_id ? 'Reassign' : 'Assign'}
						</Button>
					{/if}
				</div>
				{#if canManage && !isTerminal(lead.stage)}
					<Select
						label="Temperature"
						value={lead.temperature}
						options={TEMPERATURES.map((t) => ({ value: t, label: TEMPERATURE_LABEL[t] }))}
						disabled={temperature.isPending}
						onchange={(e) =>
							temperature.mutate({
								id: lead.id,
								temperature: e.currentTarget.value as LeadTemperature
							})}
					/>
				{:else}
					<div>
						<p class="caption text-muted-foreground">Temperature</p>
						<p class="text-sm font-medium">{TEMPERATURE_LABEL[lead.temperature]}</p>
					</div>
				{/if}
			</div>

			{#if lead.missing_fields.length > 0}
				<!-- what an import left out, fetched only for a lead with a gap (Leads is a key route: the tray is off its
					critical path). A prospect's gaps are a note: they need attention once it is a customer that is quoted and
					billed -->
				<LazyComponent
					load={loadMissingFieldsTray}
					props={{ kind: 'customer', gaps: lead.missing_fields, quiet: lead.stage !== 'converted' }}
				/>
			{/if}
			<DescriptionList items={facts(lead)} />
			{@const billing = billingFacts(lead)}
			{#if billing.length > 0}
				<section class="stack stack-tight" aria-labelledby="{uid}-billing">
					<h3 class="h6" id="{uid}-billing">Billing details</h3>
					<DescriptionList items={billing} />
				</section>
			{/if}
			<LazyComponent load={loadLeadDepth} props={{ lead, canManage }} />
			{@render credit?.(lead.id)}
			<LinkedRecords label="Related records" items={related(lead)} />

			<LeadActivity
				leadId={lead.id}
				{canManage}
				canRemind={canManage && lead.stage !== 'lost'}
				canLogCall={canManage && !isTerminal(lead.stage) && Boolean(lead.phone_e164)}
				onLogCall={() => (logCall = true)}
				onSetReminder={() => (reminder = true)}
			/>
		</DetailPane>

		{#snippet leadActions()}
			{#if lead.stage === 'lost'}
				<Button
					variant="secondary"
					loading={reopen.isPending}
					onclick={() => reopen.mutate({ id: lead.id })}
				>
					Reopen
				</Button>
			{:else}
				{#if !lead.phone_e164}
					<p id="{uid}-no-phone" class="caption text-muted-foreground">
						Add a mobile to call or WhatsApp.
					</p>
				{/if}
				<Button variant="ghost" onclick={() => (losing = true)}>Mark lost</Button>
				<Button
					onclick={() => (logCall = true)}
					disabled={!lead.phone_e164}
					aria-describedby={lead.phone_e164 ? undefined : `${uid}-no-phone`}
				>
					<Icon icon={Phone} size="sm" /> Log call
				</Button>
			{/if}
		{/snippet}

		<LazyComponent
			load={loadLogCallDialog}
			when={logCall}
			onerror={() => (logCall = false)}
			props={{ leadId: lead.id, open: logCall, onOpenChange: (o: boolean) => (logCall = o) }}
		/>
		<LazyComponent
			load={loadReminderDialog}
			when={reminder}
			onerror={() => (reminder = false)}
			props={{ leadId: lead.id, open: reminder, onOpenChange: (o: boolean) => (reminder = o) }}
		/>
		<LazyComponent
			load={loadReassignDialog}
			when={reassign}
			onerror={() => (reassign = false)}
			props={{ leadId: lead.id, open: reassign, onOpenChange: (o: boolean) => (reassign = o) }}
		/>
		<LazyComponent
			load={loadLeadFormSheet}
			when={edit}
			onerror={() => (edit = false)}
			props={{ lead, open: edit, onOpenChange: (o: boolean) => (edit = o) }}
		/>
		<LazyComponent
			load={loadLoseDialog}
			when={losing}
			onerror={() => (losing = false)}
			props={{
				leadId: lead.id,
				name: lead.contact_name,
				open: losing,
				onOpenChange: (o: boolean) => (losing = o)
			}}
		/>
		<ConfirmDialog
			bind:open={converting}
			title="Convert {lead.contact_name}"
			description="The lead is won. Quote it from Orders next."
			confirmLabel="Convert"
			loading={convert.isPending}
			onConfirm={async () => {
				await convert.mutateAsync({ id: lead.id });
				converting = false;
			}}
		/>
	{/snippet}
</QueryState>
