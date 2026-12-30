<script lang="ts">
	/**
	 * One whole-workbook import (`createBookImport`), on the import pages' working sheet: Upload (a LeadKart workbook,
	 * version 1, read as soon as it is picked; a refusal says why on the drop zone), Review, the run and Done. Leaving
	 * while a workbook is in Review or importing asks first.
	 */
	import FileDropZone from '#lib/components/form/FileDropZone.svelte';
	import { useLeaveGuard } from '#lib/hooks/index.ts';
	import { saveFile } from '#lib/utils/save-file.ts';
	import { createBookImport } from '../book/book-import.svelte.ts';
	import { resultFileName } from '../book/view-models.ts';
	import { MAX_FILE_BYTES } from '../types.ts';
	import { V1_BOOK, type BookSpec, type WorkbookKindKey } from '../workbook/workbook-sheets.ts';
	import TemplateLink from './TemplateLink.svelte';
	import BookReviewStep from './BookReviewStep.svelte';
	import BookRunStep from './BookRunStep.svelte';
	import ImportSheet from './ImportSheet.svelte';

	type Props = {
		/** The kinds the person may import: a sheet of any other is read and not imported. */
		may: readonly WorkbookKindKey[];
		/** The workbook read (the v1 workbook unless the page says otherwise). */
		spec?: BookSpec;
		back: { href: string; label: string };
		onRestart: () => void;
		/** This flow was started by the person from a former one (focus goes to the file). */
		restarted?: boolean;
	};
	let { may, spec = V1_BOOK, back, onRestart, restarted = false }: Props = $props();

	const STEPS = [
		{ key: 'upload', label: 'Upload' },
		{ key: 'review', label: 'Review' },
		{ key: 'import', label: 'Import' },
		{ key: 'done', label: 'Done' }
	] as const;

	const flow = createBookImport({ may: (kind) => may.includes(kind), spec });
	useLeaveGuard(() => flow.step === 'review' || flow.step === 'import');

	let file = $state<File | null>(null);
	let writing = $state(false);
	let writeFailed = $state(false);
	const current = $derived(STEPS.findIndex((step) => step.key === flow.step));

	function pick(next: File | null): void {
		file = next;
		void flow.load(next);
	}

	async function download(): Promise<void> {
		writing = true;
		writeFailed = false;
		try {
			saveFile(await flow.result(), resultFileName(flow.fileName));
		} catch {
			// the worker could not write it: the run's answers stay, so Download tries again
			writeFailed = true;
		} finally {
			writing = false;
		}
	}
</script>

<ImportSheet
	title={spec.words?.title ?? 'Import a company workbook'}
	{back}
	steps={STEPS}
	{current}
>
	{#if flow.step === 'upload'}
		<div class="stack min-h-0 flex-1 overflow-y-auto">
			<FileDropZone
				bind:value={() => file, (next) => pick(next as File | null)}
				label="Workbook"
				srLabel
				focusOnShow={restarted}
				accept=".xlsx"
				maxSize={MAX_FILE_BYTES}
				hint={spec.words?.hint ??
					'A LeadKart workbook, version 1 (.xlsx). Sheets are imported in the order they link to each other'}
				error={flow.error}
			/>
			{#if spec.words?.template}<TemplateLink file={spec.words.template} />{/if}
		</div>
	{:else if flow.step === 'review' && flow.book}
		<BookReviewStep
			book={flow.book}
			fileName={flow.fileName}
			onImport={() => void flow.start()}
			onBack={() => {
				file = null;
				flow.back();
			}}
		/>
	{:else if flow.run}
		<BookRunStep
			run={flow.run}
			{writing}
			{writeFailed}
			onRetry={() => void flow.retry()}
			onDownload={() => void download()}
			{onRestart}
		/>
	{/if}
</ImportSheet>
