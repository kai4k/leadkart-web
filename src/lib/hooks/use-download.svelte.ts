/**
 * The one way a screen takes a file from Go: one download at a time, saved under the name Go sent, stopped when
 * its owner goes away, and every refusal said in our own words.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { toast } from 'svelte-sonner';
import type { DownloadedFile } from '#lib/api/client.ts';
import { describeError, NetworkError, RateLimitError } from '#lib/api/errors.ts';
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
	if (err instanceof RateLimitError && err.retryAfterSeconds !== undefined)
		return get(_)('export.busy', { values: { seconds: err.retryAfterSeconds } });
	// a file that stops part-way is a network failure too, whatever its status line said
	if (err instanceof NetworkError) return get(_)('export.cutOff');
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
