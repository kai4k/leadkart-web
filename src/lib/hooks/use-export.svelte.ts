/**
 * The one way a screen takes an export from Go (ADR 0094): ask, wait for the job, save the file under Go's name.
 * One at a time, stopped when its owner goes away (the export notice still arrives), refusals said in our words.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { toast } from 'svelte-sonner';
import { describeError, DownloadCutOffError } from '#lib/api/api-errors.ts';
import { getExport, getExportFile } from '#lib/api/export-jobs.ts';
import type { Operation } from '#lib/api/impersonation-offered-actions.ts';
import { saveFile } from '#lib/utils/save-file.ts';

const POLL_MS = 2000;

export interface ExportRun {
	/** The key of the export being prepared, else null. */
	readonly busy: string | null;
	start(key: string, request: () => Promise<{ id: string }>): Promise<void>;
	/** Waits for an export already asked for, then saves it. */
	open(id: string): Promise<void>;
}

function refusal(err: unknown): string {
	if (err instanceof DownloadCutOffError) return get(_)('export.cutOff');
	return describeError(err);
}

export function createExport(): ExportRun {
	let busy = $state<string | null>(null);
	const gone = new AbortController();
	$effect(() => () => gone.abort());

	async function follow(id: string) {
		while (!gone.signal.aborted) {
			const job = await getExport(id, gone.signal);
			if (gone.signal.aborted) return;
			if (job.status === 'failed') {
				toast.error(get(_)('export.failed'));
				return;
			}
			if (job.status === 'ready') {
				const file = await getExportFile(id, job.format, gone.signal);
				if (!gone.signal.aborted)
					saveFile(file.blob, file.name ?? job.file_name ?? ['export', job.format].join('.'));
				return;
			}
			await new Promise((resolve) => setTimeout(resolve, POLL_MS));
		}
	}

	async function run(key: string, work: () => Promise<void>) {
		if (busy !== null) return;
		busy = key;
		try {
			await work();
		} catch (err) {
			if (!gone.signal.aborted) toast.error(refusal(err));
		} finally {
			busy = null;
		}
	}

	return {
		get busy() {
			return busy;
		},
		start: (key, request) =>
			run(key, async () => {
				const { id } = await request();
				if (gone.signal.aborted) return;
				toast.info(get(_)('export.preparing'));
				await follow(id);
			}),
		open: (id) => run(id, () => follow(id))
	};
}

/** A list's two files for `ExportAction`: the same rows as CSV or as Excel. */
export const sheetFiles = (
	op: Operation,
	request: (format: 'csv' | 'xlsx') => Promise<{ id: string }>
) =>
	(['csv', 'xlsx'] as const).map((format) => ({
		op,
		key: format,
		label: format === 'csv' ? 'CSV' : 'Excel',
		format,
		request: () => request(format)
	}));
