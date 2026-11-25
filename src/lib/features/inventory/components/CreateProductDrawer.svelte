<script lang="ts">
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Drawer, Button, Alert } from '#lib/components/ui/index.ts';
	import {
		TextField,
		NumberInput,
		Combobox,
		RadioGroup,
		RadioItem
	} from '#lib/components/form/index.ts';
	import { useForm } from '#lib/hooks/use-form.svelte.ts';
	import { categoriesQuery, createProductMutation } from '#lib/features/inventory/queries.ts';
	import {
		createProductRequestSchema,
		type CreateProductRequest,
		type DrugSchedule
	} from '#lib/features/inventory/schemas.ts';
	import { DRUG_SCHEDULE_OPTIONS } from '#lib/features/inventory/view-models.ts';
	import { Icon, X } from '#lib/icons/index.ts';

	/**
	 * CreateProductDrawer — long pharma product form. Sections:
	 *   1. Identity (brand, generic, composition, manufacturer)
	 *   2. Classification (category, drug schedule)
	 *   3. Pack (size, type, units per pack)
	 *   4. Commercial (MRP, purchase rate, sale rate, GST%, HSN code)
	 *   5. Regulatory (storage, shelf-life)
	 *
	 * Go has no product types and no category GST defaults: a product takes its rate from the
	 * company's own list (`gstRatesQuery`, sent as `gst_rate_id`). Turning the GST% field into that
	 * picker is the inventory page rebuild, not this form.
	 */

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = createProductMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	const initialValues: CreateProductRequest = {
		brand_name: '',
		generic_name: '',
		composition: '',
		manufacturer_name: '',
		manufacturing_license_no: '',
		product_category: '',
		drug_schedule: 'otc' as DrugSchedule,
		pack_size: '',
		pack_type: '',
		units_per_pack: 1,
		mrp: 0,
		purchase_rate: 0,
		sale_rate: 0,
		gst_percentage: 12,
		hsn_code: '',
		storage_condition: '',
		shelf_life_months: 24
	};

	const form = useForm(createProductRequestSchema, initialValues, {
		open: () => open,
		validateOn: 'blur'
	});

	// ── Reference data ────────────────────────────────────────────────
	const categoriesQ = categoriesQuery();

	const categoryOptions = $derived(
		(categoriesQ.data?.items ?? []).map((c) => ({ value: c, label: c }))
	);

	function onCategoryChange(value: string) {
		form.values.product_category = value;
	}

	$effect(() => {
		if (!open) form.reset();
	});

	async function onSubmit(e: SubmitEvent) {
		await form.submit(e, async (values, current) => {
			// Strip empty optional strings.
			const cleaned: CreateProductRequest = { ...values };
			for (const key of [
				'generic_name',
				'composition',
				'manufacturer_name',
				'manufacturing_license_no',
				'pack_size',
				'pack_type',
				'storage_condition'
			] as const) {
				const v = cleaned[key];
				if (typeof v === 'string' && v === '') cleaned[key] = undefined;
			}
			await mutation.mutateAsync(cleaned);
			if (!current()) return;
			form.reset();
			onOpenChange(false);
		});
	}
</script>

