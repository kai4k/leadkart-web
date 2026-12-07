/**
 * The activation result's rows, file and wording: everyone is named from Go's answers (never the loaded pages), a
 * person who keeps their sign-in has no password and the list says why, and the file is named by the day.
 */
import { describe, expect, it } from 'vitest';
import { CalendarDate } from '@internationalized/date';
import { fake } from '../../../support/fake/vitest.ts';
import { ActivatedUserDto, SkippedUserDto } from '../../../../src/lib/api/generated/openapi-zod.ts';
import {
	activationCsv,
	activationFileName,
	activationRows,
	activationSummary,
	activationTitle
} from '#lib/features/users/view-models-activation.ts';

const BOM = '﻿';
const lines = (csv: string) => csv.slice(BOM.length).split('\r\n');

describe('activation rows', () => {
	it('a person who existed has no password and says why', () => {
		const rows = activationRows([
			fake(ActivatedUserDto, {
				name: 'Asha Verma',
				email: 'asha@sunrise.in',
				temporary_password: 'Tmp-Asha-1234567',
				person_existed: false
			}),
			fake(ActivatedUserDto, {
				name: 'Ravi Nair',
				email: 'ravi@sunrise.in',
				temporary_password: undefined,
				person_existed: true
			})
		]);
		expect(rows[0]).toMatchObject({ name: 'Asha Verma', temporaryPassword: 'Tmp-Asha-1234567' });
		expect(rows[1]).toMatchObject({ name: 'Ravi Nair', personExisted: true });
		expect(rows[1].temporaryPassword).toBeUndefined();
		expect(lines(activationCsv(rows))).toEqual([
			'Name,Email,Temporary password,Note',
			'Asha Verma,asha@sunrise.in,Tmp-Asha-1234567,',
			'Ravi Nair,ravi@sunrise.in,,Signs in with their existing password',
			''
		]);
	});

	it('names every activated member without a roster', () => {
		// "Activate all" over 120 members takes three calls; nobody is looked up in the loaded pages
		const call = (from: number, n: number) =>
			Array.from({ length: n }, (_, i) =>
				fake(ActivatedUserDto, {
					membership_id: `00000000-0000-4000-8000-${String(from + i).padStart(12, '0')}`
				})
			);
		const answers = [...call(0, 50), ...call(50, 50), ...call(100, 20)];
		const rows = activationRows(answers);
		expect(rows).toHaveLength(120);
		for (const [i, row] of rows.entries()) {
			expect(row.membershipId).toBe(answers[i].membership_id);
			expect(row.name).toBe(answers[i].name);
			expect(row.email).toBe(answers[i].email);
			expect(row.name).not.toBe('');
			expect(row.email).not.toBe('');
		}
	});

	it('names the file by the day', () => {
		expect(activationFileName(new CalendarDate(2026, 12, 7))).toBe(
			'leadkart-activated-members-2026-12-07.csv'
		);
	});
});

describe('activation wording', () => {
	it('counts the activated members in the title', () => {
		expect(activationTitle(0)).toBe('No members activated');
		expect(activationTitle(1)).toBe('1 member activated');
		expect(activationTitle(3)).toBe('3 members activated');
	});

	// review M5: Go names each skipped member; a name the caller holds stands in only where Go sent none, and a member
	// nobody can name is "A member", never their membership id
	it('says why each skipped member stayed, by the name Go sent, else the name held, never the id', () => {
		const codes = [
			['not_inactive', 'Already active'],
			['left', 'Has left: reactivate them instead'],
			['not_found', 'No longer in your company'],
			['insufficient_rank', "You can't activate this member"],
			['forbidden', "You can't activate this member"],
			['changed', 'Changed while activating: try again']
		] as const;
		const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
		const skipped = codes.map(([code], i) =>
			fake(SkippedUserDto, {
				membership_id: id(i),
				code,
				name: i === 1 ? 'Ravi Kumar' : undefined,
				email: undefined
			})
		);
		const names = new Map([[id(0), 'Asha Verma']]);
		const summary = activationSummary(
			{ activated: 2, skipped, notAllowed: 0, remaining: 0 },
			(id) => names.get(id)
		);
		const named = ['Asha Verma', 'Ravi Kumar'];
		expect(summary.skipped).toEqual(
			codes.map(([, why], i) => ({ name: named[i] ?? 'A member', why }))
		);
		expect(summary.message).toBe('2 members activated, 6 skipped');
		expect(summary.variant).toBe('warning');
		expect(
			activationSummary({ activated: 1, skipped: [], notAllowed: 0, remaining: 0 }, () => undefined)
		).toMatchObject({ message: '1 member activated', variant: 'success' });
	});

	// review M-2: "Activate all" leaves alone the switched-off members above the caller; the result says how many
	it('says how many switched-off members are outside what the caller may activate', () => {
		expect(
			activationSummary({ activated: 9, skipped: [], notAllowed: 3, remaining: 0 }, () => undefined)
		).toMatchObject({
			message: '9 members activated, 3 switched-off members are outside what you may activate',
			variant: 'warning'
		});
		expect(
			activationSummary({ activated: 0, skipped: [], notAllowed: 1, remaining: 0 }, () => undefined)
				.message
		).toBe('0 members activated, 1 switched-off member is outside what you may activate');
	});

	// review M6: a run that stopped with members left over says how many still wait
	it('says how many switched-off members still wait when the run stopped early', () => {
		expect(
			activationSummary({ activated: 0, skipped: [], notAllowed: 0, remaining: 4 }, () => undefined)
		).toMatchObject({ message: '0 members activated, 4 still waiting', variant: 'warning' });
	});
});
