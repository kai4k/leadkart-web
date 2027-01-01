<script lang="ts">
	/**
	 * The company's business rules, one card per group Go lists, one Save at the end. A setting the caller may
	 * not change is shown, disabled (Go names who may change each: ordinary rules `company_settings.manage`,
	 * tax, document and compliance rules `company_settings.tax.manage`); with nothing to change the footer says
	 * so instead of offering a button that cannot work. A change to a tax, document or compliance rule asks a
	 * reason, which Go writes into the history.
	 */
	import { _ } from 'svelte-i18n';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import FormOutcome from '#lib/components/form/FormOutcome.svelte';
	import { TextareaField } from '#lib/components/form/index.ts';
	import { Alert, Button, Card } from '#lib/components/ui/index.ts';
	import { P } from '#lib/features/auth/index.ts';
	import { useLeaveGuard } from '#lib/hooks/use-leave-guard.svelte.ts';
	import type { PatchCompanySettings, CompanySettings } from '../schemas';
	import { createSettingsForm } from '../settings-form.svelte.ts';
	import { mayChange, noMoneyCheck, REASON_MAX, settingGroups, shownField } from '../view-models';
	import SettingField from './SettingField.svelte';

	type Props = {
		settings: CompanySettings;
		/** The write: resolves when Go accepted it, rejects with the typed error. */
		save: (body: PatchCompanySettings) => Promise<unknown>;
		/** May the caller hold this permission here (`session.can`; in a company that is not theirs, never). */
		can: (permission: string) => boolean;
	};
	let { settings, save, can }: Props = $props();

	const form = createSettingsForm({ settings: () => settings, save: (body) => save(body) });
	useLeaveGuard(() => form.dirty);

	const held = $derived({
		manage: can(P.companySettingsManage),
		taxManage: can(P.companySettingsTaxManage)
	});
	const groups = $derived(settingGroups(settings.options));
	const editable = $derived(settings.options.some((option) => mayChange(option, held)));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		await form.submit();
	}
</script>

<form id="company-settings-form" class="stack stack-relaxed" onsubmit={submit} novalidate>
	<FormOutcome error={form.banner} />
	<p class="body-sm text-muted-foreground">
		{settings.version === 0
			? $_('pages.tenant.rules.defaults')
			: $_('pages.tenant.rules.version', { values: { version: settings.version } })}
	</p>

	{#each groups as group (group.id)}
		<Card.Root padding="md">
			<Card.Header>
				<Card.Title>{group.title}</Card.Title>
			</Card.Header>
			<Card.Content>
				<div class="stack">
					{#each group.fields as field (field.option.key)}
						{@const shown = shownField(field, form.draft)}
						{#if shown}
							<!-- locked while it saves: what is typed then would be dropped when the answer lands -->
							<SettingField
								field={shown}
								{form}
								disabled={form.pending || !mayChange(shown.option, held)}
							/>
						{/if}
						{#if field.option.key === 'payment.advance_mode' && noMoneyCheck(form.draft)}
							<Alert variant="tray" tone="neutral">{$_('pages.tenant.rules.noMoneyCheck')}</Alert>
						{/if}
					{/each}
				</div>
			</Card.Content>
		</Card.Root>
	{/each}

	{#if editable}
		{#if form.needsReason}
			<TextareaField
				label={$_('pages.tenant.rules.reason')}
				name="reason"
				hint={$_('pages.tenant.rules.reasonHint')}
				maxlength={REASON_MAX}
				singleLine
				required
				disabled={form.pending}
				bind:value={() => form.reason, (next) => (form.reason = next)}
				error={form.errors.reason}
			/>
		{/if}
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
