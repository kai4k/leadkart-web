<script lang="ts">
	/**
	 * What the company's printed documents carry: letterhead, signatory, payment details, terms and the copy labels.
	 * One Save for all of it (Go replaces every field). A picture is uploaded as it is picked and named by the save.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import FormOutcome from '#lib/components/form/FormOutcome.svelte';
	import ImageField from '#lib/components/form/ImageField.svelte';
	import Switch from '#lib/components/form/Switch.svelte';
	import { Select, TextareaField, TextField } from '#lib/components/form/index.ts';
	import { Button, Card } from '#lib/components/ui/index.ts';
	import { fileContentHref } from '#lib/features/documents/index.ts';
	import { useLeaveGuard } from '#lib/hooks/use-leave-guard.svelte.ts';
	import { createDocumentSettingsForm } from '../document-settings-form.svelte.ts';
	import type { BankAccount, DocumentSettings, SaveDocumentSettings } from '../schemas';
	import { COPIES, COPY_KINDS, printBankOptions } from '../view-models-document-settings';
	import LetterheadPreview from './LetterheadPreview.svelte';

	type Props = {
		settings: DocumentSettings;
		accounts: readonly BankAccount[];
		canManage: boolean;
		/** The page's context fingerprint, for the address of a stored picture. */
		ctx: string;
		save: (body: SaveDocumentSettings) => Promise<unknown>;
		upload: (purpose: 'letterhead_logo' | 'signature', file: File) => Promise<string>;
	};
	let { settings, accounts, canManage, ctx, save, upload }: Props = $props();

	const form = createDocumentSettingsForm({
		settings: () => settings,
		save: (body) => save(body)
	});
	useLeaveGuard(() => form.dirty);

	// locked while it saves: what is typed then would be dropped when the answer lands
	const disabled = $derived(!canManage || form.pending);
	const logoSrc = $derived(
		form.draft.logo_file_id ? fileContentHref(form.draft.logo_file_id, ctx) : null
	);
	const signatureSrc = $derived(
		form.draft.signature_file_id ? fileContentHref(form.draft.signature_file_id, ctx) : null
	);
	const bankOptions = $derived(
		printBankOptions(accounts, settings.print_bank_account, form.draft.print_bank_account_id)
	);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		await form.submit();
	}
</script>

{#snippet text(
	key:
		| 'phone'
		| 'email'
		| 'website'
		| 'signatory_name'
		| 'signatory_title'
		| 'upi_id'
		| 'jurisdiction',
	label: string,
	maxlength?: number,
	hint?: string
)}
	<TextField
		{label}
		{maxlength}
		{hint}
		{disabled}
		format={key === 'phone' || key === 'email' ? key : undefined}
		error={form.errors[key]}
		bind:value={() => form.draft[key], (next) => form.set(key, next ?? '')}
	/>
{/snippet}

{#snippet lines(key: 'invoice_terms' | 'declaration', label: string, maxlength: number)}
	<TextareaField
		{label}
		name={key}
		{maxlength}
		{disabled}
		error={form.errors[key]}
		bind:value={() => form.draft[key], (next) => form.set(key, next)}
	/>
{/snippet}

<form id="document-settings-form" class="stack stack-relaxed" onsubmit={submit} novalidate>
	<FormOutcome error={form.banner} />

	<Card.Root padding="md">
		<Card.Header><Card.Title>Letterhead</Card.Title></Card.Header>
		<Card.Content>
			<div class="stack">
				<ImageField
					label="Logo"
					hint="PNG or JPEG, at most 1 MB"
					value={form.draft.logo_file_id}
					src={logoSrc}
					{disabled}
					error={form.errors.logo_file_id}
					upload={(file) => upload('letterhead_logo', file)}
					onchange={(id) => form.set('logo_file_id', id)}
				/>
				{@render text('phone', 'Phone')}
				{@render text('email', 'Email', 254)}
				{@render text('website', 'Website', 200)}
				{#if canManage}
					<p class="body-sm text-muted-foreground">
						The address comes from your contact details, the GSTIN and PAN from your statutory
						details.
					</p>
					<div class="cluster">
						<Button variant="link" href={resolve('/(app)/settings/tenant/contact')}>
							Edit in Contact
						</Button>
						<Button variant="link" href={resolve('/(app)/settings/tenant/statutory')}>
							Edit in Statutory
						</Button>
					</div>
				{/if}
				<LetterheadPreview
					{logoSrc}
					phone={form.draft.phone}
					email={form.draft.email}
					website={form.draft.website}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root padding="md">
		<Card.Header><Card.Title>Signatory</Card.Title></Card.Header>
		<Card.Content>
			<div class="stack">
				{@render text('signatory_name', 'Name', 100)}
				{@render text('signatory_title', 'Title', 60, 'Left empty, the usual title is printed')}
				<ImageField
					label="Signature"
					hint="PNG or JPEG, at most 1 MB"
					value={form.draft.signature_file_id}
					src={signatureSrc}
					{disabled}
					error={form.errors.signature_file_id}
					upload={(file) => upload('signature', file)}
					onchange={(id) => form.set('signature_file_id', id)}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root padding="md">
		<Card.Header><Card.Title>Payment details</Card.Title></Card.Header>
		<Card.Content>
			<div class="stack">
				<Select
					label="Bank account to print"
					options={bankOptions}
					{disabled}
					error={form.errors.print_bank_account_id}
					bind:value={
						() => form.draft.print_bank_account_id,
						(next) => form.set('print_bank_account_id', next)
					}
				/>
				{@render text('upi_id', 'UPI ID', 255)}
				<Switch
					label="Show UPI QR"
					checked={form.draft.show_upi_qr}
					{disabled}
					onCheckedChange={(next) => form.set('show_upi_qr', next)}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root padding="md">
		<Card.Header><Card.Title>Terms</Card.Title></Card.Header>
		<Card.Content>
			<div class="stack">
				{@render lines('invoice_terms', 'Invoice terms', 2000)}
				{@render lines('declaration', 'Declaration', 1000)}
				{@render text('jurisdiction', 'Jurisdiction', 100)}
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root padding="md">
		<Card.Header><Card.Title>Copies</Card.Title></Card.Header>
		<Card.Content>
			<div class="stack">
				<p class="body-sm text-muted-foreground">
					One printed copy for each label. An empty field is not used.
				</p>
				{#each COPY_KINDS as { kind, label } (kind)}
					<div class="grid gap-3 sm:grid-cols-3">
						{#each { length: COPIES }, index (index)}
							<TextField
								label="{label} copy {index + 1}"
								{disabled}
								error={index === 0 ? form.errors[`copy_labels.${kind}`] : undefined}
								bind:value={
									() => form.draft[`copy_labels.${kind}`]?.[index] ?? '',
									(next) => form.setCopy(kind, index, next ?? '')
								}
							/>
						{/each}
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>

	{#if canManage}
		<ActionFooter>
			<Button
				type="button"
				variant="ghost"
				disabled={!form.dirty || form.pending}
				onclick={form.reset}
			>
				{$_('pages.tenant.rules.discard')}
			</Button>
			<Button type="submit" disabled={!form.dirty || form.pending}>
				{$_('pages.tenant.form.save')}
			</Button>
		</ActionFooter>
	{:else}
		<p class="body-sm text-muted-foreground">{$_('pages.tenant.form.notAllowed')}</p>
	{/if}
</form>
