<script lang="ts">
	/**
	 * ExportAction — a list's way to take its rows out as a file, for `ListToolbar`'s `export` slot: one file is a
	 * secondary button, several are a menu named by each. It guards itself: the export permission, never inside an
	 * operator's company scope and never in an impersonation session (Go refuses both). The caller passes its
	 * capabilities: a shared component never reads the auth feature.
	 */
	import { _ } from 'svelte-i18n';
	import { createDownload, type DownloadedFile } from '#lib/hooks/use-download.svelte.ts';
	import type { ExportFormat } from '#lib/api/export.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Dropdown, Spinner } from '#lib/components/ui/index.ts';
	import { meetsAccess, type AccessRule, type Caps } from '#lib/config/nav.ts';
	import { Download, Icon } from '#lib/icons/index.ts';

	type ExportFileOption = {
		key: string;
		label: string;
		format: ExportFormat;
		fallbackName: string;
		load: (signal: AbortSignal) => Promise<DownloadedFile>;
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

	const download = createDownload();
	const shown = $derived(
		files.length > 0 &&
			!inTenantContext &&
			!caps?.impersonation &&
			meetsAccess(caps, { access }, inTenantContext)
	);
	const only = $derived(files.length === 1 ? files[0] : undefined);
	const take = (file: ExportFileOption) => download.start(file.key, file.load, file.fallbackName);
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
				{#each files as file (file.key)}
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
