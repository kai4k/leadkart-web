<script lang="ts">
	/**
	 * ExportAction — a list's way to take its rows out as a file, for `ListToolbar`'s `export` slot: one file is a
	 * secondary button, several are a menu named by each. It guards itself: the export permission, never inside an
	 * operator's company scope, and each file only where its operation is offered (`offers`). The caller passes its
	 * capabilities: a shared component never reads the auth feature.
	 */
	import { _ } from 'svelte-i18n';
	import { createExport } from '#lib/hooks/use-export.svelte.ts';
	import type { ExportFormat } from '#lib/api/export-jobs.ts';
	import { offers, type Operation } from '#lib/api/impersonation-offered-actions.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Dropdown, Spinner } from '#lib/components/ui/index.ts';
	import { meetsAccess, type AccessRule, type Caps } from '#lib/config/nav.ts';
	import { Download, Icon } from '#lib/icons/index.ts';

	type ExportFileOption = {
		key: string;
		label: string;
		format: ExportFormat;
		/** The Go operation `request` asks. */
		op: Operation;
		/** Asks Go for the file and answers the export's id. */
		request: () => Promise<{ id: string }>;
	};
	type Props = {
		access: AccessRule;
		caps: Caps;
		/** Whether the page is drawn inside an operator's company scope: no default, so no screen can forget it. */
		inTenantContext: boolean;
		files: ExportFileOption[];
		label?: string;
	};
	let { access, caps, inTenantContext, files, label }: Props = $props();

	const download = createExport();
	const offered = $derived(files.filter((f) => offers(caps, f.op)));
	const shown = $derived(
		offered.length > 0 && !inTenantContext && meetsAccess(caps, { access }, inTenantContext)
	);
	const only = $derived(offered.length === 1 ? offered[0] : undefined);
	const take = (file: ExportFileOption) => download.start(file.key, file.request);
</script>

{#snippet face()}
	{#if download.busy === null}<Icon icon={Download} size="xs" />{/if}
	{label ?? $_('export.label')}
{/snippet}

{#if shown}
	{#if only}
		<Button
			size="sm"
			variant="secondary"
			loading={download.busy !== null}
			focusableWhileLoading
			onclick={() => take(only)}
		>
			{@render face()}
		</Button>
	{:else}
		<Dropdown.Root>
			<Dropdown.Trigger
				size="sm"
				variant="secondary"
				loading={download.busy !== null}
				focusableWhileLoading
			>
				{@render face()}
			</Dropdown.Trigger>
			<Dropdown.Menu align="end">
				{#each offered as file (file.key)}
					<Dropdown.Item
						closeOnSelect={false}
						disabled={download.busy !== null}
						aria-busy={download.busy === file.key || undefined}
						onSelect={() => take(file)}
					>
						{#if download.busy === file.key}<Spinner aria-hidden="true" />{/if}
						{file.label}
					</Dropdown.Item>
				{/each}
			</Dropdown.Menu>
		</Dropdown.Root>
	{/if}
{/if}
