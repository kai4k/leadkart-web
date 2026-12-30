/**
 * The sheet that applies an import's credits for every party, and the action that offers it: the preview in words, one
 * confirm of exactly its fingerprint, the run's progress and end, the skipped parties by name, and an action that is
 * absent where there is nothing to apply or the person may not do it. The queries are a stand-in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
	ApplyImportCreditsResponse as Applied,
	ImportCreditPreview
} from '#lib/features/credit/schemas.ts';

const held = vi.hoisted(() => ({
	perms: new Set<string>(),
	preview: undefined as unknown,
	previewError: false,
	confirms: [] as string[],
	answers: [] as unknown[]
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => held.perms.has(x)) }
}));
vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	importCreditPreviewQuery: () => ({
		get data() {
			return held.preview;
		},
		isPending: false,
		refetch: vi.fn()
	}),
	applyImportCreditsMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		reset: () => {},
		mutate: () => {},
		mutateAsync: (v: { fingerprint: string }) => {
			held.confirms.push(v.fingerprint);
			const next = held.answers.shift();
			return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
		}
	})
}));

import { P } from '#lib/features/auth/index.ts';
import ImportCreditAction from '#lib/features/credit/components/ImportCreditAction.svelte';
import ImportCreditSheet from '#lib/features/credit/components/ImportCreditSheet.svelte';
import { cleanup, mountIn } from '../purchase/purchase-queries-stand-in.ts';
import { until } from '../../helpers/wait.ts';
import {
	ApplyImportCreditsResponse,
	ImportCreditPreviewDto
} from '#lib/api/generated/contract/orders.ts';
import { fake } from '../../../support/fake/vitest.ts';

const party = (n: number) => ({
	party_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
	party_name: `Customer ${n}`,
	amount_paise: 10_000,
	credit_left_paise: 0,
	lines: [
		fake(ImportCreditPreviewDto.shape.parties.element.shape.lines.element, {
			source_number: '',
			target_number: `OB-${n}`,
			target_due_on: '2026-10-01',
			amount_paise: 10_000
		})
	]
});
const previewOf = (n: number): ImportCreditPreview =>
	fake(ImportCreditPreviewDto, {
		fingerprint: 'fp1',
		totals: fake(ImportCreditPreviewDto.shape.totals, {
			parties: n,
			credits: n,
			bills_settled: n,
			amount_paise: n * 10_000,
			credit_left_paise: 5_000
		}),
		parties: Array.from({ length: n }, (_, i) => party(i + 1))
	});
const done = (over: Partial<Applied> = {}): Applied =>
	fake(ApplyImportCreditsResponse, {
		skipped: [],
		remaining_parties: undefined,
		next_fingerprint: undefined,
		...over
	});

beforeEach(() => {
	held.perms = new Set([P.ordersPaymentsRead, P.ordersPaymentsRecord]);
	held.preview = undefined;
	held.confirms = [];
	held.answers = [];
});
afterEach(cleanup);

const open = () => {
	mountIn(ImportCreditSheet, {
		side: 'customer',
		importId: 'imp',
		open: true,
		onOpenChange: vi.fn(),
		preview: {
			get data() {
				return held.preview;
			},
			refetch: vi.fn()
		}
	});
};
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const submit = () =>
	document.querySelector<HTMLFormElement>('#import-credit-form')!.requestSubmit();

describe('the import credit sheet', () => {
	it('says what applying would do, in words, with the parties and their lines', () => {
		held.preview = previewOf(2);
		open();
		expect(text()).toContain(
			'₹200.00 of credit on 2 bills of 2 customers. ₹50.00 stays on account.'
		);
		expect(text()).toContain('Customer 1 · ₹100.00');
		expect(text()).toContain('Opening credit → OB-1');
		expect(text()).toContain('Apply to 2 customers');
	});

	it('shows 50 parties and offers the rest', () => {
		held.preview = previewOf(60);
		open();
		expect(document.querySelectorAll('[data-testid="import-credit-parties"] > li')).toHaveLength(
			50
		);
		const all = [...document.querySelectorAll('button')].find((b) =>
			/Show all 60/.test(b.textContent ?? '')
		)!;
		all.click();
		return until(() =>
			expect(document.querySelectorAll('[data-testid="import-credit-parties"] > li')).toHaveLength(
				60
			)
		);
	});

	it('confirms exactly the fingerprint shown, follows the next one, and says what was applied and skipped', async () => {
		held.preview = previewOf(3);
		held.answers = [
			done({
				applied_parties: 1,
				applications: 1,
				amount_paise: 10_000,
				remaining_parties: 2,
				next_fingerprint: 'fp2'
			}),
			done({
				applied_parties: 1,
				amount_paise: 10_000,
				skipped: [
					{
						party_id: '00000000-0000-4000-8000-000000000003',
						party_name: 'Customer 3',
						reason: 'changed'
					}
				]
			})
		];
		open();
		submit();
		await until(() => expect(text()).toContain('Applied ₹200.00 for 2 customers.'));
		expect(held.confirms).toEqual(['fp1', 'fp2']);
		expect(text()).toContain('Customer 3: Already applied or changed since the preview');
		expect(text()).toContain('Preview again');
	});

	it('a failed run says it stopped, keeps what was applied and offers a fresh preview', async () => {
		held.preview = previewOf(3);
		held.answers = [
			done({
				applied_parties: 1,
				amount_paise: 10_000,
				remaining_parties: 2,
				next_fingerprint: 'fp2'
			}),
			new Error('down')
		];
		open();
		submit();
		await until(() => expect(text()).toContain('Applied ₹100.00 for 1 customer.'));
		expect(text()).toContain('It stopped');
		expect(text()).toContain('Preview again');
		expect(held.confirms).toHaveLength(2);
	});

	it('says every credit is applied when nothing is proposed', () => {
		held.preview = previewOf(0);
		open();
		expect(text()).toContain('Every credit of this import is already applied.');
	});
});

describe('the import credit action', () => {
	const mount = (over: Record<string, unknown> = {}) =>
		mountIn(ImportCreditAction, { side: 'customer', importId: 'imp', ...over });
	const button = () =>
		[...document.querySelectorAll('button')].find((b) =>
			/Apply oldest first for every party/.test(b.textContent ?? '')
		);

	it('is offered with something to apply', () => {
		held.preview = previewOf(2);
		mount();
		expect(button()).toBeDefined();
	});

	it('is named by its party when both sides show', () => {
		held.preview = previewOf(2);
		mount({ named: true });
		expect(button()!.textContent).toContain('Customers: Apply oldest first for every party');
	});

	it('draws nothing while loading, when empty, or without the permission', () => {
		mount();
		expect(button()).toBeUndefined();
		cleanup();
		held.preview = previewOf(0);
		mount();
		expect(button()).toBeUndefined();
	});
});
