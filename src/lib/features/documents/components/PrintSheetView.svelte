<script lang="ts">
	/**
	 * A document on paper: letterhead, body and signature, one sheet per copy. It is visible on screen and is what
	 * prints (print.css `data-print-sheet`); "Save as PDF" is the browser's own print dialogue.
	 */
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Table from '#lib/components/ui/table/index.ts';
	import { Icon, Printer } from '#lib/icons/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { printView, type PrintData } from '../print';

	/** `firstCopyOnly`: a share link is one copy; the company prints them all. */
	let { data, firstCopyOnly = false }: { data: PrintData; firstCopyOnly?: boolean } = $props();

	const view = $derived(printView(data));
	const head = $derived(data.letterhead);
	const copies = $derived.by(() => {
		const labels = data.meta.copy_labels ?? [];
		if (labels.length === 0) return [''];
		return firstCopyOnly ? labels.slice(0, 1) : labels;
	});
	const png = (base64: string) => `data:image/png;base64,${base64}`;
	const cell = 'px-1 py-0.5 align-top whitespace-pre-line';
</script>

<svelte:head><title>{data.meta.title} {data.meta.number}</title></svelte:head>

<main id="main-content" data-print-sheet class="mx-auto max-w-4xl p-4 text-sm print:p-0">
	<div class="cluster justify-end pb-4 print:hidden">
		<Button onclick={() => window.print()}>
			<Icon icon={Printer} size="xs" /> Print / Save as PDF
		</Button>
	</div>

	{#each copies as copy, index (copy)}
		<article class={['stack', index > 0 && 'border-t pt-6 print:break-before-page print:border-0']}>
			<header class="flex items-start gap-4 border-b pb-3">
				{#if head.logo}
					<img src={png(head.logo.png)} alt="" class="max-h-20 max-w-40 object-contain" />
				{/if}
				<div class="flex-1">
					<p class="heading-md">{head.legal_name}</p>
					{#each head.address_lines ?? [] as line, i (i)}<p>{line}</p>{/each}
					{#if head.state_name}<p>State: {head.state_name} ({head.state_code})</p>{/if}
					{#if head.gstin}<p>GSTIN: {head.gstin}</p>{/if}
					{#if head.pan}<p>PAN: {head.pan}</p>{/if}
					{#each head.licences ?? [] as licence (licence.number)}
						<p>
							Drug licence {(licence.forms ?? []).join(', ')}: {licence.number} (valid to
							{formatDate(licence.valid_to)})
						</p>
					{/each}
					{#if head.phone}<p>Phone: {head.phone}</p>{/if}
					{#if head.email}<p>Email: {head.email}</p>{/if}
					{#if head.website}<p>{head.website}</p>{/if}
				</div>
				{#if copy}<p class="text-end">{copy}</p>{/if}
			</header>

			<svelte:element this={index === 0 ? 'h1' : 'h2'} class="heading-md text-center">
				{data.meta.title}
			</svelte:element>
			{#if view.banner}<p class="heading-md text-center">{view.banner}</p>{/if}

			<dl class="grid grid-cols-2 gap-x-4">
				{#each view.facts as fact (fact.label)}
					<div>
						<dt class="inline">{fact.label}:</dt>
						<dd class="inline">{fact.value}</dd>
					</div>
				{/each}
			</dl>

			<div class="grid grid-cols-2 gap-4">
				{#each view.parties as party, i (i)}
					<section class="break-inside-avoid">
						<h2 class="font-semibold">{party.title}</h2>
						<p class="font-semibold">{party.name}</p>
						{#each party.lines as line, j (j)}<p>{line}</p>{/each}
					</section>
				{/each}
			</div>

			{#each view.tables as table, t (t)}
				{#if table.rows.length > 0}
					{#if table.title}<h2 class="font-semibold">{table.title}</h2>{/if}
					<Table.Root label={table.title ?? data.meta.title} class="border text-xs">
						<Table.Header>
							<Table.Row>
								{#each table.columns as column (column.label)}
									<Table.Head class={[cell, 'h-auto', column.num && 'text-end']}>
										{column.label}
									</Table.Head>
								{/each}
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each table.rows as row, r (r)}
								<Table.Row>
									{#each table.columns as column, c (column.label)}
										<Table.Cell class={[cell, column.num && 'text-end']}>{row[c]}</Table.Cell>
									{/each}
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				{/if}
			{/each}

			{#if view.totals.length > 0}
				<dl class="ms-auto w-full max-w-xs break-inside-avoid">
					{#each view.totals as total (total.label)}
						<div class="flex justify-between gap-4 last:font-semibold">
							<dt>{total.label}</dt>
							<dd>{total.value}</dd>
						</div>
					{/each}
				</dl>
			{/if}
			{#if view.words}<p>{view.words}</p>{/if}

			{#if data.payment}
				<section class="flex break-inside-avoid items-start gap-4">
					<div class="flex-1">
						{#each data.payment.bank_lines ?? [] as line, i (i)}<p>{line}</p>{/each}
						{#if data.payment.upi_id}<p>UPI: {data.payment.upi_id}</p>{/if}
					</div>
					{#if data.payment.upi_qr}
						<img src={png(data.payment.upi_qr)} alt="UPI payment QR code" class="size-28" />
					{/if}
				</section>
			{/if}

			{#each view.notes as note, i (i)}<p>{note}</p>{/each}

			{#if view.signed}
				<section class="ms-auto break-inside-avoid text-end">
					<p>For {head.legal_name}</p>
					{#if head.signature}
						<img src={png(head.signature.png)} alt="" class="ms-auto max-h-16 object-contain" />
					{:else}
						<div class="h-16"></div>
					{/if}
					<p>{head.signatory_name}</p>
					<p>{head.signatory_title}</p>
				</section>
			{/if}
			{#if view.signatureLine}
				<p class="ms-auto mt-12 border-t pt-1">{view.signatureLine}</p>
			{/if}

			<footer class="text-center text-xs">This is a computer-generated document.</footer>
		</article>
	{/each}
</main>
