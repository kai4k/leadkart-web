/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `crm` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const GstStateCode = /*#__PURE__*/ z.enum([
	'01',
	'02',
	'03',
	'04',
	'05',
	'06',
	'07',
	'08',
	'09',
	'10',
	'11',
	'12',
	'13',
	'14',
	'15',
	'16',
	'17',
	'18',
	'19',
	'20',
	'21',
	'22',
	'23',
	'24',
	'26',
	'27',
	'29',
	'30',
	'31',
	'32',
	'33',
	'34',
	'35',
	'36',
	'37',
	'38',
	'97'
]);
export const CreateLeadRequest = /*#__PURE__*/ z.object({
	contact_name: z.string().max(200),
	phone_e164: z.string(),
	city: z.string().optional(),
	district: z.string().optional(),
	state_code: GstStateCode.optional(),
	pincode: z.string(),
	business_type: z.enum(['PCD', 'ThirdParty']).optional(),
	medicine_system: z.enum(['Allopathic', 'Ayurvedic']).optional(),
	assignee_membership_id: z.string().uuid().optional()
});
export const CreateLeadResponse = /*#__PURE__*/ z.object({ id: z.string().uuid() }).passthrough();
export const CrmLeadDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		source: z.enum(['purchased', 'manual']),
		stage: z.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost']),
		temperature: z.enum(['hot', 'warm', 'cold', 'dead']),
		contact_name: z.string(),
		phone_e164: z.string(),
		city: z.string().optional(),
		district: z.string().optional(),
		state_code: GstStateCode.optional(),
		state: z.string().optional(),
		pincode: z.string().optional(),
		business_type: z.enum(['', 'PCD', 'ThirdParty']).optional(),
		medicine_system: z.enum(['', 'Allopathic', 'Ayurvedic']).optional(),
		order_value: z.enum(['', 'Below5000', 'Upto25000', 'Upto50000', 'Above50000']).optional(),
		buy_timeline: z.enum(['', 'WithinWeek', 'Within15Days', 'WithinMonth']).optional(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_verified: z.boolean(),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		extra_profile: z.object({}).partial().passthrough().optional(),
		assignee_membership_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true }).optional(),
		source_purchase_id: z.string().uuid().optional(),
		source_platform_lead_id: z.string().uuid().optional(),
		converted_at: z.string().datetime({ offset: true }).optional(),
		converted_by_membership_id: z.string().uuid().optional(),
		lost_at: z.string().datetime({ offset: true }).optional(),
		lost_by_membership_id: z.string().uuid().optional(),
		lost_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid().optional(),
		profile_updated_at: z.string().datetime({ offset: true }).optional(),
		profile_updated_by_membership_id: z.string().uuid().optional()
	})
	.passthrough();
export const ListLeadsResponse = /*#__PURE__*/ z
	.object({ items: z.array(CrmLeadDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
export const UpdateLeadRequest = /*#__PURE__*/ z
	.object({
		contact_name: z.string().max(200),
		phone_e164: z.string(),
		city: z.string(),
		district: z.string(),
		state_code: z.union([GstStateCode, z.string()]),
		pincode: z.string(),
		business_type: z.enum(['', 'PCD', 'ThirdParty']),
		medicine_system: z.enum(['', 'Allopathic', 'Ayurvedic'])
	})
	.partial();
export const AssignLeadRequest = /*#__PURE__*/ z
	.object({ assignee_membership_id: z.string().uuid(), reason: z.string().optional() })
	.passthrough();
export const AssignLeadResponse = /*#__PURE__*/ z
	.object({
		assignment_id: z.string().uuid().optional(),
		assignee_membership_id: z.string().uuid()
	})
	.passthrough();
export const HandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: z.string().uuid(),
		leads_by_stage: z.record(z.string(), z.number().int()),
		pending_reminders: z.number().int()
	})
	.passthrough();
export const BulkAssignLeadsRequest = /*#__PURE__*/ z
	.object({
		to_assignee_membership_id: z.string().uuid(),
		reason: z.string().max(1000),
		lead_ids: z.array(z.string().uuid()).max(500).optional(),
		from_assignee_membership_id: z.string().uuid().optional(),
		from_batch_id: z.string().uuid().optional(),
		stages: z
			.array(z.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost']))
			.optional()
	})
	.passthrough();
export const BulkAssignLeadsResponse = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid(),
		assigned: z.number().int(),
		skipped: z.array(
			z
				.object({ lead_id: z.string().uuid(), code: z.enum(['lead_not_found', 'lead_moved']) })
				.passthrough()
		),
		remaining: z.number().int()
	})
	.passthrough();
export const ChangeStageRequest = /*#__PURE__*/ z
	.object({
		new_stage: z.enum(['new', 'contacted', 'interested', 'negotiation']),
		reason: z.string().optional()
	})
	.passthrough();
export const ChangeTemperatureRequest = /*#__PURE__*/ z
	.object({ new_temperature: z.enum(['hot', 'warm', 'cold', 'dead']) })
	.passthrough();
export const LeadAssignmentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		lead_id: z.string().uuid(),
		previous_assignee_membership_id: z.string().uuid().optional(),
		assignee_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid().optional(),
		by_support: z.boolean().optional(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListLeadAssignmentsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(LeadAssignmentDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const LeadReminderAssignmentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		reminder_id: z.string().uuid(),
		lead_id: z.string().uuid(),
		previous_assignee_membership_id: z.string().uuid(),
		assignee_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid().optional(),
		by_support: z.boolean().optional(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListLeadReminderAssignmentsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(LeadReminderAssignmentDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const ReminderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		lead_id: z.string().uuid(),
		assigned_to_membership_id: z.string().uuid(),
		responsible_membership_id: z.string().uuid().optional(),
		created_by_membership_id: z.string().uuid().optional(),
		source_call_log_id: z.string().uuid().optional(),
		type: z.enum(['callback', 'mature_lead', 'manual']),
		state: z.enum(['pending', 'sent', 'cancelled']),
		due_at: z.string().datetime({ offset: true }),
		notes: z.string().optional(),
		sent_at: z.string().datetime({ offset: true }).optional(),
		marked_sent_by_membership_id: z.string().uuid().optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancelled_by_membership_id: z.string().uuid().optional(),
		cancel_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListRemindersResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ReminderDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const LeadCallDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		lead_id: z.string().uuid(),
		outcome: z.string(),
		notes: z.string().optional(),
		logged_by_membership_id: z.string().uuid(),
		logged_at: z.string().datetime({ offset: true }),
		callback_window_start_at: z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const ListLeadCallsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(LeadCallDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const LogCallRequest = /*#__PURE__*/ z
	.object({
		outcome: z.enum([
			'connected',
			'no_answer',
			'busy',
			'wrong_number',
			'not_interested',
			'interested',
			'callback_requested',
			'converted',
			'other'
		]),
		notes: z.string().optional()
	})
	.passthrough();
export const LogCallResponse = /*#__PURE__*/ z.object({ call_id: z.string().uuid() }).passthrough();
export const LoseLeadRequest = /*#__PURE__*/ z.object({ reason: z.string() }).passthrough();
export const CreateReminderRequest = /*#__PURE__*/ z
	.object({
		assigned_to_membership_id: z.string().uuid(),
		due_at: z.string().datetime({ offset: true }),
		notes: z.string().optional()
	})
	.passthrough();
export const CreateReminderResponse = /*#__PURE__*/ z
	.object({ reminder_id: z.string().uuid() })
	.passthrough();
export const CancelReminderRequest = /*#__PURE__*/ z.object({ reason: z.string() }).passthrough();

export { ErrorResponse };
