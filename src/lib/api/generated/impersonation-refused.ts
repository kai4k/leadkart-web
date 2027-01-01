/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The operations of leadkart-go/api/openapi.yaml by name, and those it marks `x-impersonation-refused`.
 * Written by scripts/openapi/generate-zod.mjs.
 */
export type Operation =
	| 'POST /v1/auth/login'
	| 'GET /v1/auth/login/challenges'
	| 'POST /v1/auth/login/companies'
	| 'POST /v1/auth/login/company'
	| 'POST /v1/auth/login/mfa'
	| 'POST /v1/auth/login/mfa/enrolment'
	| 'POST /v1/auth/login/mfa/enrolment/confirmation'
	| 'POST /v1/auth/step-up'
	| 'GET /v1/auth/me/mfa'
	| 'POST /v1/auth/me/mfa/enrolment'
	| 'POST /v1/auth/me/mfa/enrolment/confirmation'
	| 'POST /v1/auth/me/mfa/recovery-codes'
	| 'POST /v1/auth/company-switches'
	| 'POST /v1/auth/refresh'
	| 'POST /v1/auth/logout'
	| 'POST /v1/auth/change-password'
	| 'GET /v1/auth/me/capabilities'
	| 'GET /v1/auth/me/preferences'
	| 'PUT /v1/auth/me/preferences'
	| 'GET /v1/auth/me/activity'
	| 'GET /v1/saved-views'
	| 'POST /v1/saved-views'
	| 'PATCH /v1/saved-views/{viewId}'
	| 'POST /v1/saved-views/{viewId}/archivals'
	| 'PUT /v1/saved-view-defaults'
	| 'GET /v1/auth/sessions'
	| 'DELETE /v1/auth/sessions'
	| 'DELETE /v1/auth/sessions/{familyId}'
	| 'GET /v1/tenants'
	| 'POST /v1/tenants'
	| 'GET /v1/tenants/{tenantId}'
	| 'PATCH /v1/tenants/{tenantId}/profile'
	| 'PATCH /v1/tenants/{tenantId}/statutory'
	| 'GET /v1/tenants/{tenantId}/drug-licences'
	| 'POST /v1/tenants/{tenantId}/drug-licences'
	| 'PUT /v1/tenants/{tenantId}/drug-licences/{licenceId}'
	| 'POST /v1/tenants/{tenantId}/drug-licences/{licenceId}/deactivations'
	| 'POST /v1/tenants/{tenantId}/drug-licences/{licenceId}/activations'
	| 'PATCH /v1/tenants/{tenantId}/admin-contact'
	| 'PATCH /v1/tenants/{tenantId}/settings'
	| 'PATCH /v1/tenants/{tenantId}/display-preferences'
	| 'POST /v1/tenants/{tenantId}/suspend'
	| 'POST /v1/tenants/{tenantId}/activate'
	| 'GET /v1/tenants/{tenantId}/audit/events'
	| 'GET /v1/users'
	| 'POST /v1/users'
	| 'GET /v1/users/search'
	| 'GET /v1/users/names'
	| 'GET /v1/users/{userId}'
	| 'GET /v1/users/{userId}/reporting-history'
	| 'PATCH /v1/users/{userId}/profile'
	| 'PUT /v1/users/{userId}/employment-details'
	| 'GET /v1/users/{userId}/handover-previews'
	| 'POST /v1/users/{userId}/switch-offs'
	| 'POST /v1/users/{userId}/departures'
	| 'POST /v1/users/{userId}/handover-retries'
	| 'POST /v1/users/{userId}/reactivate'
	| 'POST /v1/users/activations'
	| 'POST /v1/users/bulk'
	| 'POST /v1/users/{userId}/roles'
	| 'DELETE /v1/users/{userId}/roles/{roleId}'
	| 'PATCH /v1/users/{userId}/permission-overrides'
	| 'PUT /v1/users/{userId}/manager'
	| 'DELETE /v1/users/{userId}/manager'
	| 'GET /v1/users/{userId}/documents'
	| 'POST /v1/users/{userId}/documents'
	| 'POST /v1/users/{userId}/documents/{documentId}/archivals'
	| 'POST /v1/users/{userId}/documents/{documentId}/export'
	| 'POST /v1/users/{userId}/password-resets'
	| 'PUT /v1/users/{userId}/email'
	| 'POST /v1/users/{userId}/reports/transfer'
	| 'GET /v1/roles'
	| 'POST /v1/roles'
	| 'GET /v1/roles/{roleId}'
	| 'PATCH /v1/roles/{roleId}'
	| 'POST /v1/roles/{roleId}/deactivate'
	| 'POST /v1/roles/{roleId}/reactivate'
	| 'PATCH /v1/roles/{roleId}/parent'
	| 'PUT /v1/roles/{roleId}/permissions'
	| 'POST /v1/roles/{roleId}/permissions/grant'
	| 'POST /v1/roles/{roleId}/permissions/revoke'
	| 'GET /v1/platform/tenants'
	| 'GET /v1/platform/persons/{personId}'
	| 'GET /v1/platform/persons/{personId}/memberships'
	| 'PATCH /v1/platform/persons/{personId}/profile'
	| 'POST /v1/platform/persons/{personId}/global-suspend'
	| 'POST /v1/platform/persons/{personId}/lift-global-suspension'
	| 'POST /v1/platform/persons/{personId}/password-resets'
	| 'PUT /v1/platform/persons/{personId}/email'
	| 'POST /v1/platform/persons/{personId}/mfa-resets'
	| 'GET /v1/platform/email-change-requests'
	| 'GET /v1/platform/email-change-requests/{requestId}'
	| 'POST /v1/platform/email-change-requests/{requestId}/approve'
	| 'POST /v1/platform/email-change-requests/{requestId}/deny'
	| 'GET /v1/platform/persons'
	| 'GET /v1/platform/audit/access'
	| 'GET /v1/platform/stats'
	| 'POST /v1/platform/impersonation/sessions'
	| 'GET /v1/platform/impersonation/sessions'
	| 'DELETE /v1/platform/impersonation/sessions/{sessionId}'
	| 'GET /v1/search'
	| 'GET /v1/search/records'
	| 'POST /v1/permission-requests'
	| 'GET /v1/permission-requests'
	| 'GET /v1/permission-requests/{requestId}'
	| 'POST /v1/permission-requests/{requestId}/approve'
	| 'POST /v1/permission-requests/{requestId}/deny'
	| 'POST /v1/permission-requests/{requestId}/cancel'
	| 'POST /v1/email-change-requests'
	| 'GET /v1/email-change-requests'
	| 'GET /v1/email-change-requests/{requestId}'
	| 'POST /v1/email-change-requests/{requestId}/approve'
	| 'POST /v1/email-change-requests/{requestId}/deny'
	| 'POST /v1/email-change-requests/{requestId}/cancel'
	| 'POST /v1/platform/unverified-contacts/bulk'
	| 'GET /v1/platform/contact-uploads'
	| 'GET /v1/platform/contact-uploads/{id}'
	| 'POST /v1/platform/contact-uploads/{id}/approvals'
	| 'POST /v1/platform/unverified-contacts'
	| 'GET /v1/platform/unverified-contacts'
	| 'GET /v1/platform/unverified-contacts/{id}'
	| 'PATCH /v1/platform/unverified-contacts/{id}'
	| 'POST /v1/platform/unverified-contacts/{id}/do-not-contact'
	| 'POST /v1/platform/unverified-contacts/{id}/do-not-contact/lift'
	| 'POST /v1/platform/unverified-contacts/{id}/calls'
	| 'GET /v1/platform/unverified-contacts/{id}/calls'
	| 'POST /v1/platform/unverified-contacts/{id}/verify'
	| 'POST /v1/platform/unverified-contacts/{id}/reject'
	| 'GET /v1/marketplace/leads'
	| 'GET /v1/marketplace/leads/{leadId}'
	| 'GET /v1/marketplace/purchases'
	| 'POST /v1/marketplace/purchases'
	| 'POST /v1/marketplace/checkouts'
	| 'GET /v1/marketplace/purchases/{purchaseId}'
	| 'POST /v1/marketplace/purchases/{purchaseId}/retry'
	| 'GET /v1/lead-wallet'
	| 'GET /v1/lead-wallet/entries'
	| 'GET /v1/platform/lead-entitlements'
	| 'GET /v1/platform/lead-entitlements/{tenantId}'
	| 'PUT /v1/platform/lead-entitlements/{tenantId}'
	| 'GET /v1/platform/catalogue/leads'
	| 'GET /v1/platform/catalogue/leads/{id}'
	| 'PATCH /v1/platform/catalogue/leads/{id}'
	| 'POST /v1/platform/catalogue/leads/{id}/unlist'
	| 'POST /v1/platform/catalogue/leads/{id}/relist'
	| 'POST /v1/platform/catalogue/leads/{id}/reverifications'
	| 'GET /v1/platform/catalogue/tiers'
	| 'PUT /v1/platform/catalogue/tiers/{tierId}'
	| 'GET /v1/platform/catalogue/discount-rules'
	| 'PUT /v1/platform/catalogue/discount-rules'
	| 'GET /v1/inventory/reports/stock-summaries'
	| 'POST /v1/inventory/reports/stock-summaries/export'
	| 'GET /v1/inventory/reports/stock-positions'
	| 'POST /v1/inventory/reports/stock-positions/export'
	| 'GET /v1/inventory/reports/near-expiries'
	| 'POST /v1/inventory/reports/near-expiries/export'
	| 'POST /v1/inventory/products'
	| 'GET /v1/inventory/products'
	| 'POST /v1/inventory/products/export'
	| 'POST /v1/inventory/products/bulk'
	| 'GET /v1/inventory/batches'
	| 'GET /v1/inventory/movements'
	| 'POST /v1/inventory/batches/export'
	| 'POST /v1/inventory/batches/bulk'
	| 'POST /v1/inventory/products/bulk/retry'
	| 'POST /v1/inventory/batches/bulk/retry'
	| 'GET /v1/inventory/products/{productId}'
	| 'PATCH /v1/inventory/products/{productId}'
	| 'POST /v1/inventory/products/{productId}/corrections'
	| 'POST /v1/inventory/products/{productId}/deactivate'
	| 'POST /v1/inventory/products/{productId}/reactivate'
	| 'POST /v1/inventory/products/deactivations'
	| 'POST /v1/inventory/products/reactivations'
	| 'GET /v1/inventory/product-categories'
	| 'GET /v1/inventory/products/{productId}/movements'
	| 'POST /v1/inventory/products/{productId}/batches'
	| 'GET /v1/inventory/products/{productId}/batches'
	| 'GET /v1/inventory/products/{productId}/fefo-batches'
	| 'GET /v1/inventory/batches/{batchId}'
	| 'PATCH /v1/inventory/batches/{batchId}'
	| 'POST /v1/inventory/batches/{batchId}/corrections'
	| 'POST /v1/inventory/batches/{batchId}/block'
	| 'POST /v1/inventory/batches/{batchId}/unblock'
	| 'POST /v1/inventory/batches/{batchId}/movements'
	| 'GET /v1/inventory/batches/{batchId}/movements'
	| 'POST /v1/inventory/adjustment-requests'
	| 'GET /v1/inventory/adjustment-requests'
	| 'GET /v1/inventory/adjustment-requests/{requestId}'
	| 'POST /v1/inventory/adjustment-requests/{requestId}/approve'
	| 'POST /v1/inventory/adjustment-requests/{requestId}/reject'
	| 'POST /v1/inventory/adjustment-requests/{requestId}/cancel'
	| 'POST /v1/inventory/stock-counts'
	| 'GET /v1/inventory/stock-counts'
	| 'GET /v1/inventory/stock-counts/{countId}'
	| 'PUT /v1/inventory/stock-counts/{countId}/lines'
	| 'POST /v1/inventory/stock-counts/{countId}/submissions'
	| 'POST /v1/inventory/stock-counts/{countId}/reject'
	| 'POST /v1/inventory/stock-counts/{countId}/approve'
	| 'POST /v1/inventory/stock-counts/{countId}/cancel'
	| 'GET /v1/crm/calls'
	| 'GET /v1/crm/reports/funnels'
	| 'POST /v1/crm/reports/funnels/export'
	| 'GET /v1/crm/reports/lost-reasons'
	| 'POST /v1/crm/reports/lost-reasons/export'
	| 'GET /v1/crm/reports/lead-ageings'
	| 'POST /v1/crm/reports/lead-ageings/export'
	| 'GET /v1/crm/reports/hourly-calls'
	| 'POST /v1/crm/reports/hourly-calls/export'
	| 'POST /v1/crm/leads'
	| 'GET /v1/crm/leads'
	| 'POST /v1/crm/leads/export'
	| 'PATCH /v1/crm/leads/{leadId}'
	| 'GET /v1/crm/leads/{leadId}'
	| 'POST /v1/crm/leads/{leadId}/assign'
	| 'GET /v1/crm/leads/handover-summary'
	| 'POST /v1/crm/leads/bulk-assign'
	| 'POST /v1/crm/leads/stage-changes'
	| 'POST /v1/crm/leads/temperature-changes'
	| 'POST /v1/crm/leads/reminder-additions'
	| 'POST /v1/crm/leads/{leadId}/stage'
	| 'POST /v1/crm/leads/{leadId}/temperature'
	| 'GET /v1/crm/leads/{leadId}/assignments'
	| 'GET /v1/crm/leads/{leadId}/history'
	| 'GET /v1/crm/leads/{leadId}/reminder-assignments'
	| 'GET /v1/crm/leads/{leadId}/closed-reminders'
	| 'GET /v1/crm/leads/{leadId}/calls'
	| 'POST /v1/crm/leads/{leadId}/calls'
	| 'GET /v1/crm/leads/{leadId}/notes'
	| 'POST /v1/crm/leads/{leadId}/notes'
	| 'POST /v1/crm/leads/{leadId}/convert'
	| 'POST /v1/tasks/work-items'
	| 'GET /v1/tasks/work-items'
	| 'GET /v1/tasks/work-items/dashboard'
	| 'GET /v1/tasks/work-items/handover-summary'
	| 'POST /v1/tasks/work-items/bulk-reassign'
	| 'GET /v1/tasks/work-items/{workItemId}/assignments'
	| 'GET /v1/tasks/work-items/{workItemId}'
	| 'POST /v1/tasks/work-items/{workItemId}/start'
	| 'POST /v1/tasks/work-items/{workItemId}/submit'
	| 'POST /v1/tasks/work-items/{workItemId}/approve'
	| 'POST /v1/tasks/work-items/{workItemId}/return'
	| 'GET /v1/tasks/work-items/{workItemId}/reviews'
	| 'POST /v1/tasks/series'
	| 'GET /v1/tasks/series'
	| 'GET /v1/tasks/series/{seriesId}'
	| 'PATCH /v1/tasks/series/{seriesId}'
	| 'POST /v1/tasks/series/{seriesId}/pause'
	| 'POST /v1/tasks/series/{seriesId}/resume'
	| 'POST /v1/tasks/work-items/{workItemId}/complete'
	| 'POST /v1/tasks/work-items/{workItemId}/cancel'
	| 'POST /v1/tasks/work-items/{workItemId}/reassign'
	| 'GET /v1/dispatch/reports/dispatch-registers'
	| 'POST /v1/dispatch/reports/dispatch-registers/export'
	| 'POST /v1/dispatch/consignment-notes'
	| 'GET /v1/dispatch/consignment-notes'
	| 'GET /v1/dispatch/consignment-notes/{consignmentNoteId}'
	| 'PUT /v1/dispatch/consignment-notes/{consignmentNoteId}/eway-bills'
	| 'POST /v1/dispatch/consignment-notes/dispatches'
	| 'POST /v1/dispatch/consignment-notes/{consignmentNoteId}/dispatch'
	| 'POST /v1/dispatch/consignment-notes/{consignmentNoteId}/in-transit'
	| 'POST /v1/dispatch/consignment-notes/{consignmentNoteId}/delivered'
	| 'POST /v1/dispatch/consignment-notes/{consignmentNoteId}/redispatch'
	| 'POST /v1/dispatch/consignment-notes/{consignmentNoteId}/failed'
	| 'POST /v1/orders/schemes'
	| 'GET /v1/orders/schemes'
	| 'GET /v1/orders/applicable-schemes'
	| 'GET /v1/orders/schemes/{schemeId}'
	| 'PATCH /v1/orders/schemes/{schemeId}'
	| 'POST /v1/orders/schemes/{schemeId}/activations'
	| 'POST /v1/orders/schemes/{schemeId}/deactivations'
	| 'POST /v1/orders/quotations'
	| 'GET /v1/orders/quotations'
	| 'POST /v1/orders/quotations/export'
	| 'GET /v1/orders/quotations/{quotationId}'
	| 'POST /v1/orders/quotations/{quotationId}/revise'
	| 'POST /v1/orders/quotations/{quotationId}/approve'
	| 'GET /v1/orders/quotations/pricing-rules'
	| 'POST /v1/orders/quotations/{quotationId}/discount-approvals'
	| 'GET /v1/orders/approvals'
	| 'POST /v1/orders/approvals/bulk-approve'
	| 'GET /v1/orders/approvals/{approvalId}'
	| 'POST /v1/orders/approvals/{approvalId}/approve'
	| 'POST /v1/orders/approvals/{approvalId}/reject'
	| 'POST /v1/orders/approvals/{approvalId}/cancel'
	| 'POST /v1/orders/quotations/{quotationId}/reject'
	| 'GET /v1/home/layouts'
	| 'PUT /v1/home/layouts'
	| 'POST /v1/home/layout-resets'
	| 'GET /v1/home/summary'
	| 'GET /v1/data-completeness'
	| 'GET /v1/orders/receivables'
	| 'POST /v1/orders/receivables/export'
	| 'GET /v1/orders/receivables/{invoiceId}'
	| 'POST /v1/orders/opening-receivables/{openingReceivableId}/cancellations'
	| 'POST /v1/orders/opening-receivables/{openingReceivableId}/credit-notes'
	| 'GET /v1/orders/opening-receivables/{openingReceivableId}'
	| 'PATCH /v1/orders/opening-receivables/{openingReceivableId}'
	| 'GET /v1/orders/invoices'
	| 'POST /v1/orders/invoices/export'
	| 'GET /v1/orders/invoices/{invoiceId}'
	| 'GET /v1/orders/reports/gstr-1-returns'
	| 'POST /v1/orders/reports/gstr-1-returns/export'
	| 'GET /v1/orders/reports/gstr-3b-returns'
	| 'POST /v1/orders/reports/gstr-3b-returns/export'
	| 'GET /v1/orders/reports/sales-registers'
	| 'POST /v1/orders/reports/sales-registers/export'
	| 'GET /v1/orders/reports/sales-lines'
	| 'POST /v1/orders/reports/sales-lines/export'
	| 'GET /v1/orders/reports/sales-batches'
	| 'POST /v1/orders/reports/sales-batches/export'
	| 'GET /v1/orders/reports/scheduled-drug-sales'
	| 'POST /v1/orders/reports/scheduled-drug-sales/export'
	| 'GET /v1/orders/reports/collections'
	| 'POST /v1/orders/reports/collections/export'
	| 'GET /v1/orders/reports/receivable-ageings'
	| 'POST /v1/orders/reports/receivable-ageings/export'
	| 'GET /v1/orders/reports/discounts-write-offs'
	| 'POST /v1/orders/reports/discounts-write-offs/export'
	| 'GET /v1/orders/reports/cheque-bounces'
	| 'POST /v1/orders/reports/cheque-bounces/export'
	| 'GET /v1/orders/credit-notes/{creditNoteId}'
	| 'POST /v1/orders/invoices/{invoiceId}/due-date-changes'
	| 'POST /v1/orders/invoices/{invoiceId}/reminders'
	| 'GET /v1/orders/deposit-slips'
	| 'POST /v1/orders/deposit-slips'
	| 'POST /v1/orders/deposit-slips/export'
	| 'GET /v1/orders/deposit-slips/{slipId}'
	| 'PUT /v1/orders/deposit-slips/{slipId}/cheques'
	| 'POST /v1/orders/deposit-slips/{slipId}/deposits'
	| 'POST /v1/orders/deposit-slips/{slipId}/clearances'
	| 'GET /v1/orders/customer-accounts'
	| 'POST /v1/orders/customer-accounts/export'
	| 'GET /v1/orders/customer-accounts/{leadId}'
	| 'PUT /v1/orders/customer-accounts/{leadId}'
	| 'POST /v1/orders/customer-accounts/bulk'
	| 'POST /v1/orders/customer-accounts/bulk/retry'
	| 'POST /v1/orders/opening-receivables/bulk'
	| 'POST /v1/orders/opening-receivables/bulk/retry'
	| 'POST /v1/orders/receipts'
	| 'GET /v1/orders/receipts'
	| 'POST /v1/orders/receipts/export'
	| 'GET /v1/orders/receipts/{receiptId}'
	| 'POST /v1/orders/receipts/{receiptId}/cancellations'
	| 'POST /v1/orders/receipts/{receiptId}/retry'
	| 'POST /v1/orders/receipts/{receiptId}/cancellations/retry'
	| 'POST /v1/orders/receipts/{receiptId}/effect-dismissals'
	| 'POST /v1/orders/receipts/{receiptId}/refunds'
	| 'POST /v1/orders/advance-refunds/{advanceRefundId}/reversals'
	| 'POST /v1/orders/credit-applications'
	| 'GET /v1/orders/credit-applications'
	| 'GET /v1/orders/customers/{customerLeadId}/credits'
	| 'GET /v1/orders/customers/{customerLeadId}/statements'
	| 'GET /v1/orders/imports/{importId}/credit-application-proposals'
	| 'POST /v1/orders/imports/{importId}/credit-applications'
	| 'POST /v1/orders/credit-applications/{applicationId}/reversals'
	| 'GET /v1/orders/cheques'
	| 'POST /v1/orders/cheques'
	| 'POST /v1/orders/cheques/export'
	| 'POST /v1/orders/cheque-series'
	| 'GET /v1/orders/cheques/{chequeId}'
	| 'PUT /v1/orders/cheques/{chequeId}/allocations'
	| 'POST /v1/orders/cheques/{chequeId}/deposits'
	| 'POST /v1/orders/cheques/{chequeId}/clearances'
	| 'POST /v1/orders/cheques/{chequeId}/bounces'
	| 'POST /v1/orders/cheques/{chequeId}/representations'
	| 'POST /v1/orders/cheques/{chequeId}/returns'
	| 'POST /v1/orders/cheques/{chequeId}/notices'
	| 'POST /v1/orders/cheques/{chequeId}/complaints'
	| 'POST /v1/orders/cheques/{chequeId}/settlements'
	| 'GET /v1/orders/orders'
	| 'POST /v1/orders/orders/export'
	| 'GET /v1/orders/orders/{orderId}'
	| 'POST /v1/orders/orders/{orderId}/confirm'
	| 'POST /v1/orders/orders/{orderId}/pack'
	| 'POST /v1/orders/orders/{orderId}/stock-reservations'
	| 'GET /v1/orders/orders/{orderId}/invoice'
	| 'POST /v1/orders/orders/{orderId}/invoice'
	| 'POST /v1/orders/orders/{orderId}/cancel'
	| 'POST /v1/orders/orders/{orderId}/cancellations/retry'
	| 'POST /v1/orders/orders/{orderId}/stock-releases/retry'
	| 'POST /v1/orders/orders/{orderId}/complete'
	| 'GET /v1/orders/orders/{orderId}/payments'
	| 'POST /v1/orders/orders/{orderId}/payments'
	| 'GET /v1/orders/orders/{orderId}/credit-notes'
	| 'POST /v1/orders/orders/{orderId}/credit-notes'
	| 'GET /v1/sales-targets'
	| 'PUT /v1/sales-targets'
	| 'PUT /v1/sales-targets/{periodId}'
	| 'GET /v1/sales-targets/{membershipId}/{periodId}/history'
	| 'GET /v1/orders/orders/{orderId}/write-offs'
	| 'POST /v1/orders/orders/{orderId}/write-offs'
	| 'POST /v1/crm/leads/{leadId}/lose'
	| 'POST /v1/crm/leads/{leadId}/reopen'
	| 'GET /v1/crm/leads/{leadId}/contacts'
	| 'POST /v1/crm/leads/{leadId}/contacts'
	| 'PATCH /v1/crm/leads/{leadId}/contacts/{contactId}'
	| 'POST /v1/crm/leads/{leadId}/contacts/{contactId}/deactivate'
	| 'GET /v1/crm/leads/{leadId}/licences'
	| 'PUT /v1/crm/leads/{leadId}/licences'
	| 'GET /v1/crm/leads/{leadId}/duplicates'
	| 'GET /v1/crm/lead-duplicates'
	| 'POST /v1/crm/leads/{leadId}/merge'
	| 'POST /v1/crm/leads/{leadId}/undo-convert'
	| 'POST /v1/crm/leads/{leadId}/reminders'
	| 'POST /v1/crm/customers/bulk'
	| 'POST /v1/crm/customers/bulk/retry'
	| 'POST /v1/crm/leads/bulk'
	| 'POST /v1/crm/leads/bulk/retry'
	| 'POST /v1/crm/follow-ups/bulk'
	| 'POST /v1/crm/follow-ups/bulk/retry'
	| 'GET /v1/crm/reminders'
	| 'POST /v1/crm/reminders/export'
	| 'POST /v1/crm/reminders/{reminderId}/sent'
	| 'POST /v1/crm/reminders/{reminderId}/cancel'
	| 'POST /v1/crm/reminders/{reminderId}/reschedule'
	| 'GET /v1/crm/distribution-rules'
	| 'PUT /v1/crm/distribution-rules'
	| 'GET /v1/notifications'
	| 'GET /v1/notifications/unread-count'
	| 'POST /v1/notifications/read-all'
	| 'POST /v1/notifications/{notificationId}/read'
	| 'POST /v1/notifications/{notificationId}/dismiss'
	| 'GET /v1/company/commerce-settings'
	| 'PATCH /v1/company/commerce-settings'
	| 'GET /v1/company/commerce-settings/history'
	| 'GET /v1/company/gst-rates'
	| 'POST /v1/company/gst-rates'
	| 'PATCH /v1/company/gst-rates/{rateId}'
	| 'GET /v1/company/bank-accounts'
	| 'POST /v1/company/bank-accounts'
	| 'PUT /v1/company/bank-accounts/{accountId}'
	| 'POST /v1/company/bank-accounts/{accountId}/deactivations'
	| 'POST /v1/company/bank-accounts/{accountId}/activations'
	| 'GET /v1/company/document-settings'
	| 'PUT /v1/company/document-settings'
	| 'GET /v1/company/drug-schedule-classes'
	| 'POST /v1/company/drug-schedule-classes'
	| 'PATCH /v1/company/drug-schedule-classes/{classId}'
	| 'POST /v1/company/drug-schedule-classes/{classId}/deactivate'
	| 'POST /v1/company/drug-schedule-classes/{classId}/reactivate'
	| 'GET /v1/people/workday-rules'
	| 'PATCH /v1/people/workday-rules'
	| 'GET /v1/people/attendance-days/me'
	| 'POST /v1/people/attendance-day-starts'
	| 'POST /v1/people/attendance-day-ends'
	| 'GET /v1/people/attendance-days'
	| 'GET /v1/people/attendance-days/{dayId}'
	| 'GET /v1/people/holidays'
	| 'POST /v1/people/holidays'
	| 'PATCH /v1/people/holidays/{holidayId}'
	| 'POST /v1/people/holidays/{holidayId}/deactivate'
	| 'POST /v1/people/holidays/{holidayId}/reactivate'
	| 'GET /v1/people/attendance-corrections'
	| 'POST /v1/people/attendance-corrections'
	| 'GET /v1/people/attendance-corrections/{correctionId}'
	| 'POST /v1/people/attendance-corrections/{correctionId}/approve'
	| 'POST /v1/people/attendance-corrections/{correctionId}/reject'
	| 'POST /v1/people/attendance-corrections/{correctionId}/cancel'
	| 'GET /v1/people/attendance-registers'
	| 'GET /v1/people/attendance-month-summaries'
	| 'GET /v1/people/sign-ins'
	| 'GET /v1/people/leave-types'
	| 'POST /v1/people/leave-types'
	| 'PATCH /v1/people/leave-types/{leaveTypeId}'
	| 'POST /v1/people/leave-types/{leaveTypeId}/deactivate'
	| 'POST /v1/people/leave-types/{leaveTypeId}/reactivate'
	| 'GET /v1/people/leave-previews'
	| 'GET /v1/people/leave-requests'
	| 'POST /v1/people/leave-requests'
	| 'GET /v1/people/leave-requests/{requestId}'
	| 'POST /v1/people/leave-requests/{requestId}/approve'
	| 'POST /v1/people/leave-requests/{requestId}/reject'
	| 'POST /v1/people/leave-requests/{requestId}/cancel'
	| 'GET /v1/people/leave-balances'
	| 'POST /v1/people/leave-adjustments'
	| 'GET /v1/people/leave-balance-registers'
	| 'GET /v1/people/daily-reports/today'
	| 'GET /v1/people/daily-reports'
	| 'POST /v1/people/daily-reports'
	| 'POST /v1/people/daily-reports/export'
	| 'GET /v1/people/daily-reports/{dailyReportId}'
	| 'PATCH /v1/people/daily-reports/{dailyReportId}'
	| 'POST /v1/people/daily-reports/{dailyReportId}/submit'
	| 'POST /v1/people/daily-reports/{dailyReportId}/approve'
	| 'POST /v1/people/daily-reports/{dailyReportId}/return'
	| 'GET /v1/people/reviews'
	| 'POST /v1/people/reviews'
	| 'GET /v1/people/reviews/board'
	| 'GET /v1/people/reviews/{reviewId}'
	| 'PATCH /v1/people/reviews/{reviewId}'
	| 'POST /v1/people/reviews/{reviewId}/share'
	| 'POST /v1/people/reviews/{reviewId}/acknowledge'
	| 'GET /v1/people/month-summary'
	| 'GET /v1/people/team-today'
	| 'POST /v1/purchase/suppliers'
	| 'GET /v1/purchase/suppliers'
	| 'POST /v1/purchase/suppliers/export'
	| 'POST /v1/purchase/suppliers/bulk'
	| 'POST /v1/purchase/suppliers/bulk/retry'
	| 'GET /v1/purchase/opening-payables/{openingPayableId}'
	| 'PATCH /v1/purchase/opening-payables/{openingPayableId}'
	| 'POST /v1/purchase/opening-payables/{openingPayableId}/cancellations'
	| 'POST /v1/purchase/opening-payables/bulk/retry'
	| 'POST /v1/purchase/opening-payables/bulk'
	| 'GET /v1/purchase/suppliers/options'
	| 'GET /v1/purchase/suppliers/{supplierId}'
	| 'PATCH /v1/purchase/suppliers/{supplierId}'
	| 'POST /v1/purchase/suppliers/{supplierId}/deactivate'
	| 'POST /v1/purchase/suppliers/{supplierId}/reactivate'
	| 'GET /v1/purchase/suppliers/{supplierId}/ledger-entries'
	| 'GET /v1/purchase/suppliers/{supplierId}/credits'
	| 'POST /v1/purchase/materials'
	| 'GET /v1/purchase/materials'
	| 'POST /v1/purchase/materials/export'
	| 'GET /v1/purchase/materials/options'
	| 'GET /v1/purchase/materials/{materialId}'
	| 'PATCH /v1/purchase/materials/{materialId}'
	| 'POST /v1/purchase/materials/{materialId}/deactivate'
	| 'POST /v1/purchase/materials/{materialId}/reactivate'
	| 'POST /v1/purchase/materials/{materialId}/adjustments'
	| 'GET /v1/purchase/materials/{materialId}/movements'
	| 'POST /v1/purchase/orders'
	| 'GET /v1/purchase/orders'
	| 'POST /v1/purchase/orders/export'
	| 'GET /v1/purchase/orders/{orderId}'
	| 'PATCH /v1/purchase/orders/{orderId}'
	| 'POST /v1/purchase/orders/{orderId}/placements'
	| 'POST /v1/purchase/orders/{orderId}/cancel'
	| 'POST /v1/purchase/orders/{orderId}/short-closures'
	| 'POST /v1/purchase/goods-receipts'
	| 'GET /v1/purchase/goods-receipts'
	| 'POST /v1/purchase/goods-receipts/export'
	| 'GET /v1/purchase/goods-receipts/{receiptId}'
	| 'POST /v1/purchase/goods-receipts/{receiptId}/retry'
	| 'POST /v1/purchase/goods-receipts/{receiptId}/cancellations'
	| 'POST /v1/purchase/goods-receipts/{receiptId}/cancellations/retry'
	| 'POST /v1/purchase/bills'
	| 'GET /v1/purchase/bills'
	| 'POST /v1/purchase/bills/export'
	| 'POST /v1/purchase/bill-previews'
	| 'GET /v1/purchase/bills/{billId}'
	| 'POST /v1/purchase/bills/{billId}/variance-acceptances'
	| 'POST /v1/purchase/bills/{billId}/cancellations'
	| 'POST /v1/purchase/payments'
	| 'GET /v1/purchase/payments'
	| 'POST /v1/purchase/payments/export'
	| 'GET /v1/purchase/payments/{paymentId}'
	| 'POST /v1/purchase/payments/{paymentId}/cancellations'
	| 'GET /v1/purchase/imports/{importId}/credit-application-proposals'
	| 'POST /v1/purchase/imports/{importId}/credit-applications'
	| 'POST /v1/purchase/credit-applications'
	| 'GET /v1/purchase/credit-applications'
	| 'POST /v1/purchase/credit-applications/{applicationId}/reversals'
	| 'GET /v1/purchase/reorder-suggestions'
	| 'GET /v1/purchase/payables'
	| 'GET /v1/purchase/reports/purchase-registers'
	| 'POST /v1/purchase/reports/purchase-registers/export'
	| 'GET /v1/purchase/reports/purchase-lines'
	| 'POST /v1/purchase/reports/purchase-lines/export'
	| 'GET /v1/purchase/reports/msme-outstandings'
	| 'POST /v1/purchase/reports/msme-outstandings/export'
	| 'GET /v1/purchase/reports/itc-summaries'
	| 'POST /v1/purchase/reports/itc-summaries/export'
	| 'POST /v1/purchase/payables/export'
	| 'GET /v1/purchase/payables/ageing-buckets'
	| 'POST /v1/purchase/debit-notes'
	| 'GET /v1/purchase/debit-notes'
	| 'POST /v1/purchase/debit-notes/export'
	| 'GET /v1/purchase/debit-notes/{noteId}'
	| 'POST /v1/purchase/debit-notes/{noteId}/credit-notes'
	| 'POST /v1/purchase/debit-notes/{noteId}/retry'
	| 'POST /v1/purchase/job-work-challans'
	| 'GET /v1/purchase/job-work-challans'
	| 'POST /v1/purchase/job-work-challans/export'
	| 'GET /v1/purchase/job-work-balances'
	| 'GET /v1/purchase/job-work-returns'
	| 'POST /v1/purchase/job-work-returns/export'
	| 'GET /v1/purchase/job-work-challans/{challanId}'
	| 'POST /v1/purchase/job-work-challans/{challanId}/receipts'
	| 'GET /v1/purchase/summary'
	| 'GET /v1/imports'
	| 'GET /v1/imports/{importId}'
	| 'GET /v1/imports/inbox'
	| 'GET /v1/imports/inbox/{rowId}'
	| 'PATCH /v1/imports/inbox/{rowId}'
	| 'POST /v1/imports/inbox/{rowId}/dismiss'
	| 'POST /v1/files'
	| 'POST /v1/files/employee-documents'
	| 'GET /v1/files/{fileId}'
	| 'GET /v1/files/{fileId}/contents'
	| 'GET /v1/exports/{id}'
	| 'GET /v1/exports/{id}/file'
	| 'GET /v1/documents/{kindId}/{sourceId}'
	| 'GET /v1/shared-documents/{shareTokenId}'
	| 'POST /v1/documents/{kindId}/{sourceId}/share-links'
	| 'GET /v1/documents/{kindId}/{sourceId}/share-links'
	| 'POST /v1/documents/{kindId}/{sourceId}/share-links/{linkId}/revocations'
	| 'GET /v1/analytics/activity-targets'
	| 'PUT /v1/analytics/activity-targets/{periodId}'
	| 'GET /v1/analytics/scorecards'
	| 'GET /v1/analytics/scorecards/{membershipId}'
	| 'GET /v1/analytics/leaderboards'
	| 'GET /v1/analytics/growth'
	| 'GET /v1/analytics/reports/follow-up-compliances'
	| 'POST /v1/analytics/reports/follow-up-compliances/export'
	| 'GET /v1/analytics/reports/rep-activities'
	| 'POST /v1/analytics/reports/rep-activities/export'
	| 'GET /v1/analytics/reports/lead-source-rois'
	| 'POST /v1/analytics/reports/lead-source-rois/export'
	| 'GET /v1/analytics/reports/marketplace-rois'
	| 'POST /v1/analytics/reports/marketplace-rois/export';