<Drawer.Root bind:open busy={form.isSubmitting} {onOpenChange}>
	<Drawer.Content>
		<Drawer.Header>
			<div class="stack stack-tight">
				<Drawer.Title class="h4">Create product</Drawer.Title>
				<p class="caption text-muted-foreground">Add a pharma product to the tenant catalog.</p>
			</div>
			<Drawer.Close>
				{#snippet child({ props })}
					<button
						{...props}
						type="button"
						class="hover:bg-muted rounded-md p-1.5"
						aria-label="Close"
					>
						<Icon icon={X} size="sm" />
					</button>
				{/snippet}
			</Drawer.Close>
		</Drawer.Header>

		<Drawer.Body>
			<form id="create-product-form" class="stack stack-relaxed" onsubmit={onSubmit} novalidate>
				<!-- Classification (first because GST defaults flow off category) -->
				<section class="stack stack-tight">
					<h3 class="h6">Classification</h3>
					<Combobox
						label="Product category"
						options={categoryOptions}
						value={form.values.product_category || null}
						onValueChange={onCategoryChange}
						placeholder="Pick a therapeutic area"
						error={form.errors.product_category}
						emptyState="No categories yet — type to add"
						required
					/>
					<RadioGroup
						label="Drug schedule"
						name="drug_schedule"
						bind:value={form.values.drug_schedule}
						orientation="horizontal"
						error={form.errors.drug_schedule}
					>
						{#each DRUG_SCHEDULE_OPTIONS as opt (opt.value)}
							<RadioItem value={opt.value} label={opt.label} />
						{/each}
					</RadioGroup>
				</section>

				<!-- Identity -->
				<section class="stack stack-tight">
					<h3 class="h6">Identity</h3>
					<TextField
						label="Brand name"
						name="brand_name"
						bind:value={form.values.brand_name}
						required
						maxlength={200}
						error={form.errors.brand_name}
						onblur={() => form.validateField('brand_name')}
					/>
					<TextField
						label="Generic name"
						name="generic_name"
						bind:value={form.values.generic_name}
						maxlength={500}
					/>
					<TextField
						label="Composition"
						name="composition"
						bind:value={form.values.composition}
						maxlength={1000}
					/>
					<TextField
						label="Manufacturer"
						name="manufacturer_name"
						bind:value={form.values.manufacturer_name}
						maxlength={200}
					/>
					<TextField
						label="Manufacturing license no."
						name="manufacturing_license_no"
						bind:value={form.values.manufacturing_license_no}
						maxlength={100}
					/>
				</section>

				<!-- Pack -->
				<section class="stack stack-tight">
					<h3 class="h6">Pack</h3>
					<div class="grid gap-3 sm:grid-cols-3">
						<TextField
							label="Pack size"
							name="pack_size"
							placeholder="10x10"
							bind:value={form.values.pack_size}
							maxlength={50}
						/>
						<TextField
							label="Pack type"
							name="pack_type"
							placeholder="Strip"
							bind:value={form.values.pack_type}
							maxlength={50}
						/>
						<NumberInput
							label="Units per pack"
							name="units_per_pack"
							bind:value={form.values.units_per_pack}
							min={1}
							step={1}
						/>
					</div>
				</section>

				<!-- Commercial -->
				<section class="stack stack-tight">
					<h3 class="h6">Commercial</h3>
					<div class="grid gap-3 sm:grid-cols-3">
						<NumberInput
							label="MRP"
							name="mrp"
							bind:value={form.values.mrp}
							min={0}
							step={0.01}
							precision={2}
							prefix="₹"
							error={form.errors.mrp}
						/>
						<NumberInput
							label="Purchase rate"
							name="purchase_rate"
							bind:value={form.values.purchase_rate}
							min={0}
							step={0.01}
							precision={2}
							prefix="₹"
							error={form.errors.purchase_rate}
						/>
						<NumberInput
							label="Sale rate"
							name="sale_rate"
							bind:value={form.values.sale_rate}
							min={0}
							step={0.01}
							precision={2}
							prefix="₹"
							error={form.errors.sale_rate}
						/>
					</div>
					<div class="grid gap-3 sm:grid-cols-2">
						<NumberInput
							label="GST %"
							name="gst_percentage"
							bind:value={form.values.gst_percentage}
							min={0}
							max={100}
							step={0.5}
							precision={2}
							suffix="%"
							error={form.errors.gst_percentage}
						/>
						<TextField
							label="HSN code"
							name="hsn_code"
							placeholder="30049099"
							bind:value={form.values.hsn_code}
							maxlength={8}
							required
							error={form.errors.hsn_code}
							onblur={() => form.validateField('hsn_code')}
							hint="4–8 digits per GST canonical"
						/>
					</div>
				</section>

				<!-- Regulatory -->
				<section class="stack stack-tight">
					<h3 class="h6">Regulatory</h3>
					<div class="grid gap-3 sm:grid-cols-2">
						<TextField
							label="Storage condition"
							name="storage_condition"
							bind:value={form.values.storage_condition}
							placeholder="Store below 25°C"
							maxlength={200}
						/>
						<NumberInput
							label="Shelf life (months)"
							name="shelf_life_months"
							bind:value={form.values.shelf_life_months}
							min={1}
							step={1}
							error={form.errors.shelf_life_months}
						/>
					</div>
				</section>

				{#if form.bannerError}
					<Alert variant="destructive" title="Couldn't create product">{form.bannerError}</Alert>
				{/if}
			</form>
		</Drawer.Body>

		<Drawer.Footer>
			<Drawer.Close>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" disabled={form.isSubmitting}>Cancel</Button>
				{/snippet}
			</Drawer.Close>
			<Button type="submit" form="create-product-form" loading={form.isSubmitting}>
				Create product
			</Button>
		</Drawer.Footer>
	</Drawer.Content>
</Drawer.Root>
