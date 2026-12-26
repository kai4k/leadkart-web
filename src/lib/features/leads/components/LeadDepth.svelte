<script lang="ts">
	/**
	 * The CRM depth of one lead: an undone or merged conversion, likely duplicates, the other people of the business
	 * and its drug licences.
	 */
	import { resolve } from '$app/paths';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import ContactActions from '#lib/components/data/ContactActions.svelte';
	import { Alert, Badge, Button, ConfirmDialog } from '#lib/components/ui/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import {
		deactivateLeadContactMutation,
		leadContactsQuery,
		leadDetailQuery,
		leadDuplicatesQuery,
		leadLicencesQuery,
		undoConversionMutation
	} from '../queries';
	import type { CrmLeadDto, DuplicateLead, LeadContact, LeadLicence } from '../schemas';
	import {
		canUndoConversion,
		DUPLICATE_REASON_LABEL,
		licenceState,
		STAGE_LABEL,
		UNDO_FAILED_TEXT
	} from '../view-models';

	const loadContactSheet = () => import('./ContactSheet.svelte');
	const loadLicenceSheet = () => import('./LicenceSheet.svelte');
	const loadMergeDialog = () => import('./MergeDialog.svelte');

	let { lead, canManage }: { lead: CrmLeadDto; canManage: boolean } = $props();
	const uid = $props.id();

	const contacts = leadContactsQuery(() => lead.id);
	const licences = leadLicencesQuery(() => lead.id);
	const duplicates = leadDuplicatesQuery(() => lead.id);
	const survivor = leadDetailQuery(() => lead.merged_into_id ?? '');
	const undo = undoConversionMutation();
	const deactivate = deactivateLeadContactMutation();

	const today = businessDay(new Date());
	const merged = $derived(lead.stage === 'merged');
	const activeContacts = $derived(contacts.data?.filter((c) => c.active) ?? []);
	const activeLicences = $derived(licences.data?.filter((l) => l.active) ?? []);

	let undoing = $state(false);
	let contactOpen = $state(false);
	let contact = $state<LeadContact | null>(null);
	let licenceOpen = $state(false);
	let licence = $state<LeadLicence | null>(null);
	let mergeOpen = $state(false);
	let loser = $state<DuplicateLead | null>(null);
	let leaving = $state<LeadContact | null>(null);

	function editContact(c: LeadContact | null) {
		contact = c;
		contactOpen = true;
	}
	function editLicence(l: LeadLicence | null) {
		licence = l;
		licenceOpen = true;
	}
</script>

