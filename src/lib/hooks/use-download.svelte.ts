/**
 * The one way a screen takes a file from Go: one download at a time, saved under the name Go sent, stopped when
 * its owner goes away, and every refusal said in our own words.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { toast } from 'svelte-sonner';
import type { DownloadedFile } from '#lib/api/client.ts';
import { describeError, DownloadCutOffError, RateLimitError } from '#lib/api/errors.ts';
import { saveFile } from '#lib/utils/save-file.ts';
export type { DownloadedFile };

export interface Download {
	/** The key of the file being fetched, else null. */
	readonly busy: string | null;
	start(
		key: string,
		load: (signal: AbortSignal) => Promise<DownloadedFile>,
		fallbackName: string
	): Promise<void>;
}

function refusal(err: unknown): string {
	// only Go's export limiter: any other 429 keeps its own words
	if (
		err instanceof RateLimitError &&
		err.code === 'export_busy' &&
		err.retryAfterSeconds !== undefined
	)
		return get(_)('export.busy', { values: { seconds: err.retryAfterSeconds } });
	if (err instanceof DownloadCutOffError) return get(_)('export.cutOff');
	return describeError(err);
}

export function createDownload(): Download {
	let busy = $state<string | null>(null);
	let running: AbortController | null = null;
	$effect(() => () => running?.abort());

	return {
		get busy() {
			return busy;
		},
		async start(key, load, fallbackName) {
			if (running) return;
			const own = new AbortController();
			running = own;
			busy = key;
			try {
				const file = await load(own.signal);
				if (!own.signal.aborted) saveFile(file.blob, file.name ?? fallbackName);
			} catch (err) {
				if (!own.signal.aborted) toast.error(refusal(err));
			} finally {
				running = null;
				busy = null;
			}
		}
	};
}
