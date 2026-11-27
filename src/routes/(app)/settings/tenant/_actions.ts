/**
 * The one save path of the five tenant-settings actions: authorise → validate → PATCH → map the
 * answer. Each section's `+page.server.ts` is `{ default: saveTenantSection('<section>') }`: the
 * helper RETURNS the action, so the walker proves it once (its returned function holds the
 * positional contract: `formData()`, then the guard, then `if (refused) return refused;`, nothing
 * else before the guard) and every page only names its section as a literal.
 *
 * The permission per section is the one table in `config/tenant-sections.ts` (what Go's route
 * requires). The check runs before any write to Go; Go stays the enforcer.
 * Go's PATCH routes are full-replace, so the gateway (`features/tenant/server.ts`) always sends
 * every field; field errors come back keyed by field (nested keys dotted) and land on the form.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { TENANT_SECTION_PERMISSION } from '#lib/config/tenant-sections.ts';
import {
	authoriseAction,
	failForm,
	failFromGo,
	failOutage,
	zodFieldMessages
} from '#lib/server/form-action.ts';
import { formInt } from '#lib/server/form-int.ts';
import {
	EXPECTED_VERSION_FIELD,
	LOADED_VALUES_FIELD,
	type TenantRebase
} from '#lib/features/tenant/version-field.ts';
import {
	loadTenant,
	ownTenantId,
	patchTenant,
	tenantConflictVersion,
	TENANT_SECTIONS,
	type TenantSection,
	type TenantSectionBodies
} from '#lib/features/tenant/server.ts';
import type { Tenant } from '#lib/features/tenant/types.ts';
import { rebaseSection, tenantSectionValues } from '#lib/features/tenant/view-models.ts';

const text = (fd: FormData, key: string): string => (fd.get(key) ?? '').toString();
const toBool = (fd: FormData, key: string): boolean => text(fd, key) === 'on';

/** What each section's form submits, as the payload the gateway validates and sends. */
const SECTION_FORMS: { [S in TenantSection]: (fd: FormData) => TenantSectionBodies[S] } = {
	profile: (fd) => ({ legal_name: text(fd, 'legal_name'), display_name: text(fd, 'display_name') }),
	statutory: (fd) => ({
		gst_number: text(fd, 'gst_number'),
		pan_number: text(fd, 'pan_number'),
		drug_licence_number: text(fd, 'drug_licence_number')
	}),
	'admin-contact': (fd) => ({
		phone: text(fd, 'phone'),
		address: {
			street: text(fd, 'address.street'),
			city: text(fd, 'address.city'),
			district: text(fd, 'address.district'),
			state: text(fd, 'address.state'),
			state_code: text(fd, 'address.state_code'),
			pincode: text(fd, 'address.pincode')
		}
	}),
	'display-preferences': (fd) => ({
		locale: text(fd, 'locale'),
		time_zone: text(fd, 'time_zone'),
		date_format: text(fd, 'date_format'),
		currency: text(fd, 'currency')
	}),
	settings: (fd) => ({
		password_policy: {
			// digits only (`formInt`): `1e1`, `0x10` or an empty field is refused by the schema, never read as a number
			min_length: formInt(fd, 'min_length'),
			require_uppercase: toBool(fd, 'require_uppercase'),
			require_lowercase: toBool(fd, 'require_lowercase'),
			require_digit: toBool(fd, 'require_digit'),
			require_symbol: toBool(fd, 'require_symbol'),
			max_failed_attempts: formInt(fd, 'max_failed_attempts'),
			lockout_minutes: formInt(fd, 'lockout_minutes')
		}
	})
};

export function saveTenantSection<S extends TenantSection>(section: S) {
	return async (event: RequestEvent) => {
		const form = await event.request.formData();
		const refused = await authoriseAction(event, form, TENANT_SECTION_PERMISSION[section], () =>
			SECTION_FORMS[section](form)
		);
		if (refused) return refused;
		const { cookies } = event;
		const payload = SECTION_FORMS[section](form);

		const parsed = TENANT_SECTIONS[section].schema.safeParse(payload);
		if (!parsed.success) {
			return failForm(422, { values: payload, fieldMessages: zodFieldMessages(parsed.error) });
		}

		// What was validated is what is sent, with the version the form was loaded at. Every section form posts it
		// (`TenantSectionForm`): a form without one would write last-write-wins over another admin, so it is refused.
		const loadedAt = formInt(form, EXPECTED_VERSION_FIELD);
		if (Number.isNaN(loadedAt)) {
			return failForm(422, { values: payload, formErrorKey: CONFLICT_RELOAD_KEY });
		}
		const tenantId = ownTenantId(cookies);
		const call = await patchTenant(
			cookies,
			tenantId,
			section,
			parsed.data as TenantSectionBodies[S],
			loadedAt
		);
		if (!call.ok) return failOutage(call, payload);
		if (call.resp.ok) return { success: true as const };
		if (call.resp.status === 409 && (await tenantConflictVersion(call.resp)) !== null) {
			return conflictAnswer(event, section, tenantId, form, payload);
		}
		return failFromGo(call.resp, payload);
	};
}

/** The banner when a conflict cannot be rebased here: the form keeps what was typed, and a reload shows the rest. */
const CONFLICT_RELOAD_KEY = 'pages.tenant.conflict.reload';

/** What the form was loaded with (posted by `TenantSectionForm`), or null when it is missing or not an object. */
function loadedValuesOf(form: FormData): object | null {
	try {
		const parsed: unknown = JSON.parse(text(form, LOADED_VALUES_FIELD));
		return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

/**
 * Another admin saved this section since the form loaded (409 `tenant_version_conflict`). The PATCH is full-replace,
 * so adopting Go's version over the person's whole form would silently revert the other admin's fields (the lost
 * update C5-1 exists to prevent). Instead: re-read the company, keep only the fields the person changed from what the
 * form loaded, take every other field as it is now, mark on the form what moved, and rebase the next save on the
 * company as re-read (its version and values together). Without the loaded values or the re-read nothing is
 * rebased: the version stays stale, so a second save is refused again, and the banner asks for a reload.
 */
async function conflictAnswer<S extends TenantSection>(
	event: RequestEvent,
	section: S,
	tenantId: string,
	form: FormData,
	payload: TenantSectionBodies[S]
) {
	const loaded = loadedValuesOf(form);
	let now: Tenant | null;
	try {
		const read = await loadTenant(event.cookies, tenantId, { scoped: false });
		now = read.status === 'ok' ? read.tenant : null;
	} catch {
		now = null;
	}
	if (!loaded || !now) {
		return failForm(409, { values: payload, formErrorKey: CONFLICT_RELOAD_KEY });
	}
	const current = tenantSectionValues(section, now);
	type Values = typeof current;
	// `full` completes the typed body to the section's whole shape: the same shape `tenantSectionValues` reads
	const typed = (TENANT_SECTIONS[section].full as (b: TenantSectionBodies[S]) => unknown)(
		payload
	) as Values;
	// the posted loaded values are only compared with, never sent: a wrong shape reads as "everything was edited"
	const merged = rebaseSection(loaded as Values, typed, current);
	return failForm(
		409,
		{
			values: merged.values,
			formErrorKey: 'errors.code.tenant_version_conflict',
			fieldKeys: {
				...Object.fromEntries(
					merged.changedElsewhere.map((f) => [f, 'pages.tenant.conflict.changedElsewhere'])
				),
				...Object.fromEntries(
					merged.bothChanged.map((f) => [f, 'pages.tenant.conflict.bothChanged'])
				)
			}
		},
		{ rebase: { version: now.version, values: current } satisfies TenantRebase }
	);
}