{#if merged && lead.merged_into_id}
	<p class="body-sm" data-testid="merged-into">
		Merged into
		<Button
			variant="link"
			size="sm"
			href={resolve('/(app)/leads/[id=uuid]', { id: lead.merged_into_id })}
		>
			{survivor.data?.contact_name ?? 'the other lead'}
		</Button>
	</p>
{/if}

{#if lead.conversion_undo === 'pending'}
	<p class="body-sm" role="status">Undo requested: checking orders</p>
{:else if lead.stage === 'converted' && lead.conversion_undo_failed_reason}
	<Alert variant="tray" tone="warning">
		{UNDO_FAILED_TEXT[lead.conversion_undo_failed_reason] ?? 'Could not undo the conversion'}
	</Alert>
{/if}
{#if canManage && canUndoConversion(lead, new Date())}
	<div>
		<Button variant="secondary" size="sm" onclick={() => (undoing = true)}>Undo conversion</Button>
	</div>
{/if}

{#if !merged && duplicates.data && (duplicates.data.items.length > 0 || duplicates.data.hidden_matches > 0)}
	<section class="stack stack-tight" aria-labelledby="{uid}-duplicates">
		<h3 class="h6" id="{uid}-duplicates">Possible duplicates</h3>
		<ul class="stack stack-tight">
			{#each duplicates.data.items as d (d.id)}
				<li class="flex flex-wrap items-center gap-2" data-testid="duplicate">
					<Button variant="link" size="sm" href={resolve('/(app)/leads/[id=uuid]', { id: d.id })}>
						{d.contact_name}
					</Button>
					<span class="caption text-muted-foreground">
						{[phoneLabel(d.phone_e164), d.city, STAGE_LABEL[d.stage as CrmLeadDto['stage']]]
							.filter(Boolean)
							.join(' · ')}
					</span>
					{#each d.reasons as reason (reason)}
						<Badge variant="warning">{DUPLICATE_REASON_LABEL[reason] ?? reason}</Badge>
					{/each}
					{#if canManage && d.stage !== 'converted'}
						<Button
							variant="secondary"
							size="sm"
							onclick={() => {
								loser = d;
								mergeOpen = true;
							}}
						>
							Merge
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
		{#if duplicates.data.hidden_matches > 0}
			<p class="caption text-muted-foreground">
				{duplicates.data.hidden_matches} more held by others. Ask your manager.
			</p>
		{/if}
	</section>
{/if}

<section class="stack stack-tight" aria-labelledby="{uid}-contacts">
	<div class="flex items-center justify-between gap-2">
		<h3 class="h6" id="{uid}-contacts">Contacts</h3>
		{#if canManage}
			<Button variant="ghost" size="sm" onclick={() => editContact(null)}>Add contact</Button>
		{/if}
	</div>
	{#if contacts.isError}
		<p class="caption text-muted-foreground">Could not load the contacts.</p>
	{:else if contacts.data && activeContacts.length === 0}
		<p class="caption text-muted-foreground">No other contacts.</p>
	{/if}
	<ul class="stack stack-tight">
		{#each activeContacts as c (c.id)}
			<li class="flex flex-wrap items-center gap-2" data-testid="contact">
				<span class="text-sm font-medium">{c.name}</span>
				<span class="caption text-muted-foreground">
					{[c.role, phoneLabel(c.phone_e164), c.email].filter(Boolean).join(' · ')}
				</span>
				<ContactActions phone={c.phone_e164} name={c.name} />
				{#if canManage}
					<Button variant="ghost" size="sm" onclick={() => editContact(c)}>Edit</Button>
					<Button variant="ghost" size="sm" onclick={() => (leaving = c)}>Deactivate</Button>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<section class="stack stack-tight" aria-labelledby="{uid}-licences">
	<div class="flex items-center justify-between gap-2">
		<h3 class="h6" id="{uid}-licences">Licences</h3>
		<!-- saving replaces the whole set, so only once the set is read -->
		{#if canManage && licences.data}
			<Button variant="ghost" size="sm" onclick={() => editLicence(null)}>Add licence</Button>
		{/if}
	</div>
	{#if licences.isError}
		<p class="caption text-muted-foreground">Could not load the licences.</p>
	{:else if licences.data && activeLicences.length === 0}
		<p class="caption text-muted-foreground">No drug licence on record.</p>
	{/if}
	<ul class="stack stack-tight">
		{#each activeLicences as l (l.number)}
			{@const state = licenceState(l.valid_to, today)}
			<li class="flex flex-wrap items-center gap-2" data-testid="licence">
				<span class="text-sm font-medium">{l.number}</span>
				<span class="caption text-muted-foreground">
					{[
						l.forms.map((f) => `Form ${f}`).join(', '),
						l.valid_to && `to ${formatDate(l.valid_to)}`
					]
						.filter(Boolean)
						.join(' · ')}
				</span>
				<Badge variant={state.variant}>{state.label}</Badge>
				{#if canManage}
					<Button variant="ghost" size="sm" onclick={() => editLicence(l)}>Replace</Button>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<ConfirmDialog
	bind:open={undoing}
	title="Undo the conversion of {lead.contact_name}"
	description="The lead goes back to negotiation. It works only if the customer has no quotations, orders or dues."
	confirmLabel="Undo conversion"
	loading={undo.isPending}
	onConfirm={() => undo.mutate({ id: lead.id }, { onSuccess: () => (undoing = false) })}
/>
<ConfirmDialog
	bind:open={() => leaving !== null, (o) => !o && (leaving = null)}
	title="Deactivate {leaving?.name ?? ''}"
	description="The contact stays on record and is no longer shown."
	confirmLabel="Deactivate"
	loading={deactivate.isPending}
	onConfirm={() => {
		if (!leaving) return;
		deactivate.mutate(
			{ leadId: lead.id, contactId: leaving.id },
			{ onSuccess: () => (leaving = null) }
		);
	}}
/>
<LazyComponent
	load={loadContactSheet}
	when={contactOpen}
	onerror={() => (contactOpen = false)}
	props={{
		leadId: lead.id,
		contact,
		open: contactOpen,
		onOpenChange: (o: boolean) => (contactOpen = o)
	}}
/>
<LazyComponent
	load={loadLicenceSheet}
	when={licenceOpen}
	onerror={() => (licenceOpen = false)}
	props={{
		leadId: lead.id,
		licences: activeLicences,
		licence,
		open: licenceOpen,
		onOpenChange: (o: boolean) => (licenceOpen = o)
	}}
/>
<LazyComponent
	load={loadMergeDialog}
	when={mergeOpen}
	onerror={() => (mergeOpen = false)}
	props={{ lead, loser, open: mergeOpen, onOpenChange: (o: boolean) => (mergeOpen = o) }}
/>
