<script lang="ts" generics="Row">
	/**
	 * Upload: the file (Excel or CSV, up to 20 MB and 20,000 rows), the kind's template, and the company's past imports
	 * of this kind below. A file is read as soon as it is picked; the draft opens the first step it needs (Columns
	 * when the headers are not the template's). A file that gives no table says why on the drop zone.
	 */
	import FileDropZone from '#lib/components/form/FileDropZone.svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import type { ImportDraft } from '../draft.svelte.ts';
	import { ReadFileError } from '../read-file.ts';
	import { MAX_FILE_BYTES } from '../types.ts';
	import { READ_FAILURE_COPY } from '../view-models.ts';
	import PastImports from './PastImports.svelte';

	type Props = {
		draft: ImportDraft<Row>;
		/** Reads `file` into the draft (rejects with `ReadFileError` when it gives no table). */
		load: (file: File) => Promise<void>;
		onNext: () => void;
		/** This step opens a new import the person started (Discard, Import another file): focus goes to the file. */
		focusFile?: boolean;
	};
	let { draft, load, onNext, focusFile = false }: Props = $props();

	/** The drop zone's own button takes focus: the control that started a new import has just gone. */
	function focusDropZone(el: HTMLElement): void {
		if (focusFile) el.querySelector<HTMLButtonElement>('button')?.focus();
	}

	let file = $state<File | null>(null);
	let error = $state<string | null>(null);
	// the latest pick: a file picked while another is read abandons the first, whose failure says nothing
	let picks = 0;

	async function pick(next: File | null): Promise<void> {
		file = next;
		error = null;
		if (!next) return;
		const mine = ++picks;
		try {
			await load(next);
		} catch (failure) {
			if (mine !== picks) return;
			error = READ_FAILURE_COPY[failure instanceof ReadFileError ? failure.reason : 'unreadable'];
		}
	}
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-md)">
	<div class="stack min-h-0 flex-1 overflow-y-auto">
		<div class="stack stack-tight" {@attach focusDropZone}>
			<FileDropZone
				bind:value={() => file, (next) => void pick(next as File | null)}
				label="File"
				srLabel
				accept=".xlsx,.xls,.csv"
				maxSize={MAX_FILE_BYTES}
				hint="Excel or CSV, up to 20,000 rows"
				{error}
			/>
			<Button variant="link" size="sm" class="self-start" href={draft.kind.template.file} download>
				Download the template
			</Button>
		</div>
		<PastImports kind={draft.kind.key} />
	</div>

	<ActionFooter>
		<Button disabled={!draft.canNext} onclick={onNext}>Next</Button>
	</ActionFooter>
</div>
