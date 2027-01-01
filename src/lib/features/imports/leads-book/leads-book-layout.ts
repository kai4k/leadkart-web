/**
 * The company's leads workbook as the book reader takes it (`book/book.ts`): a Read me of version 1, a Team sheet to
 * look names up in, the Leads sheet and the Follow-ups sheet that names its leads, and a Lists sheet of dropdown values
 * that is ignored. The sheets are `WORKBOOK_SHEETS.leads` and `.lead_follow_ups`; this file adds what the book does
 * once a sheet is read (`finish`): who owns a lead, who made a call, and a call's own key. Pure.
 */
import {
	WORKBOOK_SHEETS,
	type BookFinish,
	type BookSpec,
	type FinishRow
} from '../workbook/workbook-sheets.ts';
import { followUpSourceKeys } from './follow-up-keys.ts';
import { MORE_THAN_ONE, teamLookup } from './team.ts';

const TEAM = 'Team';
const LEADS = WORKBOOK_SHEETS.leads;
const FOLLOW_UPS = WORKBOOK_SHEETS.lead_follow_ups;

/** A row with the mobile or email of the Team member its name column names, unless the row already gives one. */
function withMember(
	{ number, row, warnings }: FinishRow,
	sheet: string,
	member: { name: string; mobile: string; email: string },
	find: ReturnType<typeof teamLookup>
): Pick<FinishRow, 'row' | 'warnings'> {
	const name = row[member.name] ?? '';
	if (!name || row[member.mobile] || row[member.email]) return { row, warnings };
	const found = find(name);
	if (found === MORE_THAN_ONE)
		return {
			row,
			warnings: [
				...warnings,
				`${sheet} row ${number}: "${name}" is named more than once in the Team sheet with different contact details, so no member is named`
			]
		};
	if (!found)
		return {
			row,
			warnings: [
				...warnings,
				`${sheet} row ${number}: "${name}" is not a member of the Team sheet, so no member is named`
			]
		};
	return {
		row: {
			...row,
			...(found.mobile ? { [member.mobile]: found.mobile } : {}),
			...(found.email ? { [member.email]: found.email } : {})
		},
		warnings
	};
}

/** The Leads sheet: the owner by name resolves through Team. */
const leadsFinish: BookFinish = (rows, { lookups }) => {
	const find = teamLookup(lookups.get(TEAM) ?? []);
	return rows.map((row) =>
		withMember(
			row,
			LEADS.sheet,
			{ name: 'owner_name', mobile: 'owner_mobile', email: 'owner_email' },
			find
		)
	);
};

/** The Follow-ups sheet: a key per call, who called through Team, and a warning for a call on a lead the Leads sheet lacks. */
const followUpsFinish: BookFinish = (rows, { lookups, sheets }) => {
	const find = teamLookup(lookups.get(TEAM) ?? []);
	const keys = followUpSourceKeys(rows.map((r) => r.row));
	// the Leads sheet of this file, when it has one: a lead it does not hold may already be in LeadKart, so it only warns
	const leads = sheets.get('leads');
	const known = new Set((leads ?? []).map((lead) => lead.row.source_key));
	return rows.map((row, i) => {
		const made = withMember(
			{ ...row, row: { ...row.row, source_key: keys[i] ?? '' } },
			FOLLOW_UPS.sheet,
			{ name: 'by_name', mobile: 'by_mobile', email: 'by_email' },
			find
		);
		const lead = row.row.lead_key;
		return leads && lead && !known.has(lead)
			? {
					...made,
					warnings: [
						...made.warnings,
						`${FOLLOW_UPS.sheet} row ${row.number}: no lead ${JSON.stringify(lead)} in the Leads sheet; it must already be in LeadKart or the row waits for it`
					]
				}
			: made;
	});
};

export const LEADS_BOOK: BookSpec = {
	readme: 'Read me',
	versionHeader: 'Workbook version',
	version: '1',
	sheets: [
		{
			key: 'leads',
			sheet: LEADS.sheet,
			columns: LEADS.columns,
			kind: 'leads',
			finish: leadsFinish
		},
		{
			key: 'lead_follow_ups',
			sheet: FOLLOW_UPS.sheet,
			columns: FOLLOW_UPS.columns,
			kind: 'lead_follow_ups',
			linkParent: { sheet: LEADS.sheet, column: 'Source key' },
			finish: followUpsFinish
		}
	],
	lookups: [{ sheet: TEAM, columns: ['Name', 'Mobile', 'Email'] }],
	ignored: ['Lists'],
	words: {
		title: 'Import the leads workbook',
		hint: 'The leads workbook (.xlsx): its Leads, then its Follow-ups; a Team sheet names the owners',
		template: '/import-templates/leads.xlsx'
	}
};