export const IMPERSONATION_REFUSED: ReadonlySet<Operation> = new Set<Operation>([
	'POST /v1/auth/step-up',
	'GET /v1/auth/me/mfa',
	'POST /v1/auth/me/mfa/enrolment',
	'POST /v1/auth/me/mfa/enrolment/confirmation',
	'POST /v1/auth/me/mfa/recovery-codes',
	'POST /v1/auth/company-switches',
	'POST /v1/auth/change-password',
	'GET /v1/auth/me/preferences',
	'PUT /v1/auth/me/preferences',
	'GET /v1/auth/me/activity',
	'POST /v1/saved-views',
	'PATCH /v1/saved-views/{viewId}',
	'POST /v1/saved-views/{viewId}/archivals',
	'PUT /v1/saved-view-defaults',
	'GET /v1/auth/sessions',
	'DELETE /v1/auth/sessions',
	'DELETE /v1/auth/sessions/{familyId}',
	'POST /v1/tenants',
	'POST /v1/tenants/{tenantId}/suspend',
	'POST /v1/tenants/{tenantId}/activate',
	'POST /v1/users/{userId}/reactivate',
	'POST /v1/users/activations',
	'POST /v1/users/{userId}/documents/{documentId}/export',
	'POST /v1/users/{userId}/password-resets',
	'PUT /v1/users/{userId}/email',
	'GET /v1/platform/tenants',
	'GET /v1/platform/persons/{personId}',
	'GET /v1/platform/persons/{personId}/memberships',
	'PATCH /v1/platform/persons/{personId}/profile',
	'POST /v1/platform/persons/{personId}/global-suspend',
	'POST /v1/platform/persons/{personId}/lift-global-suspension',
	'POST /v1/platform/persons/{personId}/password-resets',
	'PUT /v1/platform/persons/{personId}/email',
	'POST /v1/platform/persons/{personId}/mfa-resets',
	'GET /v1/platform/email-change-requests',
	'GET /v1/platform/email-change-requests/{requestId}',
	'POST /v1/platform/email-change-requests/{requestId}/approve',
	'POST /v1/platform/email-change-requests/{requestId}/deny',
	'GET /v1/platform/persons',
	'GET /v1/platform/audit/access',
	'GET /v1/platform/stats',
	'POST /v1/platform/impersonation/sessions',
	'GET /v1/platform/impersonation/sessions',
	'DELETE /v1/platform/impersonation/sessions/{sessionId}',
	'GET /v1/search',
	'POST /v1/permission-requests',
	'POST /v1/permission-requests/{requestId}/approve',
	'POST /v1/permission-requests/{requestId}/deny',
	'POST /v1/permission-requests/{requestId}/cancel',
	'POST /v1/email-change-requests',
	'POST /v1/email-change-requests/{requestId}/approve',
	'POST /v1/email-change-requests/{requestId}/deny',
	'POST /v1/email-change-requests/{requestId}/cancel',
	'POST /v1/platform/unverified-contacts/bulk',
	'GET /v1/platform/contact-uploads',
	'GET /v1/platform/contact-uploads/{id}',
	'POST /v1/platform/contact-uploads/{id}/approvals',
	'POST /v1/platform/unverified-contacts',
	'GET /v1/platform/unverified-contacts',
	'GET /v1/platform/unverified-contacts/{id}',
	'PATCH /v1/platform/unverified-contacts/{id}',
	'POST /v1/platform/unverified-contacts/{id}/do-not-contact',
	'POST /v1/platform/unverified-contacts/{id}/do-not-contact/lift',
	'POST /v1/platform/unverified-contacts/{id}/calls',
	'GET /v1/platform/unverified-contacts/{id}/calls',
	'POST /v1/platform/unverified-contacts/{id}/verify',
	'POST /v1/platform/unverified-contacts/{id}/reject',
	'POST /v1/marketplace/purchases',
	'POST /v1/marketplace/checkouts',
	'POST /v1/marketplace/purchases/{purchaseId}/retry',
	'GET /v1/platform/lead-entitlements',
	'GET /v1/platform/lead-entitlements/{tenantId}',
	'PUT /v1/platform/lead-entitlements/{tenantId}',
	'GET /v1/platform/catalogue/leads',
	'GET /v1/platform/catalogue/leads/{id}',
	'PATCH /v1/platform/catalogue/leads/{id}',
	'POST /v1/platform/catalogue/leads/{id}/unlist',
	'POST /v1/platform/catalogue/leads/{id}/relist',
	'POST /v1/platform/catalogue/leads/{id}/reverifications',
	'GET /v1/platform/catalogue/tiers',
	'PUT /v1/platform/catalogue/tiers/{tierId}',
	'GET /v1/platform/catalogue/discount-rules',
	'PUT /v1/platform/catalogue/discount-rules',
	'POST /v1/inventory/reports/stock-summaries/export',
	'POST /v1/inventory/reports/stock-positions/export',
	'POST /v1/inventory/reports/near-expiries/export',
	'POST /v1/inventory/products/export',
	'POST /v1/inventory/batches/export',
	'POST /v1/crm/reports/funnels/export',
	'POST /v1/crm/reports/lost-reasons/export',
	'POST /v1/crm/reports/lead-ageings/export',
	'POST /v1/crm/reports/hourly-calls/export',
	'POST /v1/crm/leads/export',
	'POST /v1/dispatch/reports/dispatch-registers/export',
	'POST /v1/orders/quotations/export',
	'POST /v1/orders/quotations/{quotationId}/discount-approvals',
	'POST /v1/orders/approvals/bulk-approve',
	'POST /v1/orders/approvals/{approvalId}/approve',
	'POST /v1/orders/approvals/{approvalId}/reject',
	'POST /v1/orders/approvals/{approvalId}/cancel',
	'GET /v1/home/layouts',
	'PUT /v1/home/layouts',
	'POST /v1/home/layout-resets',
	'POST /v1/orders/receivables/export',
	'POST /v1/orders/invoices/export',
	'POST /v1/orders/reports/gstr-1-returns/export',
	'POST /v1/orders/reports/gstr-3b-returns/export',
	'POST /v1/orders/reports/sales-registers/export',
	'POST /v1/orders/reports/sales-lines/export',
	'POST /v1/orders/reports/sales-batches/export',
	'POST /v1/orders/reports/scheduled-drug-sales/export',
	'POST /v1/orders/reports/collections/export',
	'POST /v1/orders/reports/receivable-ageings/export',
	'POST /v1/orders/reports/discounts-write-offs/export',
	'POST /v1/orders/reports/cheque-bounces/export',
	'POST /v1/orders/deposit-slips/export',
	'POST /v1/orders/customer-accounts/export',
	'POST /v1/orders/receipts/export',
	'POST /v1/orders/cheques/export',
	'POST /v1/orders/orders/export',
	'POST /v1/orders/orders/{orderId}/write-offs',
	'POST /v1/crm/reminders/export',
	'POST /v1/people/daily-reports/export',
	'POST /v1/purchase/suppliers/export',
	'POST /v1/purchase/materials/export',
	'POST /v1/purchase/orders/export',
	'POST /v1/purchase/goods-receipts/export',
	'POST /v1/purchase/bills/export',
	'POST /v1/purchase/payments/export',
	'POST /v1/purchase/reports/purchase-registers/export',
	'POST /v1/purchase/reports/purchase-lines/export',
	'POST /v1/purchase/reports/msme-outstandings/export',
	'POST /v1/purchase/reports/itc-summaries/export',
	'POST /v1/purchase/payables/export',
	'POST /v1/purchase/debit-notes/export',
	'POST /v1/purchase/job-work-challans/export',
	'POST /v1/purchase/job-work-returns/export',
	'GET /v1/exports/{id}',
	'GET /v1/exports/{id}/file',
	'POST /v1/analytics/reports/follow-up-compliances/export',
	'POST /v1/analytics/reports/rep-activities/export',
	'POST /v1/analytics/reports/lead-source-rois/export',
	'POST /v1/analytics/reports/marketplace-rois/export'
]);
