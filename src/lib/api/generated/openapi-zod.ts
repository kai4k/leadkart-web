/**
 * AUTO-GENERATED — do not edit by hand.
 *
 * Zod schemas mirroring leadkart-go/api/openapi.yaml.
 * Source-of-record per backend ADR 0050. Regenerate with `npm run openapi:codegen`.
 * The @zodios/core scaffolding has been stripped by scripts/strip-zodios.mjs —
 * we use TanStack Query, not Zodios.
 */
import { z } from 'zod';
import {
	ErrorResponse,
	AdminAddressDto,
	PasswordPolicyDto,
	TenantDto,
	GrantedOverrideDto,
	UserPermissionOverridesDto,
	UserHandoverDto,
	UserDto,
	StatusCounts
} from './contract/common';
import { AuditEventDto, ListAuditEventsResponse } from './contract/audit';
import {
	LoginRequest,
	LoginResponse,
	RefreshRequest,
	LogoutRequest,
	RequestPasswordResetRequest,
	ResetPasswordRequest,
	ChangePasswordRequest,
	RequestEmailChangeRequest,
	ConfirmEmailChangeRequest
} from './contract/auth';
import {
	CapabilityRoleDto,
	PasswordRulesDto,
	ImpersonationContextDto,
	CapabilitiesDto
} from './contract/capabilities';
import {
	CompanyGstRateDto,
	CompanyScheduleClassDto,
	CompanyApprovalTierLimits,
	CompanyCommercePolicy,
	CompanySettingOption,
	CompanySettingsDto,
	PatchCompanySettingsRequest,
	CompanySettingsHistoryEntry,
	ListCompanySettingsHistoryResponse,
	ListCompanyGstRatesResponse,
	CreateCompanyGstRateRequest,
	CompanyGstRateChangedDto,
	PatchCompanyGstRateRequest,
	BankAccountDto,
	ListBankAccountsResponse,
	BankAccountRequest,
	CompanyScheduleClassesDto,
	CreateCompanyScheduleClassRequest,
	PatchCompanyScheduleClassRequest,
	CompanyScheduleClassStatusRequest
} from './contract/company';
import {
	GstStateCode,
	CreateLeadRequest,
	CreateLeadResponse,
	CrmLeadDto,
	ListLeadsResponse,
	UpdateLeadRequest,
	AssignLeadRequest,
	AssignLeadResponse,
	HandoverSummaryResponse,
	BulkAssignLeadsRequest,
	BulkAssignLeadsResponse,
	ChangeStageRequest,
	ChangeTemperatureRequest,
	LeadAssignmentDto,
	ListLeadAssignmentsResponse,
	LeadReminderAssignmentDto,
	ListLeadReminderAssignmentsResponse,
	ReminderDto,
	ListRemindersResponse,
	LeadCallDto,
	ListLeadCallsResponse,
	LogCallRequest,
	LogCallResponse,
	LoseLeadRequest,
	CreateReminderRequest,
	CreateReminderResponse,
	CancelReminderRequest
} from './contract/crm';
import {
	CreateConsignmentNoteRequest,
	CreateConsignmentNoteResponse,
	ConsignmentNoteDto,
	ListConsignmentNotesResponse,
	MarkDispatchedRequest,
	MarkFailedRequest
} from './contract/dispatch';
import { HomePeekRow, HomeSubject, HomeRow, HomeChequeTotal, HomeSummary } from './contract/home';
import {
	CreateProductRequest,
	CreateProductResponse,
	ProductDto,
	ListProductsResponse,
	UpdateProductRequest,
	ProductCategoryDto,
	ListProductCategoriesResponse,
	MovementDto,
	ProductMovementDto,
	ListProductMovementsResponse,
	AddBatchRequest,
	AddBatchResponse,
	BatchDto,
	ListBatchesResponse,
	FefoBatchesResponse,
	LogMovementRequest,
	LogMovementResponse,
	ListMovementsResponse
} from './contract/inventory';
import {
	NotificationDto,
	ListNotificationsResponse,
	UnreadCountResponse,
	MarkAllReadResponse
} from './contract/notifications';
import {
	QuotationLineRequest,
	CreateQuotationRequest,
	CreateQuotationResponse,
	OrderLineItemDto,
	QuotationDiscount,
	QuotationDto,
	ListQuotationsResponse,
	ReviseQuotationRequest,
	ApproveQuotationResponse,
	QuotationPricingRulesDto,
	RequestDiscountApprovalRequest,
	CreatedIdResponse,
	ApprovalDto,
	ListApprovalsResponse,
	RejectApprovalRequest,
	RejectQuotationRequest,
	ReceivableDto,
	ListReceivablesResponse,
	PaymentReminderDto,
	ReceivableDetailDto,
	ChangeDueDateRequest,
	LogReminderRequest,
	DepositSlipChequeDto,
	DepositSlipDto,
	ListDepositSlipsResponse,
	CreateDepositSlipRequest,
	SetDepositSlipChequesRequest,
	DepositSlipDayRequest,
	CustomerAccountRowDto,
	ListCustomerAccountsResponse,
	CustomerAccountDto,
	SetCustomerAccountRequest,
	ChequeAllocationDto,
	ChequeReturnDto,
	ChequeLegalDto,
	ChequeDto,
	ListChequesResponse,
	RecordChequeRequest,
	ChequeSeriesItem,
	RecordChequeSeriesRequest,
	RecordChequeSeriesResponse,
	SetChequeAllocationsRequest,
	ChequeDayRequest,
	BounceChequeRequest,
	ReturnChequeRequest,
	ChequeNoticeRequest,
	ChequeComplaintRequest,
	OrderReceivableDto,
	OrderDto,
	ListOrdersResponse,
	RecordTokenPaymentRequest,
	ConfirmOrderRequest,
	PackOrderRequest,
	InvoiceTaxLineDto,
	InvoiceDto,
	InvoiceOrderResponse,
	CancelOrderRequest,
	PaymentDto,
	ListPaymentsResponse,
	RecordPaymentRequest,
	RecordPaymentResponse,
	CreditNoteLineDto,
	CreditNoteDto,
	ListCreditNotesResponse,
	MintCreditNoteRequest,
	MintCreditNoteResponse,
	SalesTargetProduct,
	SalesTargetNode,
	SalesTargetsResponse,
	SetSalesTargetLine,
	SetSalesTargetMonthPlan,
	SetSalesTargetMonthsRequest,
	SetSalesTargetPlan,
	SetSalesTargetsRequest,
	SalesTargetVersion,
	SalesTargetHistoryResponse,
	WriteOffDto,
	ListWriteOffsResponse,
	PostWriteOffRequest,
	PostWriteOffResponse
} from './contract/orders';
import {
	CreatePermissionRequestRequest,
	CreatePermissionRequestResponse,
	PermissionRequestDto,
	ListPermissionRequestsResponse,
	ApprovePermissionRequestRequest,
	DenyPermissionRequestRequest
} from './contract/permission-requests';
import {
	ListAllTenantsResponse,
	PersonDto,
	ListPersonMembershipsResponse,
	UpdatePersonProfileRequest,
	GlobalSuspendPersonRequest,
	PlatformAccessDto,
	ListPlatformAccessResponse,
	PlatformStatsDeltas,
	PlatformStatsResponse,
	CreateImpersonationSessionRequest,
	CreateImpersonationSessionResponse,
	ImpersonationSessionDto,
	ListImpersonationSessionsResponse,
	CreateUnverifiedContactRequest,
	CreateUnverifiedContactResponse,
	UnverifiedContactDto,
	ListUnverifiedContactsResponse,
	LogVerificationCallRequest,
	LogVerificationCallResponse,
	VerifyUnverifiedContactResponse,
	RejectUnverifiedContactRequest,
	MarketplaceLeadDto,
	BrowseMarketplaceResponse,
	PurchaseLeadRequest,
	PurchaseLeadResponse,
	TopupLeadCreditsRequest,
	TopupLeadCreditsResponse,
	LeadCreditBalanceResponse
} from './contract/platform';
import { PreferencesRequest, PreferencesDto } from './contract/preferences';
import {
	PurchaseSupplierRequest,
	PurchaseCreatedResponse,
	PurchaseSupplierRow,
	PurchaseSupplierPage,
	PurchaseSupplierOptions,
	PurchaseSupplier,
	PurchaseLedgerPage,
	PurchaseMaterialRequest,
	PurchaseMaterialPage,
	PurchaseMaterialOptions,
	PurchaseMaterial,
	PurchaseMaterialAdjustRequest,
	PurchaseMovementPage,
	PurchaseOrderLineRequest,
	PurchaseOrderRequest,
	PurchaseOrderRow,
	PurchaseOrderPage,
	PurchaseOrderLine,
	PurchaseLinkedDoc,
	PurchaseOrder,
	PurchaseReasonRequest,
	PurchaseReceiptLineRequest,
	PurchaseGoodsReceiptRequest,
	PurchaseGoodsReceiptPage,
	PurchaseReceiptLine,
	PurchaseGoodsReceipt,
	PurchaseBillLineRequest,
	PurchaseBillRequest,
	PurchaseBillPage,
	PurchaseBillLine,
	PurchaseBill,
	PurchaseAllocation,
	PurchasePaymentRequest,
	PurchasePaymentPage,
	PurchasePayment,
	postApiv1purchasepaymentsPaymentIdallocations_Body,
	PurchasePayableRow,
	PurchasePayablePage,
	PurchaseBucket,
	PurchaseAgeing,
	PurchaseDebitNoteLineRequest,
	PurchaseDebitNoteRequest,
	PurchaseDebitNotePage,
	PurchaseDebitNoteLine,
	PurchaseDebitNote,
	PurchaseCreditNoteRequest,
	PurchaseChallanLineRequest,
	PurchaseChallanRequest,
	PurchaseChallanPage,
	PurchaseBalances,
	PurchaseItc04,
	PurchaseChallanLine,
	PurchaseChallanReceiptLine,
	PurchaseChallanReceipt,
	PurchaseChallan,
	PurchaseChallanReceiptRequest,
	PurchaseSummary
} from './contract/purchase';
import {
	RoleDto,
	ListRolesResponse,
	CreateRoleRequest,
	UpdateRoleRequest,
	SetRoleParentRequest,
	ReplaceRolePermissionsRequest,
	RolePermissionRequest
} from './contract/roles';
import { SearchPersonHit, SearchTenantHit, SearchResponse } from './contract/search';
import {
	SessionDto,
	ListSessionsResponse,
	RevokeAllSessionsRequest,
	RevokeAllSessionsResponse
} from './contract/sessions';
import {
	CreateWorkItemRequest,
	CreateWorkItemResponse,
	WorkItemDto,
	ListWorkItemsResponse,
	DashboardResponse,
	TasksHandoverSummaryResponse,
	BulkReassignWorkItemsRequest,
	BulkReassignWorkItemsResponse,
	WorkItemAssignmentDto,
	ListWorkItemAssignmentsResponse,
	CancelWorkItemRequest,
	ReassignWorkItemRequest
} from './contract/tasks';
import {
	ListTenantsResponse,
	RegisterTenantRequest,
	RegisterTenantResponse,
	UpdateTenantProfileRequest,
	UpdateTenantStatutoryRequest,
	AdminAddressInput,
	UpdateTenantAdminContactRequest,
	UpdateTenantSettingsRequest,
	UpdateTenantDisplayPreferencesRequest,
	SuspendTenantRequest
} from './contract/tenants';
import {
	ListUsersResponse,
	CreateUserRequest,
	CreateUserResponse,
	MemberHitDto,
	SearchMembersResponse,
	MemberNamesResponse,
	ReportingChangeDto,
	ListReportingHistoryResponse,
	UpdateUserProfileRequest,
	HandoverPreviewDto,
	HandoverRequestDto,
	DeactivateUserRequest,
	AssignUserRoleRequest,
	ReplaceUserPermissionOverridesRequest,
	AssignUserManagerRequest,
	TransferReportsRequest,
	TransferReportsResponse
} from './contract/users';

export {
	LoginRequest,
	LoginResponse,
	ErrorResponse,
	RefreshRequest,
	LogoutRequest,
	RequestPasswordResetRequest,
	ResetPasswordRequest,
	ChangePasswordRequest,
	RequestEmailChangeRequest,
	ConfirmEmailChangeRequest,
	CapabilityRoleDto,
	PasswordRulesDto,
	ImpersonationContextDto,
	CapabilitiesDto,
	PreferencesRequest,
	PreferencesDto,
	AuditEventDto,
	ListAuditEventsResponse,
	SessionDto,
	ListSessionsResponse,
	RevokeAllSessionsRequest,
	RevokeAllSessionsResponse,
	AdminAddressDto,
	PasswordPolicyDto,
	TenantDto,
	ListTenantsResponse,
	RegisterTenantRequest,
	RegisterTenantResponse,
	UpdateTenantProfileRequest,
	UpdateTenantStatutoryRequest,
	AdminAddressInput,
	UpdateTenantAdminContactRequest,
	UpdateTenantSettingsRequest,
	UpdateTenantDisplayPreferencesRequest,
	SuspendTenantRequest,
	GrantedOverrideDto,
	UserPermissionOverridesDto,
	UserHandoverDto,
	UserDto,
	ListUsersResponse,
	CreateUserRequest,
	CreateUserResponse,
	MemberHitDto,
	SearchMembersResponse,
	MemberNamesResponse,
	ReportingChangeDto,
	ListReportingHistoryResponse,
	UpdateUserProfileRequest,
	HandoverPreviewDto,
	HandoverRequestDto,
	DeactivateUserRequest,
	AssignUserRoleRequest,
	ReplaceUserPermissionOverridesRequest,
	AssignUserManagerRequest,
	TransferReportsRequest,
	TransferReportsResponse,
	RoleDto,
	StatusCounts,
	ListRolesResponse,
	CreateRoleRequest,
	UpdateRoleRequest,
	SetRoleParentRequest,
	ReplaceRolePermissionsRequest,
	RolePermissionRequest,
	ListAllTenantsResponse,
	PersonDto,
	ListPersonMembershipsResponse,
	UpdatePersonProfileRequest,
	GlobalSuspendPersonRequest,
	PlatformAccessDto,
	ListPlatformAccessResponse,
	PlatformStatsDeltas,
	PlatformStatsResponse,
	CreateImpersonationSessionRequest,
	CreateImpersonationSessionResponse,
	ImpersonationSessionDto,
	ListImpersonationSessionsResponse,
	SearchPersonHit,
	SearchTenantHit,
	SearchResponse,
	CreatePermissionRequestRequest,
	CreatePermissionRequestResponse,
	PermissionRequestDto,
	ListPermissionRequestsResponse,
	ApprovePermissionRequestRequest,
	DenyPermissionRequestRequest,
	CreateUnverifiedContactRequest,
	CreateUnverifiedContactResponse,
	UnverifiedContactDto,
	ListUnverifiedContactsResponse,
	LogVerificationCallRequest,
	LogVerificationCallResponse,
	VerifyUnverifiedContactResponse,
	RejectUnverifiedContactRequest,
	MarketplaceLeadDto,
	BrowseMarketplaceResponse,
	PurchaseLeadRequest,
	PurchaseLeadResponse,
	TopupLeadCreditsRequest,
	TopupLeadCreditsResponse,
	LeadCreditBalanceResponse,
	CreateProductRequest,
	CreateProductResponse,
	ProductDto,
	ListProductsResponse,
	UpdateProductRequest,
	ProductCategoryDto,
	ListProductCategoriesResponse,
	MovementDto,
	ProductMovementDto,
	ListProductMovementsResponse,
	AddBatchRequest,
	AddBatchResponse,
	BatchDto,
	ListBatchesResponse,
	FefoBatchesResponse,
	LogMovementRequest,
	LogMovementResponse,
	ListMovementsResponse,
	GstStateCode,
	CreateLeadRequest,
	CreateLeadResponse,
	CrmLeadDto,
	ListLeadsResponse,
	UpdateLeadRequest,
	AssignLeadRequest,
	AssignLeadResponse,
	HandoverSummaryResponse,
	BulkAssignLeadsRequest,
	BulkAssignLeadsResponse,
	ChangeStageRequest,
	ChangeTemperatureRequest,
	LeadAssignmentDto,
	ListLeadAssignmentsResponse,
	LeadReminderAssignmentDto,
	ListLeadReminderAssignmentsResponse,
	ReminderDto,
	ListRemindersResponse,
	LeadCallDto,
	ListLeadCallsResponse,
	LogCallRequest,
	LogCallResponse,
	CreateWorkItemRequest,
	CreateWorkItemResponse,
	WorkItemDto,
	ListWorkItemsResponse,
	DashboardResponse,
	TasksHandoverSummaryResponse,
	BulkReassignWorkItemsRequest,
	BulkReassignWorkItemsResponse,
	WorkItemAssignmentDto,
	ListWorkItemAssignmentsResponse,
	CancelWorkItemRequest,
	ReassignWorkItemRequest,
	CreateConsignmentNoteRequest,
	CreateConsignmentNoteResponse,
	ConsignmentNoteDto,
	ListConsignmentNotesResponse,
	MarkDispatchedRequest,
	MarkFailedRequest,
	QuotationLineRequest,
	CreateQuotationRequest,
	CreateQuotationResponse,
	OrderLineItemDto,
	QuotationDiscount,
	QuotationDto,
	ListQuotationsResponse,
	ReviseQuotationRequest,
	ApproveQuotationResponse,
	QuotationPricingRulesDto,
	RequestDiscountApprovalRequest,
	CreatedIdResponse,
	ApprovalDto,
	ListApprovalsResponse,
	RejectApprovalRequest,
	RejectQuotationRequest,
	HomePeekRow,
	HomeSubject,
	HomeRow,
	HomeChequeTotal,
	HomeSummary,
	ReceivableDto,
	ListReceivablesResponse,
	PaymentReminderDto,
	ReceivableDetailDto,
	ChangeDueDateRequest,
	LogReminderRequest,
	DepositSlipChequeDto,
	DepositSlipDto,
	ListDepositSlipsResponse,
	CreateDepositSlipRequest,
	SetDepositSlipChequesRequest,
	DepositSlipDayRequest,
	CustomerAccountRowDto,
	ListCustomerAccountsResponse,
	CustomerAccountDto,
	SetCustomerAccountRequest,
	ChequeAllocationDto,
	ChequeReturnDto,
	ChequeLegalDto,
	ChequeDto,
	ListChequesResponse,
	RecordChequeRequest,
	ChequeSeriesItem,
	RecordChequeSeriesRequest,
	RecordChequeSeriesResponse,
	SetChequeAllocationsRequest,
	ChequeDayRequest,
	BounceChequeRequest,
	ReturnChequeRequest,
	ChequeNoticeRequest,
	ChequeComplaintRequest,
	OrderReceivableDto,
	OrderDto,
	ListOrdersResponse,
	RecordTokenPaymentRequest,
	ConfirmOrderRequest,
	PackOrderRequest,
	InvoiceTaxLineDto,
	InvoiceDto,
	InvoiceOrderResponse,
	CancelOrderRequest,
	PaymentDto,
	ListPaymentsResponse,
	RecordPaymentRequest,
	RecordPaymentResponse,
	CreditNoteLineDto,
	CreditNoteDto,
	ListCreditNotesResponse,
	MintCreditNoteRequest,
	MintCreditNoteResponse,
	SalesTargetProduct,
	SalesTargetNode,
	SalesTargetsResponse,
	SetSalesTargetLine,
	SetSalesTargetMonthPlan,
	SetSalesTargetMonthsRequest,
	SetSalesTargetPlan,
	SetSalesTargetsRequest,
	SalesTargetVersion,
	SalesTargetHistoryResponse,
	WriteOffDto,
	ListWriteOffsResponse,
	PostWriteOffRequest,
	PostWriteOffResponse,
	LoseLeadRequest,
	CreateReminderRequest,
	CreateReminderResponse,
	CancelReminderRequest,
	NotificationDto,
	ListNotificationsResponse,
	UnreadCountResponse,
	MarkAllReadResponse,
	CompanyGstRateDto,
	CompanyScheduleClassDto,
	CompanyApprovalTierLimits,
	CompanyCommercePolicy,
	CompanySettingOption,
	CompanySettingsDto,
	PatchCompanySettingsRequest,
	CompanySettingsHistoryEntry,
	ListCompanySettingsHistoryResponse,
	ListCompanyGstRatesResponse,
	CreateCompanyGstRateRequest,
	CompanyGstRateChangedDto,
	PatchCompanyGstRateRequest,
	BankAccountDto,
	ListBankAccountsResponse,
	BankAccountRequest,
	CompanyScheduleClassesDto,
	CreateCompanyScheduleClassRequest,
	PatchCompanyScheduleClassRequest,
	CompanyScheduleClassStatusRequest,
	PurchaseSupplierRequest,
	PurchaseCreatedResponse,
	PurchaseSupplierRow,
	PurchaseSupplierPage,
	PurchaseSupplierOptions,
	PurchaseSupplier,
	PurchaseLedgerPage,
	PurchaseMaterialRequest,
	PurchaseMaterialPage,
	PurchaseMaterialOptions,
	PurchaseMaterial,
	PurchaseMaterialAdjustRequest,
	PurchaseMovementPage,
	PurchaseOrderLineRequest,
	PurchaseOrderRequest,
	PurchaseOrderRow,
	PurchaseOrderPage,
	PurchaseOrderLine,
	PurchaseLinkedDoc,
	PurchaseOrder,
	PurchaseReasonRequest,
	PurchaseReceiptLineRequest,
	PurchaseGoodsReceiptRequest,
	PurchaseGoodsReceiptPage,
	PurchaseReceiptLine,
	PurchaseGoodsReceipt,
	PurchaseBillLineRequest,
	PurchaseBillRequest,
	PurchaseBillPage,
	PurchaseBillLine,
	PurchaseBill,
	PurchaseAllocation,
	PurchasePaymentRequest,
	PurchasePaymentPage,
	PurchasePayment,
	postApiv1purchasepaymentsPaymentIdallocations_Body,
	PurchasePayableRow,
	PurchasePayablePage,
	PurchaseBucket,
	PurchaseAgeing,
	PurchaseDebitNoteLineRequest,
	PurchaseDebitNoteRequest,
	PurchaseDebitNotePage,
	PurchaseDebitNoteLine,
	PurchaseDebitNote,
	PurchaseCreditNoteRequest,
	PurchaseChallanLineRequest,
	PurchaseChallanRequest,
	PurchaseChallanPage,
	PurchaseBalances,
	PurchaseItc04,
	PurchaseChallanLine,
	PurchaseChallanReceiptLine,
	PurchaseChallanReceipt,
	PurchaseChallan,
	PurchaseChallanReceiptRequest,
	PurchaseSummary
};

export const schemas = {
	LoginRequest,
	LoginResponse,
	ErrorResponse,
	RefreshRequest,
	LogoutRequest,
	RequestPasswordResetRequest,
	ResetPasswordRequest,
	ChangePasswordRequest,
	RequestEmailChangeRequest,
	ConfirmEmailChangeRequest,
	CapabilityRoleDto,
	PasswordRulesDto,
	ImpersonationContextDto,
	CapabilitiesDto,
	PreferencesRequest,
	PreferencesDto,
	AuditEventDto,
	ListAuditEventsResponse,
	SessionDto,
	ListSessionsResponse,
	RevokeAllSessionsRequest,
	RevokeAllSessionsResponse,
	AdminAddressDto,
	PasswordPolicyDto,
	TenantDto,
	ListTenantsResponse,
	RegisterTenantRequest,
	RegisterTenantResponse,
	UpdateTenantProfileRequest,
	UpdateTenantStatutoryRequest,
	AdminAddressInput,
	UpdateTenantAdminContactRequest,
	UpdateTenantSettingsRequest,
	UpdateTenantDisplayPreferencesRequest,
	SuspendTenantRequest,
	GrantedOverrideDto,
	UserPermissionOverridesDto,
	UserHandoverDto,
	UserDto,
	ListUsersResponse,
	CreateUserRequest,
	CreateUserResponse,
	MemberHitDto,
	SearchMembersResponse,
	MemberNamesResponse,
	ReportingChangeDto,
	ListReportingHistoryResponse,
	UpdateUserProfileRequest,
	HandoverPreviewDto,
	HandoverRequestDto,
	DeactivateUserRequest,
	AssignUserRoleRequest,
	ReplaceUserPermissionOverridesRequest,
	AssignUserManagerRequest,
	TransferReportsRequest,
	TransferReportsResponse,
	RoleDto,
	StatusCounts,
	ListRolesResponse,
	CreateRoleRequest,
	UpdateRoleRequest,
	SetRoleParentRequest,
	ReplaceRolePermissionsRequest,
	RolePermissionRequest,
	ListAllTenantsResponse,
	PersonDto,
	ListPersonMembershipsResponse,
	UpdatePersonProfileRequest,
	GlobalSuspendPersonRequest,
	PlatformAccessDto,
	ListPlatformAccessResponse,
	PlatformStatsDeltas,
	PlatformStatsResponse,
	CreateImpersonationSessionRequest,
	CreateImpersonationSessionResponse,
	ImpersonationSessionDto,
	ListImpersonationSessionsResponse,
	SearchPersonHit,
	SearchTenantHit,
	SearchResponse,
	CreatePermissionRequestRequest,
	CreatePermissionRequestResponse,
	PermissionRequestDto,
	ListPermissionRequestsResponse,
	ApprovePermissionRequestRequest,
	DenyPermissionRequestRequest,
	CreateUnverifiedContactRequest,
	CreateUnverifiedContactResponse,
	UnverifiedContactDto,
	ListUnverifiedContactsResponse,
	LogVerificationCallRequest,
	LogVerificationCallResponse,
	VerifyUnverifiedContactResponse,
	RejectUnverifiedContactRequest,
	MarketplaceLeadDto,
	BrowseMarketplaceResponse,
	PurchaseLeadRequest,
	PurchaseLeadResponse,
	TopupLeadCreditsRequest,
	TopupLeadCreditsResponse,
	LeadCreditBalanceResponse,
	CreateProductRequest,
	CreateProductResponse,
	ProductDto,
	ListProductsResponse,
	UpdateProductRequest,
	ProductCategoryDto,
	ListProductCategoriesResponse,
	MovementDto,
	ProductMovementDto,
	ListProductMovementsResponse,
	AddBatchRequest,
	AddBatchResponse,
	BatchDto,
	ListBatchesResponse,
	FefoBatchesResponse,
	LogMovementRequest,
	LogMovementResponse,
	ListMovementsResponse,
	GstStateCode,
	CreateLeadRequest,
	CreateLeadResponse,
	CrmLeadDto,
	ListLeadsResponse,
	UpdateLeadRequest,
	AssignLeadRequest,
	AssignLeadResponse,
	HandoverSummaryResponse,
	BulkAssignLeadsRequest,
	BulkAssignLeadsResponse,
	ChangeStageRequest,
	ChangeTemperatureRequest,
	LeadAssignmentDto,
	ListLeadAssignmentsResponse,
	LeadReminderAssignmentDto,
	ListLeadReminderAssignmentsResponse,
	ReminderDto,
	ListRemindersResponse,
	LeadCallDto,
	ListLeadCallsResponse,
	LogCallRequest,
	LogCallResponse,
	CreateWorkItemRequest,
	CreateWorkItemResponse,
	WorkItemDto,
	ListWorkItemsResponse,
	DashboardResponse,
	TasksHandoverSummaryResponse,
	BulkReassignWorkItemsRequest,
	BulkReassignWorkItemsResponse,
	WorkItemAssignmentDto,
	ListWorkItemAssignmentsResponse,
	CancelWorkItemRequest,
	ReassignWorkItemRequest,
	CreateConsignmentNoteRequest,
	CreateConsignmentNoteResponse,
	ConsignmentNoteDto,
	ListConsignmentNotesResponse,
	MarkDispatchedRequest,
	MarkFailedRequest,
	QuotationLineRequest,
	CreateQuotationRequest,
	CreateQuotationResponse,
	OrderLineItemDto,
	QuotationDiscount,
	QuotationDto,
	ListQuotationsResponse,
	ReviseQuotationRequest,
	ApproveQuotationResponse,
	QuotationPricingRulesDto,
	RequestDiscountApprovalRequest,
	CreatedIdResponse,
	ApprovalDto,
	ListApprovalsResponse,
	RejectApprovalRequest,
	RejectQuotationRequest,
	HomePeekRow,
	HomeSubject,
	HomeRow,
	HomeChequeTotal,
	HomeSummary,
	ReceivableDto,
	ListReceivablesResponse,
	PaymentReminderDto,
	ReceivableDetailDto,
	ChangeDueDateRequest,
	LogReminderRequest,
	DepositSlipChequeDto,
	DepositSlipDto,
	ListDepositSlipsResponse,
	CreateDepositSlipRequest,
	SetDepositSlipChequesRequest,
	DepositSlipDayRequest,
	CustomerAccountRowDto,
	ListCustomerAccountsResponse,
	CustomerAccountDto,
	SetCustomerAccountRequest,
	ChequeAllocationDto,
	ChequeReturnDto,
	ChequeLegalDto,
	ChequeDto,
	ListChequesResponse,
	RecordChequeRequest,
	ChequeSeriesItem,
	RecordChequeSeriesRequest,
	RecordChequeSeriesResponse,
	SetChequeAllocationsRequest,
	ChequeDayRequest,
	BounceChequeRequest,
	ReturnChequeRequest,
	ChequeNoticeRequest,
	ChequeComplaintRequest,
	OrderReceivableDto,
	OrderDto,
	ListOrdersResponse,
	RecordTokenPaymentRequest,
	ConfirmOrderRequest,
	PackOrderRequest,
	InvoiceTaxLineDto,
	InvoiceDto,
	InvoiceOrderResponse,
	CancelOrderRequest,
	PaymentDto,
	ListPaymentsResponse,
	RecordPaymentRequest,
	RecordPaymentResponse,
	CreditNoteLineDto,
	CreditNoteDto,
	ListCreditNotesResponse,
	MintCreditNoteRequest,
	MintCreditNoteResponse,
	SalesTargetProduct,
	SalesTargetNode,
	SalesTargetsResponse,
	SetSalesTargetLine,
	SetSalesTargetMonthPlan,
	SetSalesTargetMonthsRequest,
	SetSalesTargetPlan,
	SetSalesTargetsRequest,
	SalesTargetVersion,
	SalesTargetHistoryResponse,
	WriteOffDto,
	ListWriteOffsResponse,
	PostWriteOffRequest,
	PostWriteOffResponse,
	LoseLeadRequest,
	CreateReminderRequest,
	CreateReminderResponse,
	CancelReminderRequest,
	NotificationDto,
	ListNotificationsResponse,
	UnreadCountResponse,
	MarkAllReadResponse,
	CompanyGstRateDto,
	CompanyScheduleClassDto,
	CompanyApprovalTierLimits,
	CompanyCommercePolicy,
	CompanySettingOption,
	CompanySettingsDto,
	PatchCompanySettingsRequest,
	CompanySettingsHistoryEntry,
	ListCompanySettingsHistoryResponse,
	ListCompanyGstRatesResponse,
	CreateCompanyGstRateRequest,
	CompanyGstRateChangedDto,
	PatchCompanyGstRateRequest,
	BankAccountDto,
	ListBankAccountsResponse,
	BankAccountRequest,
	CompanyScheduleClassesDto,
	CreateCompanyScheduleClassRequest,
	PatchCompanyScheduleClassRequest,
	CompanyScheduleClassStatusRequest,
	PurchaseSupplierRequest,
	PurchaseCreatedResponse,
	PurchaseSupplierRow,
	PurchaseSupplierPage,
	PurchaseSupplierOptions,
	PurchaseSupplier,
	PurchaseLedgerPage,
	PurchaseMaterialRequest,
	PurchaseMaterialPage,
	PurchaseMaterialOptions,
	PurchaseMaterial,
	PurchaseMaterialAdjustRequest,
	PurchaseMovementPage,
	PurchaseOrderLineRequest,
	PurchaseOrderRequest,
	PurchaseOrderRow,
	PurchaseOrderPage,
	PurchaseOrderLine,
	PurchaseLinkedDoc,
	PurchaseOrder,
	PurchaseReasonRequest,
	PurchaseReceiptLineRequest,
	PurchaseGoodsReceiptRequest,
	PurchaseGoodsReceiptPage,
	PurchaseReceiptLine,
	PurchaseGoodsReceipt,
	PurchaseBillLineRequest,
	PurchaseBillRequest,
	PurchaseBillPage,
	PurchaseBillLine,
	PurchaseBill,
	PurchaseAllocation,
	PurchasePaymentRequest,
	PurchasePaymentPage,
	PurchasePayment,
	postApiv1purchasepaymentsPaymentIdallocations_Body,
	PurchasePayableRow,
	PurchasePayablePage,
	PurchaseBucket,
	PurchaseAgeing,
	PurchaseDebitNoteLineRequest,
	PurchaseDebitNoteRequest,
	PurchaseDebitNotePage,
	PurchaseDebitNoteLine,
	PurchaseDebitNote,
	PurchaseCreditNoteRequest,
	PurchaseChallanLineRequest,
	PurchaseChallanRequest,
	PurchaseChallanPage,
	PurchaseBalances,
	PurchaseItc04,
	PurchaseChallanLine,
	PurchaseChallanReceiptLine,
	PurchaseChallanReceipt,
	PurchaseChallan,
	PurchaseChallanReceiptRequest,
	PurchaseSummary
};

/** One operation in api/openapi.yaml. `path` uses `:param` segments; `response` is the main 2xx schema (z.void() for 204). */
export interface GeneratedEndpoint {
	readonly method: 'get' | 'post' | 'put' | 'patch' | 'delete';
	readonly path: string;
	readonly response: z.ZodType;
	readonly [key: string]: unknown;
}

export const endpoints: readonly GeneratedEndpoint[] = [
	{
		method: 'post',
		path: '/api/v1/auth/change-password',
		alias: 'postApiv1authchangePassword',
		description: `Current password verified even when authenticated (security.md &quot;Password change&quot;).
Allowed while &#x60;must_change_password&#x60; is pending: this is the way out of the
forced-change state. The change rotates the security stamp, clears the flag and,
in the same transaction, revokes EVERY refresh session of the person (the access
token carries no session id, so the caller&#x27;s own session is ended too).
Contract: &#x60;204&#x60;; the access token used is now &#x60;401 stale_token&#x60; (at once on every instance
when the api&#x27;s cache is reachable, otherwise within the 30 s lifetime of the cached
stamp); every refresh
token the person held is now &#x60;401&#x60; on refresh; the caller signs in again with the
new password, and that login (and its refreshes) carries no flag.

The new password is checked against the password policy of the caller&#x27;s OWN tenant
(the token&#x27;s &#x60;tenant_id&#x60;, never an operator&#x27;s acted-on scope; the default policy when
that tenant is gone) BEFORE the current password is verified, so a refused password
costs no hashing: &#x60;422 password_policy_violation&#x60; with &#x60;errors.new_password&#x60;. A current
password over 1024 bytes is answered as an incorrect one without being hashed.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ChangePasswordRequest
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Incorrect current password, or the access token is stale (&#x60;stale_token&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60;. The token is an impersonation token; changing
a password is never reachable with one. (This operation is on the forced-change
allowlist, so &#x60;password_change_required&#x60; does not apply.)
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;password_policy_violation&#x60; (see PasswordPolicyViolation; field &#x60;errors.new_password&#x60;),
&#x60;password_breached&#x60;, or &#x60;password_same_as_current&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 503,
				description: `Every password-hashing slot of this process was busy for longer than the queue
timeout (the process bounds concurrent Argon2id work, ADR 0068 D12), or the caller&#x27;s
own address already had its share of operations running and a full line of waiting
ones. A caller&#x27;s operations beyond its share WAIT their turn (within the same queue
timeout) instead of failing, so a burst from one office address is served; only the
wait that runs out, or the line that is full, answers this. Nothing was done and
nothing was counted; retry after &#x60;Retry-After&#x60; seconds. Every login branch (real
account, unknown email, locked account) answers this the same way.
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/confirm-email-change',
		alias: 'postApiv1authconfirmEmailChange',
		description: `Anonymous endpoint (the confirmation token IS the proof). The
uniqueness check on the target email happens here; a 400 with
&#x60;email_change_token_invalid&#x60; covers both expired tokens AND
target-email collisions.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ token: z.string() }).passthrough()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/login',
		alias: 'postApiv1authlogin',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LoginRequest
			}
		],
		response: LoginResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `&#x60;invalid_credentials&#x60;: a wrong password, an unknown or malformed email, a person
with no usable membership, all in the same shape. The body carries
&#x60;attempts_left&#x60;: how many more wrong passwords this address may try before the
account pauses (&#x60;423&#x60;), counted from the attempt just refused (&#x60;9&#x60; after the
first of ten). It is present for EVERY address, with the same countdown (a
real account keeps its own counter, an address with no account a counter keyed
by a hash of the email, and a malformed email always answers &#x60;9&#x60;), so it says
nothing about whether an account exists. The attempt that crosses the threshold
is the &#x60;423&#x60;, never a &#x60;401&#x60; with &#x60;0&#x60;. A person with no usable membership who
sends the RIGHT password gets exactly the answer of a wrong one: the attempt
counts, the countdown goes on, and on the tenth try it is the &#x60;423&#x60;. Only a
sign-in that opens a session clears the count.
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;account_suspended&#x60;: the password was CORRECT but the person is deactivated or
globally suspended (an administrator turned the sign-in off). Answered only
after the password was verified, exactly like &#x60;tenant_suspended&#x60;: a wrong
password for the same person is the ordinary &#x60;401 invalid_credentials&#x60;, and
counts toward the same pause as an unknown email&#x27;s. The web says &quot;Your sign-in
at your company has been turned off. Ask your company&#x27;s admin to turn it back
on.&quot; and never names the reason. It is also the answer when the person is
deactivated or suspended while the sign-in is being completed.

&#x60;tenant_suspended&#x60;: the password was CORRECT but the person&#x27;s company is
suspended (an operator suspended it; reactivation restores sign-in). It is
answered only after the password was verified, so a wrong password or an unknown
email still answers &#x60;401 invalid_credentials&#x60; and the code tells a stranger
nothing. &#x60;tenant_not_active&#x60;: the password was CORRECT but the company is
neither active nor suspended, that is &#x60;pending&#x60;; same rule (owner ruling
2026-11-21: only an active company&#x27;s members sign in; an operator&#x27;s activation
brings them back). A company registered by an operator is created &#x60;active&#x60;, so
its first admin signs in. A company with no usable membership stays
&#x60;401 invalid_credentials&#x60;. A company is never deleted: it is pending, active or
suspended.
`,
				schema: ErrorResponse
			},
			{
				status: 423,
				description: `Account locked after [person.MaxFailedLogins] consecutive
failed login attempts within [person.LockoutWindow] per
NIST 800-63B §5.2.2 + ADR 0053. Retry-After header carries
integer seconds until unlock (RFC 7231 §7.1.3 delta-seconds).
An email with no usable account (unknown, deactivated, GLOBALLY
SUSPENDED) locks on the same schedule and answers identically, so 423 does not
reveal that an account exists (ADR 0068 D12). While locked, even the correct
password answers 423.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `&#x60;rate_limited&#x60;, with &#x60;Retry-After&#x60; in whole seconds (rounded up). Sign-in is limited
per PERSON, from every network address together, and no per-address limit applies
to it (ADR 0068 D11 addendum 2, owner decision 2026-11-29): one email may be tried 12
times in a row, then 6 a minute, so ten wrong passwords always reach the &#x60;423&#x60;
first, and colleagues behind the same office or carrier address each have their own
budget. The person is a keyed hash of the email&#x27;s canonical form (the one sign-in
itself uses: trimmed, display name dropped, lowercased), or of the trimmed, lowercased
input when it is not an address, so spellings of one address share one budget. It is
never looked up, so an unknown, known or malformed email is limited alike and a
&#x60;429&#x60; says nothing about whether an account exists. A body that is not a JSON object
with a string &#x60;email&#x60; is limited by nothing and refused (&#x60;400 invalid_body&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			},
			{
				status: 503,
				description: `Every password-hashing slot of this process was busy for longer than the queue
timeout (the process bounds concurrent Argon2id work, ADR 0068 D12), or the caller&#x27;s
own address already had its share of operations running and a full line of waiting
ones. A caller&#x27;s operations beyond its share WAIT their turn (within the same queue
timeout) instead of failing, so a burst from one office address is served; only the
wait that runs out, or the line that is full, answers this. Nothing was done and
nothing was counted; retry after &#x60;Retry-After&#x60; seconds. Every login branch (real
account, unknown email, locked account) answers this the same way.
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/logout',
		alias: 'postApiv1authlogout',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LogoutRequest
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/auth/me/activity',
		alias: 'getApiv1authmeactivity',
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			}
		],
		response: ListAuditEventsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60; (the token is an impersonation token, and this
account route is never reachable with one) or &#x60;error: password_change_required&#x60;
(the token carries &#x60;must_change_password&#x60;). Neither carries &#x60;WWW-Authenticate&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/auth/me/capabilities',
		alias: 'getApiv1authmecapabilities',
		description: `Auth0 &#x60;/userinfo&#x60; canon. Returns JWT-resident fields (no DB hit) plus
cached profile enrichment (email + name + role names). The frontend
uses this to drive nav / tier / button-visibility without decoding
the JWT. Allowed while &#x60;must_change_password&#x60; is pending (the response
reports it, so the front-end can render the forced-change screen).

&#x60;password_policy&#x60; is the password policy that binds the caller: the policy
of the caller&#x27;s OWN tenant (the tenant of the token, never an operator&#x27;s
acted-on &#x60;X-Tenant-Id&#x60;, which this route ignores), the system default when
the tenant has none. The system default is 8 characters minimum with an upper-case
letter, a lower-case letter, a digit and a symbol (owner ruling 2026-11-21; it was 12;
8 is also the lowest minimum a tenant may set); a tenant that stored its own policy,
including a stored 12, keeps it. It is the same policy &#x60;POST /auth/change-password&#x60;
enforces, so the change-password page (including the forced screen) can show
the rules before the first attempt. It is read fresh on every call, not from
the cached bundle. An impersonation session reads this route and sees the
impersonated tenant&#x27;s rules (the token&#x27;s tenant is the impersonated one);
change-password itself is refused to it.

There is deliberately NO anonymous policy endpoint. The password-reset page
learns the rules only from the 422 &#x60;password_policy_violation&#x60; answer to a
reset made with a valid token (&#x60;errors&#x60; lists the failed rule codes): a
holder of a valid emailed token is the only anonymous party that is told
anything about the tenant&#x27;s settings, and the answer is limited to rule
codes.
`,
		requestFormat: 'json',
		response: CapabilitiesDto,
		errors: [
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/auth/me/preferences',
		alias: 'getApiv1authmepreferences',
		description: `Needs only a signed-in session: the person is the token&#x27;s subject, so no permission is
involved and no other person&#x27;s look can be named. The look belongs to the PERSON, not to a
company: it is the same in every company they act in. A person who never saved one gets the
defaults (&#x60;iris&#x60;, &#x60;light&#x60;, &#x60;bottom&#x60;, &#x60;auto_hide_dock&#x60; false, &#x60;comfortable&#x60;, &#x60;glass&#x60;) with
&#x60;updated_at: null&#x60;: always 200, and &#x60;updated_at&#x60; is how the web tells defaults from a saved
look (null means push the device&#x27;s own look with PUT; otherwise the newer side wins).
An impersonation session is refused (&#x60;403 impersonation_not_allowed&#x60;): the look is the
person&#x27;s own.
`,
		requestFormat: 'json',
		response: PreferencesDto,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60;. The token is an impersonation token; changing
a password is never reachable with one. (This operation is on the forced-change
allowlist, so &#x60;password_change_required&#x60; does not apply.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/auth/me/preferences',
		alias: 'putApiv1authmepreferences',
		description: `Replaces the whole look and answers the stored resource exactly as the GET does (200, ADR
0074; 204 in the rare case the follow-up read fails after the save committed). Every key is
required (a missing or mistyped key is 400 &#x60;invalid_body&#x60; naming the field). A value outside
its list is 422 &#x60;validation_failed&#x60; with &#x60;errors.&lt;field&gt;: [&quot;not_in_list&quot;]&#x60; (an empty one is
&#x60;required&#x60;) for every refused field, and nothing is written. The row is created on the first
save and updated after; it is never deleted.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PreferencesRequest
			}
		],
		response: PreferencesDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60;. The token is an impersonation token; changing
a password is never reachable with one. (This operation is on the forced-change
allowlist, so &#x60;password_change_required&#x60; does not apply.)
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;validation_failed&#x60; with the refused fields in &#x60;errors&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/refresh',
		alias: 'postApiv1authrefresh',
		description: `Rotates the refresh token and reissues the access token. Re-presenting a just-rotated token within the grace window (default 30 s, at most 120 s, &#x60;Refresh.GraceWindow&#x60;) returns the SAME successor (a deterministic derivation: no new token row is written), so two tabs or a retried request after a lost response do not end the session. That holds ONLY for the client that rotated the token (the client address the rate limiters use: behind the BFF its &#x60;X-Forwarded-For&#x60;; only a keyed hash of it is stored) and for at most 3 replays per token. A replay from another client, a 4th replay, a token whose consumer was not recorded, a replay outside the window, a token two or more generations old, or one whose successor has been used is token reuse: the whole family is revoked and the answer is &#x60;401 refresh_rejected&#x60;. A client whose address changes inside the window (a phone switching networks) between a lost response and its retry is therefore signed out. A revoked family never answers a replay, whatever the window says (logout, password change and reset revoke every family of the person). The answer to a replay is indistinguishable from the first answer, apart from the access token&#x27;s own issue time.
A session ends &#x60;Refresh.AbsoluteTTL&#x60; (default 14 days, &#x60;LEADKART_REFRESH__ABSOLUTE_TTL&#x60;) after the login that opened it, however often it was refreshed: the first refresh after that answers &#x60;401 refresh_rejected&#x60; with &#x60;reason: session_expired&#x60; (sign in again) and the family is revoked (&#x60;absolute_ttl&#x60;). A session also ends when it sits IDLE: each refresh token lives &#x60;Refresh.SlidingTTL&#x60; (default 24 hours, &#x60;LEADKART_REFRESH__SLIDING_TTL&#x60;; a session unused for 24 hours ends) from its issue, never past the absolute deadline, and every rotation renews it (a grace replay does not). The first refresh after the token ran out answers the same &#x60;401 refresh_rejected&#x60; with &#x60;reason: session_expired&#x60; and the family is revoked (&#x60;idle_timeout&#x60;). A globally suspended person is refused (the family is revoked), and so is a member of a SUSPENDED company: &#x60;401 refresh_rejected&#x60; with &#x60;reason: tenant_suspended&#x60; (the family is revoked as &#x60;tenant_suspended&#x60;; a reactivated company&#x27;s members sign in again, the old session does not return). A member of a company that is &#x60;pending&#x60; is refused the same way with &#x60;reason: tenant_not_active&#x60; (the family is revoked as &#x60;tenant_not_active&#x60;; an activated company&#x27;s members sign in again). Suspending a company also revokes its members&#x27; families (outbox subscriber), but an access token already issued stays valid until its own expiry (600 s).
Refresh is limited per SESSION (the family the presented token belongs to), never per network address: 30 a minute, burst 20 (&#x60;LEADKART_RATE_LIMIT__REFRESH__*&#x60;). Over it the answer is &#x60;429 rate_limited&#x60; with &#x60;Retry-After&#x60; and nothing is rotated: keep the session and retry. A token that names no session spends nothing.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ refresh_token: z.string() }).passthrough()
			}
		],
		response: LoginResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Refresh rejected (consumed / expired / family revoked / reuse). For a session that
ended by time (absolute lifetime or idle timeout) the body carries
&#x60;reason: session_expired&#x60;; for a session a sign-in on another device ended (one
device at a time) &#x60;reason: session_replaced&#x60;; for a member of a suspended company
&#x60;reason: tenant_suspended&#x60;; for a member of a pending
company &#x60;reason: tenant_not_active&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/request-email-change',
		alias: 'postApiv1authrequestEmailChange',
		description: `Authenticated route — PersonID derived from JWT Subject; new email
in the body. Confirmation link is emailed to the NEW address.
Per Auth0 / Okta / Microsoft Entra ID canon: ALWAYS returns 204
regardless of whether the target email is already taken — defeats
account enumeration. The unique-index at apply time enforces the
actual constraint via POST /api/v1/auth/confirm-email-change.
A malformed new email is 400 &#x60;invalid_email&#x60; with &#x60;errors{new_email: [&quot;invalid_email&quot;]}&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ new_email: z.string().email() }).passthrough()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60; (the token is an impersonation token, and this
account route is never reachable with one) or &#x60;error: password_change_required&#x60;
(the token carries &#x60;must_change_password&#x60;). Neither carries &#x60;WWW-Authenticate&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/request-password-reset',
		alias: 'postApiv1authrequestPasswordReset',
		description: `ALWAYS returns 204 regardless of whether the email is registered (Auth0/Okta canon — defeats account
enumeration). The answer is released no earlier than a fixed 300 ms after the handler starts, so
response time does not reveal whether the address has an account either. The 300 ms is measured
from when the handler starts: the limiters and middleware before it are not included.

The link the person receives works for one hour (a fixed product rule, not data). Asking
again too soon is refused with &#x60;429&#x60; and &#x60;Retry-After&#x60; in whole seconds (5 requests a
minute per person from every address together, so at most 12 s; no per-address limit
applies, ADR 0068 D11 addendum 2): that is the resend pause the &quot;check your email&quot; screen counts
down. The email is counted as a keyed hash of its canonical form (the one the reset
itself uses: trimmed, display name dropped, lowercased), or of the trimmed, lowercased
input when it is not an address, so spellings of one address share one budget. It is
never looked up, so the &#x60;429&#x60; is the same for a registered, unregistered or malformed
email. The &#x60;204&#x60; stays
empty and is never refused by a rule about the address.

One person gets at most one reset email a minute, whoever asks and from wherever: a
request within 60 s of the person&#x27;s pending reset answers the same &#x60;204&#x60; and sends
nothing, and the link already sent stays the valid one. After 60 s a new request
sends a fresh link and the earlier one stops working.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ email: z.string().email() }).passthrough()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/auth/reset-password',
		alias: 'postApiv1authresetPassword',
		description: `The token is validated FIRST (state and expiry), before any password work: an unknown,
consumed, expired, or suspended-person&#x27;s token answers &#x60;400 reset_token_invalid&#x60;
whatever the password is (an expired pending reset is cleared), so the answer
reveals nothing about whether an account exists or which tenant it belongs to.
Only then is the new password checked against the policy of the tenant of the person&#x27;s
active membership (the default policy when there is none): only a holder of a live
token can see &#x60;422 password_policy_violation&#x60; (field &#x60;errors.new_password&#x60;) or
&#x60;422 password_breached&#x60;. A refused password leaves the token usable but counts: after
5 refusals the token is invalidated (&#x60;400 reset_token_invalid&#x60;), so a link cannot be
probed forever. There is no same-as-current check on a reset (with a valid token it
would be an oracle for the current password): resetting to the current password
succeeds. Confirmations are limited per PERSON (the one a live token names), never per
network address: 10 a minute, burst 10, before any password work (&#x60;429&#x60; + &#x60;Retry-After&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ResetPasswordRequest
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;password_policy_violation&#x60; (see PasswordPolicyViolation; field &#x60;new_password&#x60;)
or &#x60;password_breached&#x60;. (&#x60;password_same_as_current&#x60; is change-password only.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 503,
				description: `Every password-hashing slot of this process was busy for longer than the queue
timeout (the process bounds concurrent Argon2id work, ADR 0068 D12), or the caller&#x27;s
own address already had its share of operations running and a full line of waiting
ones. A caller&#x27;s operations beyond its share WAIT their turn (within the same queue
timeout) instead of failing, so a burst from one office address is served; only the
wait that runs out, or the line that is full, answers this. Nothing was done and
nothing was counted; retry after &#x60;Retry-After&#x60; seconds. Every login branch (real
account, unknown email, locked account) answers this the same way.
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/auth/sessions',
		alias: 'getApiv1authsessions',
		requestFormat: 'json',
		response: ListSessionsResponse,
		errors: [
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60; (the token is an impersonation token, and this
account route is never reachable with one) or &#x60;error: password_change_required&#x60;
(the token carries &#x60;must_change_password&#x60;). Neither carries &#x60;WWW-Authenticate&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'delete',
		path: '/api/v1/auth/sessions',
		alias: 'deleteApiv1authsessions',
		description: `The body is optional; an empty body (or &#x60;except_current: false&#x60;) revokes every session of the caller, this one included. With &#x60;except_current: true&#x60; the session the access token was minted for (its &#x60;family_id&#x60; claim, set at login and kept by every refresh) is kept and only the others are revoked; &#x60;revoked_count&#x60; counts the sessions this call ended, never the kept one. A token that does not name its session (minted before the claim existed) cannot say which one to keep: 409 &#x60;current_session_unknown&#x60;, nothing is revoked, refresh the token and retry. A body that is present but not valid JSON, names a key the request does not have (&#x60;exceptCurrent&#x60; for &#x60;except_current&#x60;), has a value of the wrong type or holds a second JSON value is 400 &#x60;invalid_body&#x60; and nothing is revoked (it is never read as &quot;revoke everything&quot;). Only the access tokens already minted for the other sessions stay valid until they expire (up to 10 minutes).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RevokeAllSessionsRequest
			}
		],
		response: z.object({ revoked_count: z.number().int() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60; (the token is an impersonation token, and this
account route is never reachable with one) or &#x60;error: password_change_required&#x60;
(the token carries &#x60;must_change_password&#x60;). Neither carries &#x60;WWW-Authenticate&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;current_session_unknown&#x60;: &#x60;except_current&#x60; was asked but the access token carries no session id; nothing was revoked. Refresh the token and retry.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'delete',
		path: '/api/v1/auth/sessions/:familyId',
		alias: 'deleteApiv1authsessionsFamilyId',
		requestFormat: 'json',
		parameters: [
			{
				name: 'familyId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: impersonation_not_allowed&#x60; (the token is an impersonation token, and this
account route is never reachable with one) or &#x60;error: password_change_required&#x60;
(the token carries &#x60;must_change_password&#x60;). Neither carries &#x60;WWW-Authenticate&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;session_not_found&#x60;: no such session, OR it belongs to another person. The two are
indistinguishable on purpose (no session-id enumeration); a session of the caller
that is already revoked is 204, not 404.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/company/bank-accounts',
		alias: 'getApiv1companybankAccounts',
		description: `The accounts a deposit slip is paid into, newest first (keyset); &#x60;active&#x60; says which take a new
slip. Requires &#x60;company_settings.read&#x60; OR &#x60;orders.cheques.reconcile&#x60; (accounts builds the slips).
The full account number is write-only: a person reads the last four digits
(&#x60;account_number_masked&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListBankAccountsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/bank-accounts',
		alias: 'postApiv1companybankAccounts',
		description: `Requires &#x60;company_settings.manage&#x60;. &#x60;ifsc&#x60; is 4 letters, a 0, then 6 letters or digits; the account
number is 6 to 20 digits. Answers 201 with the account when the caller may read it, else &#x60;{id}&#x60;
(ADR 0074).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: BankAccountRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BankAccountDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/company/bank-accounts/:accountId',
		alias: 'putApiv1companybankAccountsAccountId',
		description: `Replaces the account&#x27;s name, bank, branch, IFSC and account number. Requires
&#x60;company_settings.manage&#x60;. Answers 200 with the account, or 204 to a caller who may not read it.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: BankAccountRequest
			},
			{
				name: 'accountId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BankAccountDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/bank-accounts/:accountId/activations',
		alias: 'postApiv1companybankAccountsAccountIdactivations',
		description: `Requires &#x60;company_settings.manage&#x60;. Answers 200 with the account.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'accountId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BankAccountDto,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/bank-accounts/:accountId/deactivations',
		alias: 'postApiv1companybankAccountsAccountIddeactivations',
		description: `An account is never deleted: a deactivated one takes no new deposit slip, and the slips already
paid into it keep their label. Requires &#x60;company_settings.manage&#x60;. Answers 200 with the account.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'accountId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BankAccountDto,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/company/commerce-settings',
		alias: 'getApiv1companycommerceSettings',
		description: `Requires &#x60;company_settings.read&#x60;. A LeadKart operator reading INSIDE a company
(&#x60;X-Tenant-Id&#x60; read scope) is admitted by &#x60;platform.tenants.view&#x60; or
&#x60;platform.tenants.manage&#x60; (C5-2); no platform permission writes the policy
there (&#x60;manage&#x60; / &#x60;tax.manage&#x60; have no platform twin, and a write under the
scope header is 403 &#x60;tenant_scope_read_only&#x60;). The company&#x27;s versioned commerce policy:
every business rule a company may choose (expiry, shortage handling, pricing,
tax and documents, payments and credit, drug schedule), the &#x60;version&#x60; the next
save must send as &#x60;expected_version&#x60;, and the option metadata of every
patchable setting (&#x60;options&#x60;: its kind, allowed values or bounds, default, and
the permission that changes it). A company with no stored policy reads the
defaults at &#x60;version: 0&#x60;. The GST rate list starts EMPTY (there is no default
rate); it changes through &#x60;/company/gst-rates&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanySettingsDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/company/commerce-settings',
		alias: 'patchApiv1companycommerceSettings',
		description: `Requires &#x60;company_settings.manage&#x60; for the non-tax settings and
&#x60;company_settings.tax.manage&#x60; for the tax, document and compliance settings
(&#x60;options[].permission&#x60; names which); both are held only at the
Administrator tier or above. Supplied-key partial update: only the settings
in &#x60;changes&#x60; are applied, and a value equal to the current one changes
nothing (the version does not move). &#x60;expected_version&#x60; is the version the
form was loaded at; a stale one is &#x60;409 settings_version_conflict&#x60; (with
&#x60;current_version&#x60;) and nothing changes. A change to a tax, document or
compliance setting also needs &#x60;reason&#x60;. Every accepted change moves the policy
to a new version, records who changed what and why in the history, and
reaches Orders and Inventory by event. Returns &#x60;200&#x60; with the updated policy.
A refusal names the setting: &#x60;422 validation_failed&#x60; with
&#x60;errors{&quot;&lt;group&gt;.&lt;setting&gt;&quot;: [&lt;code&gt;]}&#x60; (codes: &#x60;out_of_range&#x60;, &#x60;invalid_type&#x60;,
&#x60;not_an_option&#x60;, &#x60;required&#x60;, &#x60;duplicate&#x60;, &#x60;too_many&#x60;, &#x60;not_in_allowed&#x60;,
&#x60;value_required&#x60;, &#x60;value_not_allowed&#x60;, &#x60;invalid_format&#x60;, &#x60;in_future&#x60;,
&#x60;unknown_setting&#x60;, &#x60;managed_elsewhere&#x60;) or on &#x60;reason&#x60; (&#x60;required&#x60;, &#x60;too_long&#x60;,
&#x60;invalid_characters&#x60;), &#x60;expected_version&#x60;, &#x60;changes&#x60;; nothing is changed. Changing
&#x60;payment.advance_mode&#x60; to &#x60;percent&#x60; or &#x60;fixed&#x60; needs &#x60;payment.advance_value&#x60; in the
same patch (&#x60;value_required&#x60;); the invoice and credit-note prefixes must differ
(&#x60;duplicate&#x60;). The body is read strictly: an unknown key, trailing data, or a group
or setting named twice is &#x60;400 invalid_body&#x60;. Option sets and bounds: &#x60;GET&#x60; &#x60;options&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PatchCompanySettingsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanySettingsDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;settings_version_conflict&#x60;: the settings changed since the form was loaded; reload (&#x60;current_version&#x60;) and apply the change again`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/company/commerce-settings/history',
		alias: 'getApiv1companycommerceSettingshistory',
		description: `Requires &#x60;company_settings.read&#x60;. Append-only, newest version first: the whole
policy at each version, the keys that changed, the acting membership, the
impersonating operator if any, the reason and the time. Keyset-paginated
(&#x60;cursor&#x60;, &#x60;page_size&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListCompanySettingsHistoryResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/company/drug-schedule-classes',
		alias: 'getApiv1companydrugScheduleClasses',
		description: `Requires &#x60;company_settings.read&#x60; OR &#x60;inventory.catalog.read&#x60; OR
&#x60;inventory.catalog.manage&#x60; (the picker a product form reads). The company&#x27;s own
list of classes a product may carry, in label order. It starts from the
defaults of the market the company is created in and is the company&#x27;s to add
to, rename or make inactive (never delete): nothing in the API is tied to a
particular class. &#x60;?status&#x3D;active|inactive|all&#x60; (default &#x60;active&#x60;) picks the
listing, and &#x60;status_counts&#x60; carries the whole list per status. &#x60;mode&#x60;
is the current &#x60;drug_schedule.mode&#x60;; &#x60;policy_version&#x60; is the policy version the
list was read at.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['active', 'inactive', 'all']).optional().default('active')
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyScheduleClassesDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes',
		alias: 'postApiv1companydrugScheduleClasses',
		description: `Requires &#x60;company_settings.tax.manage&#x60; (Administrator tier or above). &#x60;reason&#x60; is
required. The same &#x60;label&#x60; (any case) is &#x60;422&#x60; with &#x60;errors.label: [duplicate]&#x60;;
a list at its cap of 30 is &#x60;errors.label: [too_many]&#x60;. Adding a class moves the
policy to a new version. Returns &#x60;201&#x60; with the updated list, the new class in
&#x60;class&#x60; and the new &#x60;policy_version&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateCompanyScheduleClassRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyScheduleClassesDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/company/drug-schedule-classes/:classId',
		alias: 'patchApiv1companydrugScheduleClassesClassId',
		description: `Requires &#x60;company_settings.tax.manage&#x60;. A product stores the class &#x60;id&#x60;, so a
rename never touches a product. &#x60;reason&#x60; is required. A rename to the current
label leaves the policy version where it is. Returns &#x60;200&#x60; with the updated list.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PatchCompanyScheduleClassRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'classId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyScheduleClassesDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes/:classId/deactivate',
		alias: 'postApiv1companydrugScheduleClassesClassIddeactivate',
		description: `Requires &#x60;company_settings.tax.manage&#x60;. A class is never deleted (ADR 0073): it goes
inactive. An inactive class cannot be newly set on a product (&#x60;errors.drug_schedule:
[inactive]&#x60;); a product that already carries it keeps it, and its label still resolves.
The body carries the &#x60;reason&#x60; (required, kept in the settings history). Idempotent: an
inactive class answers 200 and the policy version stays. Returns &#x60;200&#x60; with the list and the
class in &#x60;class&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().max(500) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'classId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyScheduleClassesDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes/:classId/reactivate',
		alias: 'postApiv1companydrugScheduleClassesClassIdreactivate',
		description: `Requires &#x60;company_settings.tax.manage&#x60;. The body carries the &#x60;reason&#x60; (required).
Idempotent: an active class answers 200 and the policy version stays. Returns &#x60;200&#x60; with the
list and the class in &#x60;class&#x60;. A class name is unique among ACTIVE classes only: if an active
class now has this label, the old one cannot come back (409 &#x60;schedule_class_name_taken&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().max(500) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'classId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyScheduleClassesDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;schedule_class_name_taken&#x60; - an active class already has this label (rename or deactivate that one first)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/company/gst-rates',
		alias: 'getApiv1companygstRates',
		description: `Requires &#x60;company_settings.read&#x60; OR &#x60;inventory.catalog.read&#x60; OR
&#x60;inventory.catalog.manage&#x60; (the picker a product form reads). The company&#x27;s
own list, in rate order; empty until the company adds a rate. &#x60;active&#x3D;true&#x60;
drops deactivated rates. &#x60;policy_version&#x60; is the policy version the list was
read at.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'active',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListCompanyGstRatesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/company/gst-rates',
		alias: 'postApiv1companygstRates',
		description: `Requires &#x60;company_settings.tax.manage&#x60; (Administrator tier or above). The
company confirms each rate by name (&#x60;confirmed_by&#x60;, &#x60;confirmed_on&#x60;);
LeadKart does not check a rate against the law. &#x60;reason&#x60; is required. The same
&#x60;rate_bps&#x60; under the same &#x60;label&#x60; (any case) is &#x60;422&#x60; with
&#x60;errors.label: [duplicate]&#x60;. GST 2.0: a rate that is not one of the slabs 0, 5, 18
and 40% is &#x60;422&#x60; with &#x60;errors.rate_bps: [not_a_gst_slab]&#x60; (above 40% or below 0:
&#x60;out_of_range&#x60;; see CreateCompanyGstRateRequest). Adding a rate moves the policy to a
new version.
Returns &#x60;201&#x60; with the rate and the new &#x60;policy_version&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateCompanyGstRateRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyGstRateChangedDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/company/gst-rates/:rateId',
		alias: 'patchApiv1companygstRatesRateId',
		description: `Requires &#x60;company_settings.tax.manage&#x60; (Administrator tier or above). A rate is
deactivated (&#x60;active: false&#x60;), never deleted, because products and documents
refer to it; the rate itself (&#x60;rate_bps&#x60;) never changes: add a new rate
instead. Every listed rate is a GST 2.0 slab (the list never held another).
Supplied-key partial update; &#x60;reason&#x60; is required. An edit that
changes nothing leaves the policy version where it is. Returns &#x60;200&#x60; with the
rate and the &#x60;policy_version&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PatchCompanyGstRateRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'rateId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CompanyGstRateChangedDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads',
		alias: 'postApiv1crmleads',
		description: `The lead starts in &#x60;new&#x60;, &#x60;source: manual&#x60;, assigned to its creator unless
&#x60;assignee_membership_id&#x60; names someone else; that is an assignment, so it also needs
&#x60;crm.leads.assign&#x60; (403 &#x60;forbidden&#x60; without it, as &#x60;/assign&#x60;), and then the
&#x60;assignee_not_eligible&#x60; rule of &#x60;/assign&#x60; applies (ADR 0076 W5). The first assignment writes its history row like any assignment. A phone
already held by another lead of the company is 409 &#x60;duplicate_phone&#x60;; the body carries
&#x60;existing_lead_id&#x60; only when the caller may read that lead (holds &#x60;crm.leads.read&#x60; and has it in
scope), otherwise only the code. Gate &#x60;crm.leads.manage&#x60;. Retried with the same &#x60;X-Command-Id&#x60; it
replays the first &#x60;201&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateLeadRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;duplicate_phone&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;phone_invalid&#x60;, &#x60;pincode_invalid&#x60;, &#x60;state_code_invalid&#x60; (not a code of &#x60;GstStateCode&#x60;), &#x60;contact_name_required&#x60;, &#x60;business_type_invalid&#x60;, &#x60;medicine_system_invalid&#x60;, &#x60;assignee_not_eligible&#x60;, or &#x60;&lt;field&gt;_too_long&#x60; / &#x60;&lt;field&gt;_invalid_characters&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads',
		alias: 'getApiv1crmleads',
		description: `Returns a cursor-paginated page of CRM leads in the caller&#x27;s tenant.

Filters (all optional): stage, temperature, assignee, city, pincode,
business_type, medicine_system, name (pg_trgm partial match),
product_range (repeatable — AND semantics on text[] GIN), dosage_form
(repeatable).

Lead scope (ADR 0075), by permission: callers with neither &#x60;crm.leads.read_team&#x60;
nor &#x60;crm.leads.read_all&#x60; see only leads assigned to themselves; &#x60;crm.leads.read_team&#x60;
adds everyone under the caller in the reporting hierarchy; &#x60;crm.leads.read_all&#x60;
(or &#x60;tenant.admin&#x60;, operator reach) sees the full tenant set. &#x60;?assignee&#x3D;&#x60; outside
the caller&#x27;s scope is 403 &#x60;forbidden&#x60;. A lead outside it is 404 on the detail.
The team includes members who have left and everyone under them (ADR 0076 H4).
&#x60;crm.leads.read_unassigned&#x60; adds the pool of leads with no assignee yet (V5), which
the holder may assign (within the assignment target rule).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'stage',
				type: 'Query',
				schema: z
					.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost'])
					.optional()
			},
			{
				name: 'temperature',
				type: 'Query',
				schema: z.enum(['hot', 'warm', 'cold', 'dead']).optional()
			},
			{
				name: 'assignee',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'assignee_status',
				type: 'Query',
				schema: z.literal('inactive').optional()
			},
			{
				name: 'unassigned',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'handover',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'source',
				type: 'Query',
				schema: z.enum(['purchased', 'manual']).optional()
			},
			{
				name: 'city',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'pincode',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'business_type',
				type: 'Query',
				schema: z.enum(['PCD', 'ThirdParty']).optional()
			},
			{
				name: 'medicine_system',
				type: 'Query',
				schema: z.enum(['Allopathic', 'Ayurvedic']).optional()
			},
			{
				name: 'name',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'product_range',
				type: 'Query',
				schema: z.array(z.string()).optional()
			},
			{
				name: 'dosage_form',
				type: 'Query',
				schema: z.array(z.string()).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListLeadsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/crm/leads/:leadId',
		alias: 'patchApiv1crmleadsLeadId',
		description: `A partial edit: any of &#x60;contact_name&#x60;, &#x60;phone_e164&#x60;, &#x60;city&#x60;, &#x60;district&#x60;, &#x60;state&#x60;, &#x60;pincode&#x60;,
&#x60;business_type&#x60;, &#x60;medicine_system&#x60;; a field that is absent stays, an optional text field is
cleared by sending &#x60;&quot;&quot;&#x60;. Stage, temperature and owner keep their own routes; a body that names any
other field is 400 &#x60;invalid_body&#x60;, and so is an empty one. Allowed in every stage (a converted lead
is a customer whose phone still needs correcting). The edit is stamped with who and when
(&#x60;profile_updated_at&#x60;, &#x60;profile_updated_by_membership_id&#x60; on the lead). Single-lead access follows
the list rule: a lead outside the caller&#x27;s scope is 404 &#x60;lead_not_found&#x60; before any 409 or 422.
A phone already held by another lead of the company is 409 &#x60;duplicate_phone&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateLeadRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;duplicate_phone&#x60;: another lead of the company holds this phone; &#x60;existing_lead_id&#x60; names it only when the caller may read that lead`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;phone_invalid&#x60;, &#x60;pincode_invalid&#x60;, &#x60;state_code_invalid&#x60; (not a code of &#x60;GstStateCode&#x60;, nor &quot;&quot;), &#x60;contact_name_required&#x60;, &#x60;business_type_invalid&#x60;, &#x60;medicine_system_invalid&#x60;, or &#x60;&lt;field&gt;_too_long&#x60; / &#x60;&lt;field&gt;_invalid_characters&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId',
		alias: 'getApiv1crmleadsLeadId',
		description: `Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/assign',
		alias: 'postApiv1crmleadsLeadIdassign',
		description: `Sets the lead&#x27;s current assignee. Atomic with an append to the
AssignmentHistory audit table. Emits &#x60;crm.lead_assigned.v1&#x60;.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
The response echoes the canonical (lower-case, hyphenated) &#x60;assignee_membership_id&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: AssignLeadRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: AssignLeadResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;assignee_not_eligible&#x60; — the new assignee is unknown, inactive or outside the caller&#x27;s scope (ADR 0076 W5; a lead the caller cannot see is 404 first); &#x60;reason_too_long&#x60; — over 1000 bytes; &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/assignments',
		alias: 'getApiv1crmleadsLeadIdassignments',
		description: `ADR 0076 section 5.3 (the audit read behind &quot;anything that person has done till date
should be audited and visible even after they have left&quot;). Newest first,
cursor-paginated (ADR 0038). Every row carries membership ids only: the previous and the
new assignee, the actor, the reason and, for a bulk transfer, the shared &#x60;batch_id&#x60;.
Members who have left stay on the rows; resolve their names with the member names read,
which includes inactive members. Gate &#x60;crm.leads.read&#x60;; the lead must be inside the
caller&#x27;s lead scope, else 404 &#x60;lead_not_found&#x60; exactly like a missing lead (a member who
used to hold the lead and no longer does has no view of it). The page is cut by an SQL
keyset, never loaded whole; a &#x60;page_size&#x60; that is not a positive integer is 400
&#x60;invalid_page_size&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListLeadAssignmentsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/calls',
		alias: 'getApiv1crmleadsLeadIdcalls',
		description: `ADR 0076 section 5.3. Newest first, cursor-paginated (ADR 0038); each row names the
member who logged the call by membership id, a member who has left included. Gate
&#x60;crm.leads.read&#x60;; a lead outside the caller&#x27;s lead scope is 404 &#x60;lead_not_found&#x60;. The
page is cut by an SQL keyset; a &#x60;page_size&#x60; that is not a positive integer is 400
&#x60;invalid_page_size&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListLeadCallsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/calls',
		alias: 'postApiv1crmleadsLeadIdcalls',
		description: `Creates a CallLog row + emits &#x60;crm.call_logged.v1&#x60;. Refused on
terminal leads (converted / lost).
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LogCallRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ call_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead is in a terminal stage`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;notes_too_long&#x60; — over 4000 bytes; &#x60;notes_invalid_characters&#x60; — the notes hold the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/closed-reminders',
		alias: 'getApiv1crmleadsLeadIdclosedReminders',
		description: `The history beside the pending reminders (&#x60;GET /api/v1/crm/reminders?lead_id&#x3D;&#x60;): the
lead&#x27;s reminders that were sent or cancelled, newest closed first, cursor-paginated on an
SQL keyset over (the instant it was sent or cancelled, id) served by an index (ADR 0038).
Each row is the reminder as the pending list returns it, with &#x60;state&#x60; &#x60;sent&#x60; or &#x60;cancelled&#x60;
and how it closed (&#x60;sent_at&#x60; and &#x60;marked_sent_by_membership_id&#x60;, or &#x60;cancelled_at&#x60;,
&#x60;cancelled_by_membership_id&#x60; and &#x60;cancel_reason&#x60;). A reminder is visible exactly when its
lead is: gate &#x60;crm.leads.read&#x60;; a lead outside the caller&#x27;s lead scope is 404
&#x60;lead_not_found&#x60;. A &#x60;page_size&#x60; that is not a positive integer is 400 &#x60;invalid_page_size&#x60;.
A read, so ADR 0074&#x27;s mutation answers do not apply; it carries no &#x60;X-Command-Id&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListRemindersResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/convert',
		alias: 'postApiv1crmleadsLeadIdconvert',
		description: `Sets the lead to &#x60;converted&#x60;. Emits &#x60;crm.lead_converted.v1&#x60; —
this is the future Orders module&#x27;s create-trigger per ADR 0060.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead is already in a terminal stage`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/lose',
		alias: 'postApiv1crmleadsLeadIdlose',
		description: `Sets the lead to &#x60;lost&#x60;. &#x60;reason&#x60; is REQUIRED (audit doctrine).
Emits &#x60;crm.lead_lost.v1&#x60;.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string() }).passthrough()
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead is already in a terminal stage`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_required&#x60; — reason missing; &#x60;reason_too_long&#x60; — over 1000 bytes (it used to be reported as &#x60;invalid_stage&#x60;); &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/reminder-assignments',
		alias: 'getApiv1crmleadsLeadIdreminderAssignments',
		description: `ADR 0076 W7 and A2. When a lead is reassigned its pending reminders follow it; every follow
is one row here, newest first, cursor-paginated (ADR 0038): the reminder, the previous and
the new assignee, the actor, the reason and, for a bulk transfer, the shared &#x60;batch_id&#x60;.
Members who have left stay on the rows. Gate &#x60;crm.leads.read&#x60;; the lead must be inside the
caller&#x27;s lead scope, else 404 &#x60;lead_not_found&#x60;. A &#x60;page_size&#x60; that is not a positive
integer is 400 &#x60;invalid_page_size&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListLeadReminderAssignmentsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/reminders',
		alias: 'postApiv1crmleadsLeadIdreminders',
		description: `Creates a &#x60;manual&#x60; Reminder owned by the supplied assignee.
&#x60;callback&#x60; + &#x60;mature_lead&#x60; reminders are auto-created by the
CallLogged subscriber (BRD §4.5) + the mature-lead daily scan
(BRD §4.7) respectively; the HTTP surface only mints manual ones.
Emits &#x60;crm.reminder_created.v1&#x60;.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateReminderRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ reminder_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `The tenant selected by &#x60;X-Tenant-Id&#x60; is suspended, so it can be
read and its lifecycle managed but not written otherwise (&#x60;tenant_not_active&#x60;).
Routes that carry the tenant in the path (&#x60;/api/v1/tenants/{tenantId}/...&#x60;) are
exempt: the path is authoritative there, with or without the header.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_due_at&#x60; — due_at missing or invalid; &#x60;notes_too_long&#x60; — notes over 2000 characters (it used to be reported as &#x60;invalid_due_at&#x60;); &#x60;notes_invalid_characters&#x60; — the notes hold the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/stage',
		alias: 'postApiv1crmleadsLeadIdstage',
		description: `Non-terminal transitions only: New → Contacted → Interested →
Negotiation. Use &#x60;/convert&#x60; or &#x60;/lose&#x60; for terminal transitions.
Emits &#x60;crm.lead_stage_changed.v1&#x60;.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ChangeStageRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead is in a terminal stage OR transition is not allowed`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000); otherwise &#x60;invalid_stage&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/temperature',
		alias: 'postApiv1crmleadsLeadIdtemperature',
		description: `Independent of stage — Hot/Warm/Cold/Dead transition at any
non-terminal stage. Emits &#x60;crm.lead_temperature_changed.v1&#x60;.
Single-lead access follows the list rule: a caller without &#x60;crm.leads.read_all&#x60;
(and without operator reach) reaches only a lead assigned to their own
membership; any other lead answers 404 &#x60;lead_not_found&#x60;, exactly like a lead that
does not exist.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ChangeTemperatureRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CrmLeadDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead is in a terminal stage`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/bulk-assign',
		alias: 'postApiv1crmleadsbulkAssign',
		description: `ADR 0076 L6. Name exactly one of &#x60;lead_ids&#x60; (up to 500), &#x60;from_assignee_membership_id&#x60;
(everything that member holds, optionally only some &#x60;stages&#x60;) or &#x60;from_batch_id&#x60; (the
whole book one handover or earlier call moved, ADR 0077: every lead of that batch not
already with the target, optionally only some &#x60;stages&#x60;). Leads in
every stage move, converted and lost included. One transaction of at most 500 leads;
each lead gets its own assignment-history row and the rows of one call share
&#x60;batch_id&#x60;; the previous assignee&#x27;s pending reminders on a moved lead move with it.
A lead the caller cannot see (or that does not exist) is skipped as &#x60;lead_not_found&#x60;.
A lead already with the target counts as assigned and writes no history row. In
&quot;everything member A holds&quot; mode a lead that moved to someone else since the selection is
skipped as &#x60;lead_moved&#x60;. Leads are locked in id order, so overlapping calls queue.
&#x60;remaining&#x60; counts further matching leads of the source member (capped at 500):
call again while it is above zero.

Answers: 400 malformed body or ids, both or neither selection, over 500 ids; 403 a
source member outside the caller&#x27;s scope (&#x60;forbidden&#x60;); 422 &#x60;reason_required&#x60;,
&#x60;reason_too_long&#x60; (over 1000 bytes), &#x60;reason_invalid_characters&#x60; (U+0000),
&#x60;same_assignee&#x60; (the source member is the target), or &#x60;assignee_not_eligible&#x60; (the target
must be active and inside the caller&#x27;s scope).
The answer is its own envelope (ADR 0074 section 4), not a lead; the count field is
&#x60;assigned&#x60;, the same name the Tasks bulk call uses.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: BulkAssignLeadsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BulkAssignLeadsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;forbidden&#x60; (the source member is outside the caller&#x27;s scope), or &#x60;tenant_scope_read_only&#x60; (see &#x60;TenantScopeReadOnly&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_required&#x60;; &#x60;reason_too_long&#x60;; &#x60;reason_invalid_characters&#x60;; &#x60;same_assignee&#x60;; &#x60;assignee_not_eligible&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/leads/handover-summary',
		alias: 'getApiv1crmleadshandoverSummary',
		description: `ADR 0076 section 5.2. For the leaver screen: the leads the member holds by stage and
the pending reminders on those leads, so a manager sees what needs a new owner. A
member outside the caller&#x27;s lead scope is 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'assignee',
				type: 'Query',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: HandoverSummaryResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/crm/reminders',
		alias: 'getApiv1crmreminders',
		description: `Returns a cursor-paginated page of pending reminders in the
caller&#x27;s tenant, sorted by &#x60;due_at&#x60; ASC (overdue first,
upcoming after). Filters: &#x60;type&#x60;, &#x60;assignee&#x60;, &#x60;lead_id&#x60;.

A reminder is visible exactly when its LEAD is (ADR 0076 V6): the list holds
the reminders on leads in the caller&#x27;s lead scope, whoever each reminds. The
reminder&#x27;s own assignee (&#x60;assignee&#x60;) only narrows the list further; naming a
member outside the scope is not an error, it just finds nothing. The route
honours &#x60;X-Tenant-Id&#x60; (reads only), so it can also answer the scope errors below.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'type',
				type: 'Query',
				schema: z.enum(['callback', 'mature_lead', 'manual']).optional()
			},
			{
				name: 'assignee',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'responsible',
				type: 'Query',
				schema: z.literal('me').optional()
			},
			{
				name: 'lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListRemindersResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/reminders/:reminderId/cancel',
		alias: 'postApiv1crmremindersReminderIdcancel',
		description: `Flips state to &#x60;cancelled&#x60;. &#x60;reason&#x60; is REQUIRED (audit
doctrine). Refused on already-terminal reminders. Emits
&#x60;crm.reminder_cancelled.v1&#x60;.
A caller without &#x60;crm.leads.read_all&#x60; (and without operator reach) reaches only a
reminder assigned to their own membership; any other reminder answers 404
&#x60;reminder_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string() }).passthrough()
			},
			{
				name: 'reminderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Reminder is already in a terminal state`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_required&#x60; — reason missing; &#x60;reason_too_long&#x60; — over 1000 characters (it used to be reported as &#x60;reason_required&#x60;); &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/crm/reminders/:reminderId/sent',
		alias: 'postApiv1crmremindersReminderIdsent',
		description: `Flips state to &#x60;sent&#x60;. Refused on already-terminal reminders.
Emits &#x60;crm.reminder_marked_sent.v1&#x60;.
A caller without &#x60;crm.leads.read_all&#x60; (and without operator reach) reaches only a
reminder assigned to their own membership; any other reminder answers 404
&#x60;reminder_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'reminderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Reminder is already in a terminal state`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes',
		alias: 'postApiv1dispatchconsignmentNotes',
		description: `Creates a pending ConsignmentNote for an order. Normally the
OrderPacked subscriber mints the slot automatically; this route
covers operator-driven creation. Idempotent on (tenant, order):
a pre-existing note returns 200 with &#x60;already_existed: true&#x60;. A consignment note
follows its order&#x27;s lead scope (ADR 0076 N-9): the caller&#x27;s ORDERS scope
(&#x60;orders.orders.read_team&#x60; / &#x60;read_all&#x60;; dispatch and accounts roles hold &#x60;read_all&#x60;)
decides which notes they read and work. An order outside it answers 404 &#x60;order_not_found&#x60;,
as an unknown order, on this create, and 404 &#x60;consignment_note_not_found&#x60; on the reads
and the four transitions; nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateConsignmentNoteRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CreateConsignmentNoteResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `The tenant selected by &#x60;X-Tenant-Id&#x60; is suspended, so it can be
read and its lifecycle managed but not written otherwise (&#x60;tenant_not_active&#x60;).
Routes that carry the tenant in the path (&#x60;/api/v1/tenants/{tenantId}/...&#x60;) are
exempt: the path is authoritative there, with or without the header.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;carrier_name_required&#x60;, &#x60;carrier_name_too_long&#x60; (over 200 characters), &#x60;box_count_invalid&#x60;, &#x60;weight_grams_invalid&#x60;, &#x60;expected_delivery_not_in_future&#x60;; otherwise &#x60;invalid_body&#x60;; &#x60;carrier_name_invalid_characters&#x60; — a control (NUL, CR, LF, TAB), direction-override or invisible character in the carrier name`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/dispatch/consignment-notes',
		alias: 'getApiv1dispatchconsignmentNotes',
		description: `With &#x60;order_id&#x60;: the single note of that order (404 &#x60;consignment_note_not_found&#x60; when it has
none, or when the order is outside the caller&#x27;s orders scope). &#x60;order_id&#x60; with any list
parameter (&#x60;status&#x60;, &#x60;cursor&#x60;, &#x60;page_size&#x60;, even empty) is 400 &#x60;invalid_filter&#x60;.

Without &#x60;order_id&#x60;: the list of notes, newest first (keyset on &#x60;(created_at, id)&#x60; DESC,
ADR 0038), optionally of one &#x60;status&#x60;. A note follows its order&#x27;s lead scope (ADR 0076 N-9):
&#x60;orders.orders.read_all&#x60; (dispatch, accounts, owners) lists every note of the company,
&#x60;read_team&#x60; the notes of the orders of the caller&#x27;s team&#x27;s leads, otherwise those of the
caller&#x27;s own leads; a note outside the scope is not listed. A read, never &#x60;204&#x60;. Gate
&#x60;dispatch.consignment_notes.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'order_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['pending', 'dispatched', 'in_transit', 'delivered', 'failed']).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.union([ConsignmentNoteDto, ListConsignmentNotesResponse]),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId',
		alias: 'getApiv1dispatchconsignmentNotesConsignmentNoteId',
		requestFormat: 'json',
		parameters: [
			{
				name: 'consignmentNoteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ConsignmentNoteDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/delivered',
		alias: 'postApiv1dispatchconsignmentNotesConsignmentNoteIddelivered',
		requestFormat: 'json',
		parameters: [
			{
				name: 'consignmentNoteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ConsignmentNoteDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid status transition`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/dispatch',
		alias: 'postApiv1dispatchconsignmentNotesConsignmentNoteIddispatch',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ docket_number: z.string().min(1) }).passthrough()
			},
			{
				name: 'consignmentNoteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ConsignmentNoteDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_status_transition&#x60; — the note is not &#x60;pending&#x60;. A &#x60;pending&#x60; note is dispatched in ONE transaction over the order, the stock and the note (ADR 0072), or nothing changes: &#x60;order_not_invoiced&#x60; — the order has no tax invoice (it was never invoiced, or the invoice was refused on expired stock); &#x60;order_not_dispatchable&#x60; — the order has an invoice but is not &#x60;invoiced&#x60; (cancelled, or already past dispatch; an invoice is never removed); &#x60;order_stock_not_held&#x60; — the order holds no stock to ship (goods never leave without a deduction); &#x60;order_stock_mismatch&#x60; — for some product the stock held for the order is not EQUAL to the quantity the order confirmed, less or more (goods leave only for what was ordered), or the order has no confirmed items (nothing to ship); &#x60;order_stock_expired&#x60; — a batch the order holds is past its printed expiry month on the company&#x27;s business day (the goods are still in the warehouse until this call). The note stays &#x60;pending&#x60; and no stock, order or event changes on each. A note already dispatched with the same docket is a 204 that changes nothing (no second deduction); a note already past &#x60;pending&#x60; is not judged again. A step that cannot answer is a 500, never a dispatch. The order is &#x60;invoiced&#x60; while its note is &#x60;pending&#x60; and &#x60;dispatched&#x60; after this call; stock falls here, not at the pack.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;docket_number_too_long&#x60; — over 100 characters; otherwise &#x60;invalid_body&#x60;; &#x60;docket_number_invalid_characters&#x60; — the docket number holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/failed',
		alias: 'postApiv1dispatchconsignmentNotesConsignmentNoteIdfailed',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'consignmentNoteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ConsignmentNoteDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid status transition`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_too_long&#x60; — over 1000 characters; otherwise &#x60;invalid_body&#x60;; &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/in-transit',
		alias: 'postApiv1dispatchconsignmentNotesConsignmentNoteIdinTransit',
		requestFormat: 'json',
		parameters: [
			{
				name: 'consignmentNoteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ConsignmentNoteDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid status transition`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/home/summary',
		alias: 'getApiv1homesummary',
		description: `One call per Home. &#x60;kind&#x60; is the Home the web renders (&#x60;owner&#x60;, &#x60;office&#x60;, &#x60;rep&#x60; or
&#x60;accounts&#x60;); an unknown kind is &#x60;400 invalid_kind&#x60;. Go answers only that kind&#x27;s widgets, and
only the ones the caller may see: a widget the caller lacks the permission for is ABSENT from
&#x60;widgets&#x60; (never &#x60;null&#x60;, never a locked placeholder). The Home is every member&#x27;s landing
page: the route needs only a signed-in member, and a member who may see no widget gets a
&#x60;200&#x60; whose &#x60;widgets&#x60; is &#x60;{}&#x60; (never a &#x60;403&#x60;).

&#x60;scope&#x60; is the widest of &#x60;own&#x60;, &#x60;team&#x60;, &#x60;all&#x60; the caller&#x27;s orders permissions grant
(&#x60;orders.orders.read_all&#x60; is &#x60;all&#x60;, &#x60;read_team&#x60; is &#x60;team&#x60;), resolved ONCE per request; every
widget is computed inside it (ADR 0075/0076). &#x60;as_of&#x60; is the instant the request began, with the
company&#x27;s own offset (its commerce policy&#x27;s business-day offset). Widgets are read concurrently,
each in its own short tenant transaction: they can differ by the milliseconds the request took.

Every widget is described under &#x60;HomeSummary.widgets&#x60;. NOT answered (and never sent as &#x60;null&#x60;):
&#x60;route&#x60; (no geo data). &#x60;sales_target&#x60;, &#x60;target&#x60; and &#x60;team_performance.target_paise&#x60; come from
the sales targets (&#x60;/sales-targets&#x60;) and are absent while none is set. &#x60;approvals&#x60; counts and
lists the caller&#x27;s permission requests and Orders&#x27; discount and write-off requests together
(approvals design 2026-11-29): &#x60;count&#x60; the sum of the two queues, &#x60;count_capped&#x60; when either
window is full, &#x60;items&#x60; the two oldest across both. &quot;Overdue&quot; means past the invoice&#x27;s own due
date (&#x60;due_on&#x60;, written at issue from the order&#x27;s credit terms). Money owed is read from a
projection kept in the transaction of every invoice, payment, credit note, write-off and cheque
return, never a scan of the invoices.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'kind',
				type: 'Query',
				schema: z.enum(['owner', 'office', 'rep', 'accounts'])
			}
		],
		response: HomeSummary,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_kind&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;tenant_scope_not_supported&#x60; only: the Home is the caller&#x27;s own company&#x27;s; an operator&#x27;s &#x60;X-Tenant-Id&#x60; scope is refused. Never for missing permissions.`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/batches/:batchId',
		alias: 'getApiv1inventorybatchesBatchId',
		description: `Requires &#x60;inventory.stock.read&#x60; OR &#x60;inventory.stock.manage&#x60;.
Cross-tenant access surfaces as 404 per ADR 0044.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'batchId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BatchDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/inventory/batches/:batchId/movements',
		alias: 'postApiv1inventorybatchesBatchIdmovements',
		description: `Requires &#x60;inventory.stock.manage&#x60;. Persists the movement + bumps
the batch&#x27;s quantity_on_hand atomically (single tx). Idempotency
via &#x60;X-Command-Id&#x60; per ADR 0031.

Quantity is the POSITIVE magnitude — direction is implicit in
Type (Outbound subtracts). Adjustment writes the positive
magnitude in slice 1; future &#x60;direction&#x60; field for up/down.

Rejections (409): insufficient_stock (an &#x60;outbound&#x60;, or an
&#x60;adjustment&#x60; that takes units away, for more than the FREE units:
on hand minus reserved minus quarantined), insufficient_quarantined
(&#x60;release_quarantine&#x60;, &#x60;write_off&#x60; or &#x60;return_to_maker&#x60; for more than is
set apart), batch_expired (&#x60;inbound&#x60;, &#x60;outbound&#x60; or &#x60;release_quarantine&#x60;
on a batch past its printed expiry month), conflict (concurrent
modification after retry cap).

Accepted types: &#x60;inbound&#x60;, &#x60;outbound&#x60;, &#x60;adjustment&#x60;, &#x60;quarantine&#x60;,
&#x60;release_quarantine&#x60;, &#x60;write_off&#x60; and &#x60;return_to_maker&#x60;.
&#x60;reservation&#x60; and &#x60;release&#x60; belong to the order saga; asking for
them (or any other type) is &#x60;422 invalid_movement_type&#x60;, nothing
written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LogMovementRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'batchId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: LogMovementResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Insufficient stock / batch expired / concurrency conflict`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_movement_type&#x60; — type is not one of inbound, outbound, adjustment, quarantine, release_quarantine, write_off, return_to_maker (&#x60;reservation&#x60; and &#x60;release&#x60; are not public); otherwise validation (&#x60;validation_failed&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/batches/:batchId/movements',
		alias: 'getApiv1inventorybatchesBatchIdmovements',
		description: `Requires &#x60;inventory.stock.read&#x60; OR &#x60;inventory.stock.manage&#x60;.
Append-only ledger ordered (occurred_at, id) DESC. Optional
&#x60;type&#x60; filter narrows to one movement type.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'batchId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'type',
				type: 'Query',
				schema: z
					.enum([
						'inbound',
						'outbound',
						'adjustment',
						'reservation',
						'release',
						'quarantine',
						'release_quarantine',
						'write_off',
						'return_to_maker'
					])
					.optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListMovementsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/product-categories',
		alias: 'getApiv1inventoryproductCategories',
		description: `Requires &#x60;inventory.catalog.read&#x60; OR &#x60;inventory.catalog.manage&#x60;.
The option list of the product form: every product category of the
platform reference table. A category carries no GST rate: the rate of a
product is the company GST rate entry it names (&#x60;gst_rate_id&#x60;, chosen from
&#x60;GET /company/gst-rates&#x60;). The same list for every company, in
category-name order, not paginated. Read-only: no category is changed by
this API.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListProductCategoriesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products',
		alias: 'postApiv1inventoryproducts',
		description: `Requires &#x60;inventory.catalog.manage&#x60;. SKU is canonicalised
upper-case + trimmed before per-tenant uniqueness check. 409 on
SKU collision. 422 on field-validation failure. A refusal of
&#x60;product_category&#x60;, &#x60;reorder_level&#x60; or &#x60;expiry_alert_threshold_days&#x60;
names the field: &#x60;422 validation_failed&#x60; with
&#x60;errors{&lt;field&gt;: [&lt;rule&gt;]}&#x60; (rules on &#x60;CreateProductRequest&#x60;); the
other fields still answer &#x60;validation_failed&#x60; with a message only.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateProductRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ product_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;already_exists&#x60; - an ACTIVE product of this tenant has this SKU; &#x60;product_sku_taken_by_inactive&#x60; - a deactivated product used this SKU (a SKU never frees up: old invoices print it), so the web says: A deleted product used this SKU. Pick another.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products',
		alias: 'getApiv1inventoryproducts',
		description: `Requires &#x60;inventory.catalog.read&#x60; OR &#x60;inventory.catalog.manage&#x60;.
Returns the caller&#x27;s company products: the ACTIVE ones by default, &#x60;?status&#x3D;inactive&#x60; for the
inactive ones and &#x60;?status&#x3D;all&#x60; for both (products are never deleted, ADR 0073). The first page
(no &#x60;cursor&#x60;) also carries &#x60;status_counts&#x60;.
The order is fixed: newest first, (created_at, id) DESC, keyset
paginated with &#x60;cursor&#x60; and &#x60;page_size&#x60;; there is no &#x60;sort&#x60;
parameter. Every item carries its stock totals and earliest expiry
(see &#x60;ProductDto&#x60;), read in the same statement as the page. Filters
narrow the result set and combine with AND. &quot;Today&quot; is the current
UTC date; a batch is expired when its expiry date is today or
earlier.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['active', 'inactive', 'all']).optional().default('active')
			},
			{
				name: 'dosage_form',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'manufacturer',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'search',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'category',
				type: 'Query',
				schema: z.string().max(64).optional()
			},
			{
				name: 'low_stock',
				type: 'Query',
				schema: z.enum(['true', 'false']).optional()
			},
			{
				name: 'quarantined',
				type: 'Query',
				schema: z.enum(['true', 'false']).optional()
			},
			{
				name: 'expiring_within_days',
				type: 'Query',
				schema: z.number().int().gte(0).lte(36500).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListProductsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_status_filter&#x60; — &#x60;status&#x60; is not active, inactive or all; &#x60;invalid_query&#x60; — a malformed cursor, or a &#x60;search&#x60;, &#x60;dosage_form&#x60; or &#x60;manufacturer&#x60; filter holding the NUL character (&#x60;%00&#x60;; it used to be a 500); or a &#x60;category&#x60;, &#x60;low_stock&#x60; or &#x60;expiring_within_days&#x60; value the server cannot read, named in &#x60;errors{&lt;param&gt;: [&lt;rule&gt;]}&#x60; (rules on each parameter); &#x60;invalid_page_size&#x60; — &#x60;page_size&#x60; is not a positive integer`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId',
		alias: 'getApiv1inventoryproductsProductId',
		description: `Requires &#x60;inventory.catalog.read&#x60;. Cross-tenant access surfaces
as 404 per ADR 0044 enumeration-safety.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ProductDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/inventory/products/:productId',
		alias: 'patchApiv1inventoryproductsProductId',
		description: `Requires &#x60;inventory.catalog.manage&#x60;. Supplied-key partial update —
only fields present in the JSON body are applied (omitted fields
retain their prior value). JSON &#x60;null&#x60; is NOT distinguishable from
omission on the wire, so clearing a field is not supported; this
deliberately differs from RFC 7396 merge-patch semantics. 422 on
invariant failure (out-of-range GST bps, oversized name, etc). A
refusal of &#x60;product_category&#x60;, &#x60;reorder_level&#x60; or
&#x60;expiry_alert_threshold_days&#x60; names the field: &#x60;422 validation_failed&#x60;
with &#x60;errors{&lt;field&gt;: [&lt;rule&gt;]}&#x60; (rules on &#x60;UpdateProductRequest&#x60;),
and nothing is changed.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateProductRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ProductDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/batches',
		alias: 'postApiv1inventoryproductsProductIdbatches',
		description: `Requires &#x60;inventory.stock.manage&#x60;. The parent product MUST exist
in the caller&#x27;s tenant scope (cross-tenant or missing → 404).
batch_number is unique per product on live rows.

Opening stock: with &#x60;initial_quantity&#x60; above 0 the batch is created
already holding that many units, and one &#x60;inbound&#x60; movement (reason
&quot;Opening stock&quot;) is written to its ledger, both in ONE transaction:
either the batch exists with its stock, or nothing was written.
Without the field (or with 0) the batch starts empty, as before, and
stock is added later with &#x60;POST /inventory/batches/{batchId}/movements&#x60;.
Stock cannot be received into a batch that is already expired (the
rule of every &#x60;inbound&#x60; movement): &#x60;409 batch_expired&#x60;, and the batch
is NOT created.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: AddBatchRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: AddBatchResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;product_inactive&#x60; — the product is inactive and takes no new batch (reactivate it first; ADR 0073); &#x60;already_exists&#x60; — batch_number already exists for this product; &#x60;batch_expired&#x60; — &#x60;initial_quantity&#x60; above 0 for a batch whose expiry date has passed (nothing is written)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;validation_failed&#x60; — a field is invalid. A negative &#x60;initial_quantity&#x60; names the field: &#x60;errors.initial_quantity: [too_small]&#x60;; the other fields answer with a message only. Nothing is written.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/batches',
		alias: 'getApiv1inventoryproductsProductIdbatches',
		description: `Requires &#x60;inventory.stock.read&#x60; OR &#x60;inventory.stock.manage&#x60;.
Returns live batches ordered by expiry_date DESC. Batches past the
company sellable cut-off (&#x60;sellable: false&#x60;) are excluded by default
(pass &#x60;include_expired&#x3D;true&#x60; to include them).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'include_expired',
				type: 'Query',
				schema: z.enum(['true', 'false']).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListBatchesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/deactivate',
		alias: 'postApiv1inventoryproductsProductIddeactivate',
		description: `Requires &#x60;inventory.catalog.manage&#x60;. A product is never deleted (ADR 0073): it goes inactive.
The product stays readable and editable, and its existing orders, batches and stock are
untouched; an inactive product takes no new batch (&#x60;POST .../batches&#x60; is 409
&#x60;product_inactive&#x60;). Idempotent: an inactive product answers 200 the same, with no event.
Answers the updated product.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ProductDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/fefo-batches',
		alias: 'getApiv1inventoryproductsProductIdfefoBatches',
		description: `Requires &#x60;inventory.stock.read&#x60; OR &#x60;inventory.stock.manage&#x60;.
Returns LIVE, in-stock, not-yet-expired batches for the
supplied product, ordered (expiry_date ASC, id ASC) per BRD §6.5
First-Expired-First-Out canon. No pagination — feeds the
dispatch picker which needs the full eligible set to compute
multi-batch allocations against a single order quantity.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: FefoBatchesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/movements',
		alias: 'getApiv1inventoryproductsProductIdmovements',
		description: `&quot;What happened to this medicine&#x27;s stock&quot;: every movement of every batch of the product, newest
first (keyset on &#x60;(occurred_at, id)&#x60; DESC, ADR 0038, served by a (tenant, product, occurred_at,
id) index), each row with the &#x60;batch_number&#x60; of its batch (one join, never a lookup per line).
Optionally one movement &#x60;type&#x60;. The company&#x27;s stock has no own/team/all scope (ADR 0076).
Gate &#x60;inventory.stock.read&#x60; or &#x60;.manage&#x60;, as the per-batch ledger.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'type',
				type: 'Query',
				schema: z
					.enum([
						'inbound',
						'outbound',
						'adjustment',
						'reservation',
						'release',
						'quarantine',
						'release_quarantine',
						'write_off',
						'return_to_maker'
					])
					.optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListProductMovementsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;product_not_found&#x60;: the product is not in the company`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/reactivate',
		alias: 'postApiv1inventoryproductsProductIdreactivate',
		description: `Requires &#x60;inventory.catalog.manage&#x60;. Idempotent: an active product answers 200 the same, with
no event. Answers the updated product.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'productId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ProductDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/notifications',
		alias: 'getApiv1notifications',
		description: `Returns the authenticated membership&#x27;s own notifications, newest first.
Optional &#x60;?state&#x3D;&#x60; and &#x60;?category&#x3D;&#x60; filters. Recipient scoping is
enforced server-side — a caller only ever sees their own inbox.
INB-C1: dismissed notifications are left out unless &#x60;include&#x3D;dismissed&#x60;
(or &#x60;state&#x3D;dismissed&#x60;, which lists only those); a &#x60;state&#x60; filter decides on its own.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'state',
				type: 'Query',
				schema: z.enum(['unread', 'read', 'dismissed']).optional()
			},
			{
				name: 'include',
				type: 'Query',
				schema: z.literal('dismissed').optional()
			},
			{
				name: 'category',
				type: 'Query',
				schema: z
					.enum([
						'lead_assigned',
						'lead_converted',
						'order_confirmed',
						'order_delivered',
						'work_item_assigned',
						'work_item_overdue',
						'stock_expiring',
						'stock_below_reorder',
						'reminder',
						'member_handover',
						'target_set',
						'approval_requested',
						'approval_decided',
						'invoice_due_soon',
						'invoice_overdue',
						'cheque_bounced',
						'purchase_order_overdue',
						'purchase_bill_due'
					])
					.optional()
			}
		],
		response: ListNotificationsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: password_change_required&#x60;. The token carries &#x60;must_change_password&#x60;: the
person holds a temporary credential and must change it first. Only
&#x60;POST /api/v1/auth/change-password&#x60; and &#x60;GET /api/v1/auth/me/capabilities&#x60; are
reachable. The response carries no &#x60;WWW-Authenticate&#x60; (this is not a session
problem: do not refresh). Applies to every authenticated operation outside that
allowlist; operations that document a more specific 403 carry it in that
response&#x27;s description.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/notifications/:notificationId/dismiss',
		alias: 'postApiv1notificationsNotificationIddismiss',
		requestFormat: 'json',
		parameters: [
			{
				name: 'notificationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: password_change_required&#x60;. The token carries &#x60;must_change_password&#x60;: the
person holds a temporary credential and must change it first. Only
&#x60;POST /api/v1/auth/change-password&#x60; and &#x60;GET /api/v1/auth/me/capabilities&#x60; are
reachable. The response carries no &#x60;WWW-Authenticate&#x60; (this is not a session
problem: do not refresh). Applies to every authenticated operation outside that
allowlist; operations that document a more specific 403 carry it in that
response&#x27;s description.
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/notifications/:notificationId/read',
		alias: 'postApiv1notificationsNotificationIdread',
		requestFormat: 'json',
		parameters: [
			{
				name: 'notificationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: password_change_required&#x60;. The token carries &#x60;must_change_password&#x60;: the
person holds a temporary credential and must change it first. Only
&#x60;POST /api/v1/auth/change-password&#x60; and &#x60;GET /api/v1/auth/me/capabilities&#x60; are
reachable. The response carries no &#x60;WWW-Authenticate&#x60; (this is not a session
problem: do not refresh). Applies to every authenticated operation outside that
allowlist; operations that document a more specific 403 carry it in that
response&#x27;s description.
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Cannot mark a dismissed notification read`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/notifications/read-all',
		alias: 'postApiv1notificationsreadAll',
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: z.object({ marked_read: z.number().int() }).passthrough(),
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: password_change_required&#x60;. The token carries &#x60;must_change_password&#x60;: the
person holds a temporary credential and must change it first. Only
&#x60;POST /api/v1/auth/change-password&#x60; and &#x60;GET /api/v1/auth/me/capabilities&#x60; are
reachable. The response carries no &#x60;WWW-Authenticate&#x60; (this is not a session
problem: do not refresh). Applies to every authenticated operation outside that
allowlist; operations that document a more specific 403 carry it in that
response&#x27;s description.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/notifications/unread-count',
		alias: 'getApiv1notificationsunreadCount',
		requestFormat: 'json',
		response: z.object({ unread_count: z.number().int() }).passthrough(),
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;error: password_change_required&#x60;. The token carries &#x60;must_change_password&#x60;: the
person holds a temporary credential and must change it first. Only
&#x60;POST /api/v1/auth/change-password&#x60; and &#x60;GET /api/v1/auth/me/capabilities&#x60; are
reachable. The response carries no &#x60;WWW-Authenticate&#x60; (this is not a session
problem: do not refresh). Applies to every authenticated operation outside that
allowlist; operations that document a more specific 403 carry it in that
response&#x27;s description.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/approvals',
		alias: 'getApiv1ordersapprovals',
		description: `&#x60;box&#x3D;to_decide&#x60; (with &#x60;kind&#x60;, required): the pending requests the caller may decide right now
under the decide rule (a member below them in the reporting tree, or anyone for the
Administrator tier; strictly junior; within the caller&#x27;s own limit; never their own; the
kind&#x27;s approving permission held: &#x60;orders.discounts.approve&#x60; / &#x60;orders.write_offs.approve&#x60;).
A caller who may decide nothing of the kind gets an empty page. &#x60;box&#x3D;mine&#x60;: the caller&#x27;s own
requests, any state (&#x60;kind&#x60; optional). The two reads and the withdraw need one of
&#x60;orders.quotations.manage&#x60;, &#x60;orders.write_offs.manage&#x60;, &#x60;orders.discounts.approve&#x60;,
&#x60;orders.write_offs.approve&#x60;, or an Orders read permission (&#x60;orders.quotations.read&#x60;,
&#x60;orders.orders.read&#x60;, &#x60;orders.invoices.read&#x60;), so a requester who has lost the asking
permission still sees and withdraws their own; approve and reject need one of the first four.
403 &#x60;permission_required&#x60; otherwise; the caller&#x27;s own company (no operator scope). 400
&#x60;invalid_box&#x60;, &#x60;invalid_kind&#x60;, &#x60;invalid_cursor&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'box',
				type: 'Query',
				schema: z.enum(['to_decide', 'mine'])
			},
			{
				name: 'kind',
				type: 'Query',
				schema: z.enum(['discount', 'write_off']).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			}
		],
		response: ListApprovalsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/approvals/:approvalId',
		alias: 'getApiv1ordersapprovalsApprovalId',
		description: `Visible to the requester and to a member above them holding the kind&#x27;s approving permission; anyone else gets 404 &#x60;approval_not_found&#x60; (out of scope &#x3D; not found).`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'approvalId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: ApprovalDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/approvals/:approvalId/approve',
		alias: 'postApiv1ordersapprovalsApprovalIdapprove',
		description: `The decide rule: 403 &#x60;self_decision&#x60;, &#x60;not_senior&#x60; (the caller does not strictly outrank the
requester), &#x60;over_your_limit&#x60;, &#x60;permission_required&#x60; (&#x60;orders.discounts.approve&#x60; /
&#x60;orders.write_offs.approve&#x60;), &#x60;impersonation_cannot_decide&#x60;; 404 &#x60;approval_not_found&#x60; for a
request outside the caller&#x27;s chain. Approving a write-off posts it in the same transaction,
under the order lock, against the balance still outstanding; when a payment or a credit note
settled that balance while the request waited, the decision closes the request (it reads
&#x60;superseded&#x60;, leaving every decide box), nothing is written off, and the answer is 409
&#x60;write_off_outlived&#x60;. Answers the request as &#x60;GET&#x60; returns it (ADR 0074), else 204.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'approvalId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: ApprovalDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;self_decision&#x60;, &#x60;not_senior&#x60;, &#x60;over_your_limit&#x60;, &#x60;permission_required&#x60;, &#x60;impersonation_cannot_decide&#x60;, &#x60;tenant_scope_not_supported&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60; (no longer pending), &#x60;write_off_outlived&#x60; (the balance was settled while it waited; the request is now closed)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;exceeds_outstanding&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/approvals/:approvalId/cancel',
		alias: 'postApiv1ordersapprovalsApprovalIdcancel',
		description: `Only the requester (403 &#x60;not_requester&#x60;); only while pending (409 &#x60;invalid_state_transition&#x60;). Gated like the two approvals reads (any of &#x60;orders.quotations.manage&#x60;, &#x60;orders.write_offs.manage&#x60;, &#x60;orders.discounts.approve&#x60;, &#x60;orders.write_offs.approve&#x60;, or an Orders read permission), so a requester who has lost the asking permission can still withdraw. An impersonation session is refused.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'approvalId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: ApprovalDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;not_requester&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/approvals/:approvalId/reject',
		alias: 'postApiv1ordersapprovalsApprovalIdreject',
		description: `The same decide rule as approve. A reason is required (422 &#x60;approval_invalid&#x60;).`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1).max(1000) }).passthrough()
			},
			{
				name: 'approvalId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: ApprovalDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `As approve`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;approval_invalid&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheque-series',
		alias: 'postApiv1orderschequeSeries',
		description: `A distributor hands over a series of PDCs (one a month, say): one entry logs them all, in ONE
transaction. The customer, drawee bank (IFSC, MICR), drawer name, &#x60;received_on&#x60; and notes are
shared; each cheque has its own &#x60;number&#x60;, &#x60;cheque_date&#x60;, &#x60;amount_paise&#x60; and &#x60;allocations&#x60; (the
web previews the numbers and monthly dates and sends each). 1 to 24 cheques. Any refused cheque
refuses the whole series: 409 &#x60;cheque_duplicate&#x60; (a number already in play on that bank, or
repeated in the series), 422 &#x60;cheque_stale&#x60;, &#x60;allocation_exceeds_amount&#x60;, &#x60;allocation_order_invalid&#x60;,
&#x60;invalid_date&#x60;, &#x60;validation_failed&#x60; (the detail names the cheque: &quot;cheque 3 of the series&quot;).
A customer outside the caller&#x27;s lead scope is 404 &#x60;lead_not_found&#x60;. Answers 201 &#x60;{ids}&#x60;, in the
order given (the route&#x27;s own envelope for a create of many, ADR 0074). Gate &#x60;orders.payments.record&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RecordChequeSeriesRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RecordChequeSeriesResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/cheques',
		alias: 'getApiv1orderscheques',
		description: `A cheque is an instrument with a life before it is money: &#x60;in_hand&#x60;, &#x60;deposited&#x60;, then &#x60;cleared&#x60;
or &#x60;bounced&#x60; (or &#x60;returned&#x60; to the drawer). The payment rows are written only when it clears.
&#x60;view&#x60; picks a list on the company&#x27;s business date: &#x60;to_deposit&#x60; (in hand, its date has
arrived and it is not stale), &#x60;post_dated&#x60; (in hand, its date is ahead), &#x60;stale&#x60; (in hand, more
than three months past its date: it can only be handed back), &#x60;in_clearing&#x60; (deposited),
&#x60;bounced&#x60; (open bounces only), &#x60;cleared&#x60;, &#x60;returned&#x60;, &#x60;settled&#x60; (bounced, then paid); anything
else is 400 &#x60;invalid_cheque_view&#x60;. The work lists (&#x60;to_deposit&#x60;, &#x60;post_dated&#x60;, &#x60;stale&#x60;,
&#x60;in_clearing&#x60;, no view) are oldest cheque date first; the history lists (&#x60;bounced&#x60;, &#x60;cleared&#x60;,
&#x60;returned&#x60;, &#x60;settled&#x60;) are newest first, so the latest are on the first page. Follows the
caller&#x27;s orders lead scope (ADR 0075). Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'view',
				type: 'Query',
				schema: z
					.enum([
						'to_deposit',
						'post_dated',
						'stale',
						'in_clearing',
						'bounced',
						'cleared',
						'returned',
						'settled'
					])
					.optional()
			},
			{
				name: 'customer_lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'customer',
				type: 'Query',
				schema: z.string().min(3).max(100).optional()
			}
		],
		response: ListChequesResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques',
		alias: 'postApiv1orderscheques',
		description: `Logs a cheque the day it arrives (a rep may log one in the field; accounts deposit and clear it).
Number is 6 digits; &#x60;cheque_date&#x60; may be after &#x60;received_on&#x60; (a post-dated cheque). Allocations
name the customer&#x27;s orders it pays; their sum may not exceed the amount. Answers 201 with the
cheque. 409 &#x60;cheque_duplicate&#x60; (the same number on the same bank is already in play), 422
&#x60;cheque_stale&#x60;, &#x60;allocation_exceeds_amount&#x60;, &#x60;allocation_order_invalid&#x60;, &#x60;validation_failed&#x60;.
Gate &#x60;orders.payments.record&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RecordChequeRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/cheques/:chequeId',
		alias: 'getApiv1orderschequesChequeId',
		description: `The &#x60;legal&#x60; block is derived on every read from the facts of the latest return (memo date, notice
dates, settlement): notice due memo + 30 days; payment due service + 15 days; complaint window
the day after that to one month after. A cheque outside the caller&#x27;s lead scope, or that does not
exist, is 404 &#x60;cheque_not_found&#x60;. Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/orders/cheques/:chequeId/allocations',
		alias: 'putApiv1orderschequesChequeIdallocations',
		description: `Any line may change until the cheque clears (a bounced cheque&#x27;s too). After clearance only the
unallocated rest can be allocated: every existing line stays exactly as it is (422
&#x60;cheque_allocation_fixed&#x60; otherwise) and new lines name other orders; the payment of each new
line (&#x60;full&#x60;, or &#x60;token&#x60; for an order waiting for its token) is written in the same transaction,
dated the day the cheque cleared. A handed-back or settled cheque&#x27;s allocations are fixed (409
&#x60;invalid_cheque_transition&#x60;). Each order must be the cheque customer&#x27;s and not cancelled (422
&#x60;allocation_order_invalid&#x60;). The sum may not exceed the amount (422 &#x60;allocation_exceeds_amount&#x60;);
the rest stays unallocated. A bounce&#x27;s customer charge stays on the order it was fixed on.
Answers 200 with the cheque (ADR 0074). Gate &#x60;orders.payments.record&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetChequeAllocationsRequest
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/bounces',
		alias: 'postApiv1orderschequesChequeIdbounces',
		description: `&#x60;deposited&#x60; or &#x60;cleared&#x60; to &#x60;bounced&#x60;. Stores facts only: the closed &#x60;reason&#x60; (technical returns are
not Section 138 eligible), the memo date (defaults to &#x60;on&#x60;), and the bank and customer charges (the
customer charge defaults to the company&#x27;s &#x60;payment.cheque_bounce_charge_paise&#x60;). The legal clock is
derived from them. A deposited cheque wrote no payment, so none is written. A cheque that had already
CLEARED (a late return memo) has its money taken back in the same transaction: one payment of kind
&#x60;cheque_return&#x60; per allocation reverses the payment the clearance wrote (it counts negative, so the
receivable owes the money again). The cheque can then be re-presented and cleared a second time. The
event &#x60;orders.cheque_bounced.v1&#x60; carries &#x60;recorded_by_membership_id&#x60; (Tasks gives the demand-notice
follow-up to them) and &#x60;after_clearance&#x60;. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: BounceChequeRequest
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/clearances',
		alias: 'postApiv1orderschequesChequeIdclearances',
		description: `&#x60;deposited&#x60; to &#x60;cleared&#x60;, and in the SAME transaction one payment row per allocation (kind &#x60;full&#x60;,
method &#x60;cheque&#x60;, with &#x60;cheque_id&#x60;), so the receivables fall only now. &#x60;on&#x60; defaults to the business
date. 409 &#x60;invalid_cheque_transition&#x60; from any other state. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ on: z.string() }).partial().passthrough().optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/complaints',
		alias: 'postApiv1orderschequesChequeIdcomplaints',
		description: `Stores &#x60;complaint_filed_on&#x60; on the latest return of a bounced cheque: &#x60;legal.stage&#x60; becomes
&#x60;complaint_filed&#x60; (it no longer lapses). Needs a Section 138 eligible return whose notice was
served, and cannot be filed before the complaint window opens (the day after the drawer&#x27;s 15
days; 422 &#x60;validation_failed&#x60; otherwise); a late filing (condonation) is recorded. &#x60;filed_on&#x60;
defaults to the business date and is not after it (422 &#x60;invalid_date&#x60;). The event
&#x60;orders.cheque_complaint_filed.v1&#x60; closes the bounce&#x27;s legal follow-up tasks. Answers 200 with the
cheque. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ filed_on: z.string() }).partial().passthrough().optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/deposits',
		alias: 'postApiv1orderschequesChequeIddeposits',
		description: `&#x60;in_hand&#x60; to &#x60;deposited&#x60;. &#x60;on&#x60; defaults to the business date. 422 &#x60;cheque_not_due&#x60; before the
cheque&#x27;s date; 422 &#x60;cheque_stale&#x60; more than three months after it (RBI); 409
&#x60;invalid_cheque_transition&#x60; from any other state; 409 &#x60;cheque_on_open_slip&#x60; while a draft deposit
slip holds the cheque (deposit the slip, or take the cheque off it first): the problem carries
&#x60;slip_number&#x60; (&#x60;DS-0007&#x60;). Answers 200 with the cheque. Gate
&#x60;orders.cheques.reconcile&#x60; (so the person who collected a cheque does not also clear it).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ on: z.string() }).partial().passthrough().optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/notices',
		alias: 'postApiv1orderschequesChequeIdnotices',
		description: `Stores the day the notice was sent (defaults to the business date) and, when known, the day it was
served (the drawer&#x27;s 15 days run from service). Only a Section 138 eligible return takes a notice
(422 otherwise). Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ChequeNoticeRequest.optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/representations',
		alias: 'postApiv1orderschequesChequeIdrepresentations',
		description: `&#x60;bounced&#x60; to &#x60;in_hand&#x60;, presentations plus one. 422 &#x60;cheque_stale&#x60; after the three months.
Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ on: z.string() }).partial().passthrough().optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/returns',
		alias: 'postApiv1orderschequesChequeIdreturns',
		description: `&#x60;in_hand&#x60; to &#x60;returned&#x60;, with a reason (at most 300 characters). The (bank, number) is free
again. Nothing is deleted. 409 &#x60;cheque_on_open_slip&#x60; (with &#x60;slip_number&#x60;) while a draft deposit
slip holds the cheque. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ReturnChequeRequest
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/settlements',
		alias: 'postApiv1orderschequesChequeIdsettlements',
		description: `Stops the Section 138 clock of the latest return (&#x60;legal.stage&#x60; becomes &#x60;settled&#x60;) and moves the
cheque from &#x60;bounced&#x60; to the terminal state &#x60;settled&#x60;, so it leaves the Bounced list and the Home&#x27;s
open-bounce counter. &#x60;on&#x60; defaults to the business date, not after it, not before the bounce.
Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ on: z.string() }).partial().passthrough().optional()
			},
			{
				name: 'chequeId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ChequeDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/customer-accounts',
		alias: 'getApiv1orderscustomerAccounts',
		description: `RCV-I12, the Payments &gt; Customers list: every customer in the caller&#x27;s lead scope (ADR 0075/0076; a
scope that sees no lead is an empty page) who owes something on an open invoice or whose account was
set (terms, limit or hold). Ordered longest overdue first: by the oldest open due date, then the
customers who owe nothing, then by lead id (keyset; pass &#x60;next_cursor&#x60; back as &#x60;cursor&#x60;).
&#x60;outstanding_paise&#x60; sums the open receivables; &#x60;overdue_paise&#x60; is the part due before today less the
company&#x27;s &#x60;credit.overdue_grace_days&#x60;. The unbilled exposure and the credit &#x60;state&#x60; are on the single
read (&#x60;GET /orders/customer-accounts/{leadId}&#x60;). Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListCustomerAccountsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/customer-accounts/:leadId',
		alias: 'getApiv1orderscustomerAccountsLeadId',
		description: `The credit terms, limit and hold agreed with one customer lead, and the position the credit gate
judges it by: &#x60;exposure_paise&#x60; (open receivables plus orders confirmed but not yet invoiced),
&#x60;overdue_paise&#x60;, &#x60;oldest_due_on&#x60; and &#x60;state&#x60; (&#x60;ok&#x60;, &#x60;over_limit&#x60;, &#x60;overdue&#x60; or &#x60;on_hold&#x60;, in that
rising rank). A null &#x60;terms_days&#x60; or &#x60;limit_paise&#x60; means the company default; the &#x60;effective_*&#x60;
fields say what applies (a limit of 0 means no limit). A customer nobody set anything for reads
as all defaults at version 0. A lead outside the caller&#x27;s scope is 404 &#x60;customer_account_not_found&#x60;
(ADR 0075). Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CustomerAccountDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/orders/customer-accounts/:leadId',
		alias: 'putApiv1orderscustomerAccountsLeadId',
		description: `Replaces the customer&#x27;s terms, limit and hold (a null &#x60;terms_days&#x60; or &#x60;limit_paise&#x60; restores the
company default) and appends a history row with the required &#x60;reason&#x60;. &#x60;expected_version&#x60; must be
the stored version (409 &#x60;version_conflict&#x60; otherwise). &#x60;hold&#x60; is &#x60;auto&#x60; (the rules apply), &#x60;on&#x60;
(always held) or &#x60;off&#x60; (never held). Answers 200 with the account as the GET returns it (ADR 0074),
or 204 to a caller who may not read it. A lead outside the caller&#x27;s scope is 404. Gate
&#x60;orders.credit.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetCustomerAccountRequest
			},
			{
				name: 'leadId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CustomerAccountDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;version_conflict&#x60;: the account changed since it was read`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/deposit-slips',
		alias: 'getApiv1ordersdepositSlips',
		description: `Bank deposit slips, newest first, with their cheque count and total (keyset). Slips are accounts&#x27;
own documents (they list cheques of every customer), so every slip route is gated by
&#x60;orders.cheques.reconcile&#x60; and none is narrowed by a lead scope.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListDepositSlipsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips',
		alias: 'postApiv1ordersdepositSlips',
		description: `A draft slip for one company bank account (the account must be active: 422 &#x60;bank_account_not_found&#x60;
/ &#x60;bank_account_inactive&#x60;) with the in-hand cheques to deposit (409 &#x60;cheque_not_in_hand&#x60; for any
other state, 409 &#x60;cheque_on_open_slip&#x60; for a cheque already on another draft). The number is gapless
(&#x60;DS-0001&#x60;) and commits with the slip; the bank account&#x27;s label is kept as it was. Answers 201 with
the slip (ADR 0074). Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateDepositSlipRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DepositSlipDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;cheque_not_in_hand&#x60; or &#x60;cheque_on_open_slip&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/deposit-slips/:slipId',
		alias: 'getApiv1ordersdepositSlipsSlipId',
		description: `The slip and the cheques a printed slip lists (number, bank, drawer, date, state, amount). Gate &#x60;orders.cheques.reconcile&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'slipId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DepositSlipDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/orders/deposit-slips/:slipId/cheques',
		alias: 'putApiv1ordersdepositSlipsSlipIdcheques',
		description: `Replaces the cheques of a DRAFT slip (409 &#x60;deposit_slip_not_draft&#x60; once deposited); the same rules
as making a slip apply to each cheque. Answers 200 with the slip. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetDepositSlipChequesRequest
			},
			{
				name: 'slipId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DepositSlipDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;deposit_slip_not_draft&#x60;, &#x60;cheque_not_in_hand&#x60; or &#x60;cheque_on_open_slip&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips/:slipId/clearances',
		alias: 'postApiv1ordersdepositSlipsSlipIdclearances',
		description: `Clears every still-deposited cheque on the slip on &#x60;cleared_on&#x60; EXCEPT &#x60;except_cheque_ids&#x60; (which
must be on the slip: 422 &#x60;except_cheque_not_on_slip&#x60;), writing each cheque&#x27;s payments, in one
transaction. A cheque that is no longer deposited (bounced or cleared by hand) is skipped. Answers
200 with the slip. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: DepositSlipDayRequest.optional()
			},
			{
				name: 'slipId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DepositSlipDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips/:slipId/deposits',
		alias: 'postApiv1ordersdepositSlipsSlipIddeposits',
		description: `Deposits the slip and EVERY cheque on it on &#x60;deposit_on&#x60; (the business date by default), in one
transaction: a cheque whose date has not arrived (422 &#x60;cheque_not_due&#x60;) or that went stale (422
&#x60;cheque_stale&#x60;) refuses the whole slip and nothing changes. A slip with no cheques is 422. Answers
200 with the slip. Gate &#x60;orders.cheques.reconcile&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: DepositSlipDayRequest.optional()
			},
			{
				name: 'slipId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DepositSlipDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;deposit_slip_not_draft&#x60; or &#x60;invalid_cheque_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/invoices/:invoiceId/due-date-changes',
		alias: 'postApiv1ordersinvoicesInvoiceIddueDateChanges',
		description: `Extends (or shortens) the CURRENT due date of the invoice&#x27;s receivable. The due date printed on
the invoice never changes; this writes an append-only history row (from, to, reason, who, when).
&#x60;reason&#x60; is required (at most 500 characters), &#x60;due_on&#x60; may not be before the invoice&#x27;s date and
must differ from the current one (422 &#x60;receivable_invalid&#x60;). Answers 200 with the receivable row
as &#x60;GET /orders/receivables/{invoiceId}&#x60; returns it (ADR 0074), or 204 to a caller who may not
read it. An invoice outside the caller&#x27;s scope is 404 &#x60;receivable_not_found&#x60;. Gate
&#x60;orders.credit.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ChangeDueDateRequest
			},
			{
				name: 'invoiceId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ReceivableDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/invoices/:invoiceId/reminders',
		alias: 'postApiv1ordersinvoicesInvoiceIdreminders',
		description: `Appends a reminder-log row (&#x60;channel&#x60; whatsapp, call, email, visit or other; an optional &#x60;note&#x60;
of at most 500 characters) and stamps the receivable&#x27;s &#x60;last_reminded_at&#x60;. Answers 201 with the
new row&#x27;s id. An invoice outside the caller&#x27;s scope is 404 &#x60;receivable_not_found&#x60;. Gate
&#x60;orders.payments.record&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LogReminderRequest
			},
			{
				name: 'invoiceId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders',
		alias: 'getApiv1ordersorders',
		description: `Requires &#x60;orders.orders.read&#x60; (the same permission as the single read). Lists only the
caller&#x27;s company; an operator acting in a company through &#x60;X-Tenant-Id&#x60; lists that company.
Which orders it shows is the caller&#x27;s lead scope (ADR 0075): own (the orders on leads
assigned to the caller), &#x60;orders.orders.read_team&#x60; (plus everyone under the caller) or
&#x60;orders.orders.read_all&#x60; (the whole company); the same scope narrows the single read, which
answers 404 outside it, and the &#x60;customer_lead_id&#x60; filter cannot reach past it.

Ordered by the placed instant (&#x60;created_at&#x60;) descending, then id. Filters (all optional):
&#x60;status&#x60; (an order state; anything else is 400 &#x60;invalid_status_filter&#x60;), &#x60;customer_lead_id&#x60;
(a UUID; 400 &#x60;invalid_customer_lead_id&#x60;), &#x60;placed_from&#x60; and &#x60;placed_to&#x60; (calendar days,
&#x60;YYYY-MM-DD&#x60;, of the company&#x27;s business day: its UTC offset in the commerce policy,
&#x60;expiry.business_day_utc_offset_minutes&#x60;, +05:30 by default; each inclusive of its day; 400
&#x60;invalid_placed_from&#x60;, &#x60;invalid_placed_to&#x60;, or &#x60;invalid_placed_range&#x60; when from is after to).
A bad &#x60;cursor&#x60; is 400 &#x60;invalid_cursor&#x60;, a &#x60;page_size&#x60; that is not a positive integer 400
&#x60;invalid_page_size&#x60;. Each item is the same shape as &#x60;GET /orders/orders/{orderId}&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'status',
				type: 'Query',
				schema: z
					.enum([
						'quotation_draft',
						'quotation_approved',
						'token_paid',
						'confirmed',
						'packed',
						'invoiced',
						'dispatched',
						'delivered',
						'complete',
						'cancelled'
					])
					.optional()
			},
			{
				name: 'customer_lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'customer',
				type: 'Query',
				schema: z.string().min(3).max(100).optional()
			},
			{
				name: 'placed_from',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'placed_to',
				type: 'Query',
				schema: z.string().optional()
			}
		],
		response: ListOrdersResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId',
		alias: 'getApiv1ordersordersOrderId',
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/cancel',
		alias: 'postApiv1ordersordersOrderIdcancel',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Order already terminal`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_too_long&#x60; — over 1000 characters; otherwise validation (&#x60;validation_failed&#x60;); &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/complete',
		alias: 'postApiv1ordersordersOrderIdcomplete',
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid state transition`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/confirm',
		alias: 'postApiv1ordersordersOrderIdconfirm',
		description: `Runs the credit gate first (only when the company turned &#x60;credit.enabled&#x60; on), inside the
confirm transaction with the customer&#x27;s credit lock held: the customer&#x27;s exposure (open
receivables plus orders confirmed but not yet invoiced, net of their payments) plus what is still
UNPAID of this order (its grand total less the payments it already has: an advance or a token is
no credit) against the limit, any receivable past due plus &#x60;credit.overdue_grace_days&#x60; (when
&#x60;credit.block_on_overdue&#x60;), and a manual hold. Under &#x60;credit.enforcement&#x3D;block&#x60; a hold is 409
&#x60;credit_hold&#x60; with the &#x60;reasons&#x60; (&#x60;over_limit&#x60;, &#x60;overdue&#x60;, &#x60;on_hold&#x60;), &#x60;exposure_paise&#x60; and
&#x60;limit_paise&#x60;; under &#x60;warn&#x60; the confirm goes ahead and the answer carries &#x60;credit_warnings&#x60;. The
body is optional: &#x60;credit_override_reason&#x60; confirms past a hold and needs &#x60;orders.credit.override&#x60;
(a held confirm that carries a reason from a caller without it is 403 &#x60;credit_override_denied&#x60;);
&#x60;credit_terms_days&#x60; asks for credit terms for this order (else the quotation&#x27;s), and longer than
the customer&#x27;s standard needs &#x60;orders.credit.manage&#x60; of the CONFIRMER (403
&#x60;credit_terms_need_manage&#x60;; the standard may have changed since the quotation, so it is checked
again here). A confirmer without it may send the customer&#x27;s standard terms instead. The order stores the terms it was
confirmed under (&#x60;credit_terms_days&#x60;) and the invoice copies them; an override is recorded on the
order (&#x60;credit_override&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ConfirmOrderRequest.optional()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid state transition, or &#x60;credit_hold&#x60; (the body then also carries &#x60;reasons&#x60;, &#x60;exposure_paise&#x60; and &#x60;limit_paise&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/credit-notes',
		alias: 'getApiv1ordersordersOrderIdcreditNotes',
		description: `The credit notes minted against the order&#x27;s invoice, oldest first. An order with no invoice
yet has none (an empty list). Follows the order&#x27;s lead scope (ADR 0075): an order outside the
caller&#x27;s scope, or that does not exist, is 404 &#x60;order_not_found&#x60;. Gate &#x60;orders.invoices.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListCreditNotesResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/credit-notes',
		alias: 'postApiv1ordersordersOrderIdcreditNotes',
		description: `Every write on a quotation or an order (revise, approve, reject, token payment, confirm,
pack, invoice, cancel, complete, payments, credit notes) checks the caller&#x27;s lead scope
first (ADR 0076 W1): a record outside it answers 404 &#x60;quotation_not_found&#x60; /
&#x60;order_not_found&#x60;, as a record that does not exist, and the command never runs. Order of
answers: 401, 403, 400, 404, then 409 and 422.

Post-delivery return (BRD §A-014). Mints a credit_note (partial amount
allowed) against the order&#x27;s invoice with a gapless number: the lines it
credits, by taxable value; Go works out each line&#x27;s tax by head on the
invoice&#x27;s place of supply (GOR-I6). Requires &#x60;orders.orders.manage&#x60;. 404 if
the order has no invoice.

A line is never credited past what it still stands for, in taxable value or in
any tax head, and the notes on one invoice (credit notes and the cancellation
note together) never add up to more than its grand total: a line that would pass
it is &#x60;422 credit_note_exceeds_invoice&#x60; with &#x60;errors: {&quot;lines[i].taxable_value_paise&quot;:
[&quot;credit_note_exceeds_invoice&quot;]}&#x60; (i the request line), and nothing is written. A
line the invoice does not have, named twice, or with no value is &#x60;422
credit_note_invalid&#x60; on the same field. The check counts the notes already issued
and runs under a lock, so two concurrent notes cannot both fit.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: MintCreditNoteRequest
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: MintCreditNoteResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `The tenant selected by &#x60;X-Tenant-Id&#x60; is suspended, so it can be
read and its lifecycle managed but not written otherwise (&#x60;tenant_not_active&#x60;).
Routes that carry the tenant in the path (&#x60;/api/v1/tenants/{tenantId}/...&#x60;) are
exempt: the path is authoritative there, with or without the header.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;credit_note_exceeds_invoice&#x60; — the notes on the invoice, this one included, would pass its grand total; &#x60;credit_note_limit_reached&#x60; — the invoice already carries 50 credit notes (the most allowed); &#x60;reason_too_long&#x60; — over 1000 characters; &#x60;credit_note_invalid&#x60; — a field is invalid; &#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/invoice',
		alias: 'getApiv1ordersordersOrderIdinvoice',
		description: `Follows the order&#x27;s lead scope (ADR 0075), as &#x60;GET /orders/orders/{orderId}&#x60;: an
order outside the caller&#x27;s scope, or that does not exist, is 404 &#x60;order_not_found&#x60;.
An order in scope with no invoice is 404 &#x60;invoice_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: InvoiceDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/invoice',
		alias: 'postApiv1ordersordersOrderIdinvoice',
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: InvoiceOrderResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Invalid transition or invoice already exists`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/pack',
		alias: 'postApiv1ordersordersOrderIdpack',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PackOrderRequest
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60; — the order is not &#x60;confirmed&#x60;. &#x60;order_stock_expired&#x60; — the order holds units on a batch past its printed expiry month (judged on the company&#x27;s business day): expired stock is never sold, so the order stays &#x60;confirmed&#x60;, nothing is published (no invoice, no consignment note) and it can be cancelled, which releases the hold.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Refused before the order changes state, with the rules the consignment note enforces: &#x60;carrier_name_required&#x60;, &#x60;carrier_name_too_long&#x60; (over 200 characters), &#x60;box_count_invalid&#x60; (not above 0), &#x60;weight_grams_invalid&#x60; (not above 0), &#x60;expected_delivery_not_in_future&#x60;. Otherwise validation (&#x60;validation_failed&#x60;).; &#x60;carrier_name_invalid_characters&#x60; — a control (NUL, CR, LF, TAB), direction-override or invisible character in the carrier name (a NUL used to pass and then fail the consignment note on every attempt)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/payments',
		alias: 'getApiv1ordersordersOrderIdpayments',
		description: `Follows the order&#x27;s lead scope (ADR 0075), as &#x60;GET /orders/orders/{orderId}&#x60;: an
order outside the caller&#x27;s scope, or that does not exist, is 404 &#x60;order_not_found&#x60;
(it was &#x60;200&#x60; with an empty list for an unknown order).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListPaymentsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/payments',
		alias: 'postApiv1ordersordersOrderIdpayments',
		description: `Kinds &#x60;full&#x60; and &#x60;refund&#x60; only. &#x60;kind: token&#x60; is refused with
&#x60;422 token_payment_route_required&#x60;: a token receipt must advance the
order, so it goes through &#x60;POST /orders/orders/{orderId}/token-payment&#x60;.
The order must exist in the caller&#x27;s company: an unknown id, or another
company&#x27;s order, is &#x60;404 order_not_found&#x60; and nothing is written (it
used to answer 201 and store a payment that belonged to no order).
Other payment rules (part payments, an amount over the balance, a state
check) are not enforced yet: they wait for an owner decision.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RecordPaymentRequest
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ payment_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;order_not_found&#x60; — no such order in the caller&#x27;s company (an unknown id or another company&#x27;s order); nothing is written`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Duplicate external reference`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;token_payment_route_required&#x60; — kind is &#x60;token&#x60;: use POST /orders/orders/{orderId}/token-payment; &#x60;external_reference_too_long&#x60; (over 100 characters), &#x60;notes_too_long&#x60; (over 2000); otherwise validation (&#x60;validation_failed&#x60;); &#x60;external_reference_invalid_characters&#x60; / &#x60;notes_invalid_characters&#x60; — the value holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/token-payment',
		alias: 'postApiv1ordersordersOrderIdtokenPayment',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RecordTokenPaymentRequest
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: OrderDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;token_payment_already_recorded&#x60; — the order is already &#x60;token_paid&#x60;, so its token payment was recorded; nothing is written. &#x60;invalid_state_transition&#x60; — the order is in any other state (a later one, or cancelled). &#x60;payment_duplicate_reference&#x60; — the external reference was already recorded.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;external_reference_too_long&#x60; (over 100 characters), &#x60;notes_too_long&#x60; (over 2000); otherwise validation (&#x60;validation_failed&#x60;). Nothing is written. Also &#x60;external_reference_invalid_characters&#x60; / &#x60;notes_invalid_characters&#x60; — the value holds the NUL character (U+0000)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/write-offs',
		alias: 'getApiv1ordersordersOrderIdwriteOffs',
		description: `The write-off vouchers (WO-0001) posted against the order&#x27;s invoice, one keyset page at a time (at most 50 exist per invoice, so one page of 50 holds them all). Follows the order&#x27;s lead scope (404 &#x60;order_not_found&#x60; outside it). Gate &#x60;orders.invoices.read&#x60;. 400 &#x60;invalid_cursor&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListWriteOffsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/write-offs',
		alias: 'postApiv1ordersordersOrderIdwriteOffs',
		description: `A write-off is a non-GST settlement voucher (Tally&#x27;s &quot;Bad debts&quot; / &quot;Kasar&quot; journal), never a
tax credit note: GSTR-1 does not change. The amount is checked against the invoice&#x27;s
outstanding balance (billed − net payments − credit notes − write-offs) under the order lock:
422 &#x60;exceeds_outstanding&#x60; above it; 409 &#x60;no_invoice&#x60; before the invoice. Within the caller&#x27;s
own limit (their rank tier&#x27;s &#x60;approvals.write_off_limit_paise.*&#x60;; the Administrator tier has
none) it posts at once (&#x60;status: posted&#x60;, &#x60;id&#x60; the write-off); above it a request goes to
someone whose limit covers it (&#x60;status: pending_approval&#x60;, &#x60;id&#x60; the request), and posts in
the approver&#x27;s transaction. 409 &#x60;approval_pending&#x60; when the invoice already has one pending.
Gate &#x60;orders.write_offs.manage&#x60;; the order&#x27;s lead scope first (404 &#x60;order_not_found&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PostWriteOffRequest
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PostWriteOffResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;no_invoice&#x60;, &#x60;approval_pending&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;exceeds_outstanding&#x60;, &#x60;write_off_invalid&#x60;, &#x60;approval_invalid&#x60; (a request&#x27;s reason is 10 to 1000 characters)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations',
		alias: 'postApiv1ordersquotations',
		description: `&#x60;customer_lead_id&#x60; and every &#x60;items[].product_id&#x60; must be UUIDs (any RFC 4122
spelling; stored and echoed in canonical form). A malformed one is 400
&#x60;invalid_body&#x60;; an absent one is the domain&#x27;s 422 validation error. The lead must be in
the caller&#x27;s quotation scope (ADR 0076 W3): a lead outside it answers 404 &#x60;lead_not_found&#x60;,
the same as a lead that does not exist, and nothing is written. Answers 201 &#x60;{ quotation_id }&#x60;
whatever the caller may read.

Price integrity (approvals): a line is &#x60;{product_id, quantity, discount_bps}&#x60; only, or
&#x60;unit_rate_paise&#x60; in place of the discount where the company allows a typed rate and the caller
holds &#x60;orders.quotations.override_rate&#x60; (else 422 &#x60;rate_override_not_allowed&#x60;). Go prices it
from the product master: SKU, name, GST rate, MRP (the LOWEST printed MRP among the product&#x27;s
sellable batches: free units, an expiry the company may still sell; 0 when none) and list
rate (&#x60;default_sale_rate_paise&#x60;, else the MRP); the sale rate is the list rate less the
discount, the discount amount rounded down so the sale rate never implies more than the stated
&#x60;discount_bps&#x60;. DPCO: stock allocation never takes a batch whose MRP is below a line&#x27;s sale rate.
A body carrying any other field (a price, an MRP, a GST rate, a SKU, a description), or
anything after the JSON object, is 400 &#x60;invalid_body&#x60;, and nothing is written. The company&#x27;s discount rules
bind everyone: with &#x60;pricing.discount_enabled&#x60; off any discount is 422 &#x60;discount_disabled&#x60;; a
line above &#x60;pricing.discount_max_bps&#x60; is 422 &#x60;discount_over_company_cap&#x60;. Unknown, inactive
and unpriced products are 422 &#x60;product_not_found&#x60;, &#x60;product_inactive&#x60;, &#x60;product_unpriced&#x60;.
GSTR-1 needs an HSN on every taxable sale: a product without an HSN code is 422
&#x60;product_hsn_missing&#x60; with &#x60;errors: {&quot;items[i].product_id&quot;: [&quot;product_hsn_missing&quot;]}&#x60; naming
the line (0-based), and nothing is written. The place of supply is never inferred (GOR-I1,
GOR-I2): a customer lead with no state recorded is 422 &#x60;customer_state_missing&#x60; with
&#x60;errors: {&quot;customer_lead_id&quot;: [&quot;customer_state_missing&quot;]}&#x60;, and a company without a GSTIN is 422
&#x60;company_gstin_missing&#x60; (it may not charge GST); nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateQuotationRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ quotation_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `The tenant selected by &#x60;X-Tenant-Id&#x60; is suspended, so it can be
read and its lifecycle managed but not written otherwise (&#x60;tenant_not_active&#x60;).
Routes that carry the tenant in the path (&#x60;/api/v1/tenants/{tenantId}/...&#x60;) are
exempt: the path is authoritative there, with or without the header.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;note_invalid_characters&#x60;, &#x60;sku_invalid_characters&#x60;, &#x60;description_invalid_characters&#x60; — the note, or an item&#x27;s SKU or description, holds the NUL character (U+0000; it used to be a 500); otherwise validation (&#x60;validation_failed&#x60;). Nothing is written.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/quotations',
		alias: 'getApiv1ordersquotations',
		description: `Requires &#x60;orders.quotations.read&#x60; (the same permission as the single read), narrowed by the
caller&#x27;s lead scope exactly as the order list is (&#x60;orders.quotations.read_team&#x60; /
&#x60;read_all&#x60;, ADR 0075; the single read answers 404 outside it). Lists only the
caller&#x27;s company; an operator acting in a company through &#x60;X-Tenant-Id&#x60; lists that company.

Ordered by the placed instant (&#x60;created_at&#x60;) descending, then id. Filters (all optional):
&#x60;status&#x60; (&#x60;draft&#x60;, &#x60;approved&#x60;, &#x60;rejected&#x60;; anything else is 400 &#x60;invalid_status_filter&#x60;),
&#x60;customer_lead_id&#x60; (a UUID; 400 &#x60;invalid_customer_lead_id&#x60;), &#x60;placed_from&#x60; and &#x60;placed_to&#x60;
(calendar days, &#x60;YYYY-MM-DD&#x60;, of the company&#x27;s business day: its UTC offset in the commerce
policy, &#x60;expiry.business_day_utc_offset_minutes&#x60;, +05:30 by default; each inclusive of its
day; 400 &#x60;invalid_placed_from&#x60;, &#x60;invalid_placed_to&#x60;, or &#x60;invalid_placed_range&#x60; when from is
after to). A bad &#x60;cursor&#x60; is 400 &#x60;invalid_cursor&#x60;, a &#x60;page_size&#x60; that is not a positive
integer 400 &#x60;invalid_page_size&#x60;. Each item is the same shape as &#x60;GET /orders/quotations/{quotationId}&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['draft', 'approved', 'rejected']).optional()
			},
			{
				name: 'customer_lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'customer',
				type: 'Query',
				schema: z.string().min(3).max(100).optional()
			},
			{
				name: 'placed_from',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'placed_to',
				type: 'Query',
				schema: z.string().optional()
			}
		],
		response: ListQuotationsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/quotations/:quotationId',
		alias: 'getApiv1ordersquotationsQuotationId',
		requestFormat: 'json',
		parameters: [
			{
				name: 'quotationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: QuotationDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/approve',
		alias: 'postApiv1ordersquotationsQuotationIdapprove',
		description: `The conversion gate (approvals): when the current revision&#x27;s discount is above the
converting member&#x27;s own limit (their rank tier&#x27;s &#x60;approvals.discount_limit_bps.*&#x60;, bounded
by the company cap) and the revision has no approved request, the answer is 409
&#x60;discount_approval_required&#x60; and nothing is written. A manager converting a rep&#x27;s quote
within the manager&#x27;s own limit is approval by acting, attributed to them. The company&#x27;s
discount rules are re-applied to the current revision as they are NOW: 422
&#x60;discount_disabled&#x60; or &#x60;discount_over_company_cap&#x60; when the company turned discounts off or
lowered the cap after the revision was priced, whatever approval it carries. Converting
supersedes any pending discount request on the quotation in the same transaction (an
approved one stays approved).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'quotationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ order_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60; (already rejected), &#x60;discount_approval_required&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;discount_disabled&#x60;, &#x60;discount_over_company_cap&#x60; (the company&#x27;s rules as they are now), otherwise validation`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/discount-approvals',
		alias: 'postApiv1ordersquotationsQuotationIddiscountApprovals',
		description: `Raises a pending discount request on the quotation&#x27;s current revision, for a discount
above the caller&#x27;s own limit. Any member above the requester in the reporting tree (or of
the Administrator tier) who strictly outranks them, holds &#x60;orders.discounts.approve&#x60; and
whose own limit covers the discount may decide it (&#x60;/orders/approvals&#x60;). 409 &#x60;within_limit&#x60;
when the caller&#x27;s own limit covers it, a 0% revision included (nothing to ask); 409
&#x60;approval_pending&#x60; when one is already pending; 409 &#x60;already_approved&#x60;; 409
&#x60;invalid_state_transition&#x60; on a closed quotation; 422 &#x60;discount_disabled&#x60; /
&#x60;discount_over_company_cap&#x60; when the revision is outside the company&#x27;s rules as they are now
(nobody could decide it). An impersonation session is refused (403).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(10).max(1000) }).passthrough()
			},
			{
				name: 'quotationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;within_limit&#x60;, &#x60;approval_pending&#x60;, &#x60;already_approved&#x60;, &#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;approval_invalid&#x60; (the reason must be 10 to 1000 characters), &#x60;discount_disabled&#x60;, &#x60;discount_over_company_cap&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/reject',
		alias: 'postApiv1ordersquotationsQuotationIdreject',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'quotationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: QuotationDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Quotation already approved`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_invalid_characters&#x60; — the reason holds the NUL character (U+0000; it used to be a 500); otherwise validation (&#x60;validation_failed&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/revise',
		alias: 'postApiv1ordersquotationsQuotationIdrevise',
		description: `Every &#x60;items[].product_id&#x60; must be a UUID (any RFC 4122 spelling, stored in
canonical form); a malformed one is 400 &#x60;invalid_body&#x60;. Lines are priced from the product
master exactly as on create (a client price is 400 &#x60;invalid_body&#x60;). A revision supersedes
the quotation&#x27;s pending and approved discount requests in the same transaction: an approval
is tied to one revision. Each revision reads the two states again: 422 &#x60;customer_state_missing&#x60;
(on &#x60;customer_lead_id&#x60;, the quotation&#x27;s customer) when the lead&#x27;s state is no longer recorded,
422 &#x60;company_gstin_missing&#x60; when the company has no GSTIN; nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ReviseQuotationRequest
			},
			{
				name: 'quotationId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: QuotationDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Quotation is terminal`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;note_invalid_characters&#x60;, &#x60;sku_invalid_characters&#x60;, &#x60;description_invalid_characters&#x60; — the note, or an item&#x27;s SKU or description, holds the NUL character (U+0000; it used to be a 500); &#x60;customer_state_missing&#x60;, &#x60;company_gstin_missing&#x60; (see the description); the pricing refusals of create; otherwise validation (&#x60;validation_failed&#x60;). Nothing is written.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/quotations/pricing-rules',
		alias: 'getApiv1ordersquotationspricingRules',
		description: `What the caller may do when they price a line (APR-I8), so the editor shows each line&#x27;s
discount against the caller&#x27;s limit on a NEW quote (before anything is saved) and offers a
typed rate only where it is taken. &#x60;limit_bps&#x60;: the caller&#x27;s own limit (their rank tier&#x27;s
&#x60;approvals.discount_limit_bps.*&#x60;, the cap for the Administrator tier); &#x60;discount_enabled&#x60; and
&#x60;cap_bps&#x60;: the company&#x27;s &#x60;pricing.discount_enabled&#x60; and &#x60;pricing.discount_max_bps&#x60;;
&#x60;rate_override_allowed&#x60;: the company takes a typed rate (&#x60;pricing.rate_override&#x60;) AND the
caller holds &#x60;orders.quotations.override_rate&#x60;. It names nothing about other tiers.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: QuotationPricingRulesDto,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/receivables',
		alias: 'getApiv1ordersreceivables',
		description: `Open receivables (outstanding above zero), one row per invoice, with the due date and the
due status derived on the company&#x27;s business date (&#x60;expiry.business_day_utc_offset_minutes&#x60;):
&#x60;not_due&#x60;, &#x60;due_soon&#x60; (within &#x60;credit.due_soon_days&#x60;), &#x60;due_today&#x60;, &#x60;overdue&#x60;. Only &#x60;overdue&#x60;
is red. &#x60;bucket&#x60; is the ageing bucket in days PAST due: &#x60;not_due&#x60;, &#x60;1-30&#x60;, &#x60;31-60&#x60;, &#x60;61-90&#x60;,
&#x60;90+&#x60;. Ordered by &#x60;(due_on, invoice_id)&#x60;; keyset. Follows the caller&#x27;s orders lead scope
(ADR 0075); the &#x60;customer_lead_id&#x60; filter cannot reach past it. Filters (all optional):
&#x60;status&#x60; (400 &#x60;invalid_status_filter&#x60;), &#x60;bucket&#x60; (400 &#x60;invalid_bucket_filter&#x60;),
&#x60;customer_lead_id&#x60; (400 &#x60;invalid_customer_lead_id&#x60;), &#x60;customer&#x60; (starts-with, same rules as the
order list). Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['not_due', 'due_soon', 'due_today', 'overdue']).optional()
			},
			{
				name: 'bucket',
				type: 'Query',
				schema: z.enum(['not_due', '1-30', '31-60', '61-90', '90+']).optional()
			},
			{
				name: 'customer_lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'customer',
				type: 'Query',
				schema: z.string().min(3).max(100).optional()
			}
		],
		response: ListReceivablesResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/orders/receivables/:invoiceId',
		alias: 'getApiv1ordersreceivablesInvoiceId',
		description: `The receivable of one invoice, paid or open, with its reminder log (newest first). An invoice
outside the caller&#x27;s lead scope, or that does not exist, is 404 &#x60;receivable_not_found&#x60;.
Gate &#x60;orders.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'invoiceId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ReceivableDetailDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests',
		alias: 'postApiv1permissionRequests',
		description: `Caller (the requester) asks for a time-bound elevated permission.
The named approver is the requester&#x27;s current manager
(&#x60;tenant_memberships.reports_to&#x60;); a requester with no manager is decided by anyone of
Administrator rank or above who outranks them (ADR 0069). Requires
&#x60;identity.meta.request_permission_elevation&#x60; (every seeded non-owner role holds it;
&#x60;tenant.admin&#x60; implies it): without it the route is 403 &#x60;forbidden&#x60;. An impersonation session
cannot submit (403 &#x60;impersonation_not_allowed&#x60;).
At most one pending request per (membership, permission) tuple.
&#x60;tenant.admin&#x60;, platform-reserved permissions, the three platform-managed role names (&#x60;identity.roles.create&#x60;, &#x60;identity.roles.update&#x60;, &#x60;identity.roles.manage&#x60;) and names outside the catalogue are not
requestable: they are conferred by role only, and the request is refused with 422
(&#x60;permission_not_requestable&#x60;). &#x60;identity.users.create&#x60; is requested only at the Administrator tier or
above (403 &#x60;admin_tier_required&#x60; below it; owner ruling 2026-11-21).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;permission_request_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreatePermissionRequestRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CreatePermissionRequestResponse,
		errors: [
			{
				status: 403,
				description: `&#x60;forbidden&#x60; (the caller lacks &#x60;identity.meta.request_permission_elevation&#x60;),
&#x60;admin_tier_required&#x60; (&#x60;identity.users.create&#x60; requested below the Administrator tier),
&#x60;impersonation_not_allowed&#x60;, or &#x60;X-Tenant-Id&#x60; selected a foreign tenant (&#x60;tenant_scope_not_supported&#x60;)
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Another pending request already exists for this (membership, permission) tuple`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/permission-requests',
		alias: 'getApiv1permissionRequests',
		description: `Default &#x60;role&#x3D;requester&#x60; returns the caller&#x27;s own history (all states).
&#x60;role&#x3D;approver&#x60; returns the Pending requests the caller may DECIDE under the authority policy
(ADR 0069): exactly those a deny by the caller would not refuse, so none of them answers 403
for authority reasons. One call examines a bounded window of the tenant&#x27;s pending requests
(at most &#x60;page_size&#x60;, capped at 100); a page may therefore hold fewer items than &#x60;page_size&#x60;
while &#x60;has_more&#x60; is true, and &#x60;next_cursor&#x60; continues after the last request examined.
Keyset-paginated per ADR 0038.
Every item of the approver queue carries &#x60;can_approve&#x60;: whether APPROVING it as asked would
pass for the caller (the stored permission is requestable and within their authority, decided on
the same stored facts approve uses). Deny is allowed for every listed item. A caller who can decide
nothing (below the Admin tier and without &#x60;identity.roles.approve&#x60;) gets an empty page; a manager
below the Admin tier sees only the requests of members who report to them.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'role',
				type: 'Query',
				schema: z.enum(['requester', 'approver']).optional().default('requester')
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListPermissionRequestsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `The route does not support the &#x60;X-Tenant-Id&#x60; operator scope (it acts on the
caller&#x27;s own tenant only) and the header selected a different tenant
(&#x60;tenant_scope_not_supported&#x60;, ADR 0039).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/permission-requests/:requestId',
		alias: 'getApiv1permissionRequestsRequestId',
		description: `Returns the request to the requester and to anyone who may decide it (the same eligibility
as deny, ADR 0069); every other caller, and a missing id, get the same 404 per ADR 0044
enumeration-safety canon.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'requestId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PermissionRequestDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `The route does not support the &#x60;X-Tenant-Id&#x60; operator scope (it acts on the
caller&#x27;s own tenant only) and the header selected a different tenant
(&#x60;tenant_scope_not_supported&#x60;, ADR 0039).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/approve',
		alias: 'postApiv1permissionRequestsRequestIdapprove',
		description: `The body is optional (&#x60;decision_reason&#x60; only). A body that is present is read strictly: a misspelt key, a value of the wrong type or invalid JSON is 400 &#x60;invalid_body&#x60; and nothing is approved.

Transitions Pending → Approved AND confers exactly the STORED request&#x27;s permission on the
requester for the stored duration (single transaction under the tenant authority lock).
Decided by the authority policy (ADR 0069), never by the body: the requester&#x27;s manager who
holds &#x60;identity.roles.approve&#x60; AND the permission; or anyone of Administrator rank or above who
strictly outranks the requester (an Administrator may approve any requestable permission
without holding it, user lifecycle (create, update, deactivate, reactivate, unlock) included, except
role management and approval, changing a user&#x27;s permissions, tenant settings, marketplace purchase, recording
payments, payment and invoice access, tenant-wide visibility (read-all, users, roles, tenants, lead credits)
and the right to request elevation, which the Administrator must hold); or a super user / exempt operator
acting in ANOTHER tenant (in the platform tenant an operator follows rank like anyone else).
Never an impersonation session and never the requester. The approved grant ends no later than the
approver&#x27;s own when the approver holds the permission only through a time-bound override. A caller who
is not the requester and may not even deny the request (not its manager with &#x60;identity.roles.approve&#x60;,
not senior enough) is answered 404, like a request that does not exist. When the requested permission is on the
requester&#x27;s REVOKED list the approval is an un-revoke and additionally needs the authority to change
their overrides (act on the member and hold the permission itself): otherwise 403
&#x60;grant_exceeds_authority&#x60;, the request stays pending.

Check order: unknown request, or a caller who may not decide it (404) → authority over this permission (403, whatever the request&#x27;s state) → state
(409 &#x60;permission_request_not_pending&#x60;) → requestability (422 &#x60;permission_not_requestable&#x60;: a
stored request whose permission is not requestable, for example one submitted before that rule
existed, stays pending; the approver can deny it and the requester can cancel it) → requester
still active (409 &#x60;permission_request_requester_inactive&#x60;; the request stays pending).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;permission_request_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;decision_reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z
					.object({ decision_reason: z.string().max(1024) })
					.partial()
					.passthrough()
					.optional()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'requestId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PermissionRequestDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;grant_exceeds_authority&#x60; (the approver does not hold the permission, an Administrator lacks a
must-hold one, or the approval would lift a revoke without the Admin tier), &#x60;admin_tier_required&#x60;
(a request for &#x60;identity.users.create&#x60; from a member below the Administrator tier: nobody approves
it, the request stays pending and can be denied or cancelled), &#x60;self_modification_forbidden&#x60;
(own request), &#x60;impersonation_not_allowed&#x60;, &#x60;forbidden&#x60; (no valid or no longer active acting member), or
&#x60;tenant_scope_not_supported&#x60; (&#x60;X-Tenant-Id&#x60; selected a foreign tenant). Callers who may not decide the
request at all get 404 &#x60;permission_request_not_found&#x60;.
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Request is not in pending state (&#x60;permission_request_not_pending&#x60;), or the requester can no longer receive the grant (&#x60;permission_request_requester_inactive&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/cancel',
		alias: 'postApiv1permissionRequestsRequestIdcancel',
		description: `Withdraws a pending request. Caller MUST be the original
requester; cross-caller cancel collapses to 404 per
ADR 0044 enumeration-safety canon.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'requestId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PermissionRequestDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `The route does not support the &#x60;X-Tenant-Id&#x60; operator scope (it acts on the
caller&#x27;s own tenant only) and the header selected a different tenant
(&#x60;tenant_scope_not_supported&#x60;, ADR 0039).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Request is not in pending state`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/deny',
		alias: 'postApiv1permissionRequestsRequestIddeny',
		description: `Transitions Pending → Denied. &#x60;decision_reason&#x60; is REQUIRED on
Deny per ADR 0055 audit canon. Same eligibility and check order as Approve, except that the
denier need not hold the requested permission (nor &#x60;identity.roles.approve&#x60; as an Administrator).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;permission_request_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;decision_reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ decision_reason: z.string().min(1).max(1024) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'requestId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PermissionRequestDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;self_modification_forbidden&#x60; (own request), &#x60;impersonation_not_allowed&#x60;, &#x60;forbidden&#x60;, or
&#x60;tenant_scope_not_supported&#x60; (&#x60;X-Tenant-Id&#x60; selected a foreign tenant). Callers who may not decide the
request get 404.
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Request is not in pending state`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/audit/access',
		alias: 'getApiv1platformauditaccess',
		description: `ADR 0076 P4/P5. One row per request a platform operator ran in a company that is not theirs
through the &#x60;X-Tenant-Id&#x60; operator scope, written after the response: who (&#x60;operator_person_id&#x60;),
which company, &#x60;kind&#x60; (&#x60;read&#x60; for GET/HEAD, &#x60;write&#x60; otherwise), the matched route pattern (never the
raw path), the ids in the path, the answer, and the &#x60;reason&#x60; the operator gave at entry
(&#x60;X-Tenant-Scope-Reason&#x60;). Newest first, keyset-paginated. A company&#x27;s own activity feed
never shows these rows.

Requires &#x60;platform.audit.view&#x60;, a platform-reserved permission that &#x60;tenant.admin&#x60; never implies.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'operator',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'tenant',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'from',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			},
			{
				name: 'to',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional()
			}
		],
		response: ListPlatformAccessResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_filter&#x60; (operator, tenant, from or to does not parse), &#x60;invalid_cursor&#x60;, or &#x60;invalid_page_size&#x60; (&#x60;page_size&#x60; is not a positive integer)`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/impersonation/sessions',
		alias: 'postApiv1platformimpersonationsessions',
		description: `Returns a scoped JWT (&#x60;aud&#x3D;leadkart-impersonation&#x60;,
&#x60;is_platform&#x3D;false&#x60;, &#x60;is_super_user&#x3D;false&#x60;, &#x60;permissions&#x3D;[tenant.admin]&#x60;)
pinned to the target tenant. Frontend uses this token for the
session lifetime (≤4h). The original operator&#x27;s regular JWT is
unaffected.

A session cannot be opened into the platform tenant (LeadKart&#x27;s own tenant): LeadKart staff act there directly. 422 &#x60;impersonation_invalid&#x60;, nothing is minted.

Requires &#x60;platform.impersonation.manage&#x60; held by a platform-tenant operator; platform-tenant membership alone, and &#x60;platform.tenants.manage&#x60;, are refused with 403 &#x60;forbidden&#x60; (a session mints a &#x60;tenant.admin&#x60; token for the target tenant, so it has its own permission; &#x60;tenant.admin&#x60; never implies it).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;impersonation_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateImpersonationSessionRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: CreateImpersonationSessionResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Target tenant not found`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;tenant_not_active&#x60; — the target company is pending or suspended. A session writes with tenant-admin authority, so it is refused like an &#x60;X-Tenant-Id&#x60; write to such a company; read it, and reactivate it, through the tenant scope routes instead. Nothing is stored and no token is minted.`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/impersonation/sessions',
		alias: 'getApiv1platformimpersonationsessions',
		description: `Requires &#x60;platform.impersonation.manage&#x60; held by a platform-tenant operator; platform-tenant membership alone, and &#x60;platform.tenants.manage&#x60;, are refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		response: ListImpersonationSessionsResponse,
		errors: [
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'delete',
		path: '/api/v1/platform/impersonation/sessions/:sessionId',
		alias: 'deleteApiv1platformimpersonationsessionsSessionId',
		description: `Ends the session before its natural TTL. The scoped token issued
by POST /api/v1/platform/impersonation/sessions is invalidated
on the next request (security_stamp comparison via the
impersonation-session resolver).

Needs only the platform anchor (a slug-anchored, non-impersonation platform operator), not
&#x60;platform.impersonation.manage&#x60;: only the session&#x27;s own operator can end it (any other
session id is the idempotent 204 no-op), so an operator who lost the permission can still
close the session they opened. Principals that are not platform operators are refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'sessionId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/lead-credits/balance',
		alias: 'getApiv1platformleadCreditsbalance',
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: LeadCreditBalanceResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/lead-credits/topup',
		alias: 'postApiv1platformleadCreditstopup',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: TopupLeadCreditsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: TopupLeadCreditsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/marketplace/leads',
		alias: 'getApiv1platformmarketplaceleads',
		description: `Cursor-paginated list of UNSOLD platform leads. All filters optional.
&#x60;product_ranges&#x60; + &#x60;dosage_forms&#x60; are CSV (&#x60;?product_ranges&#x3D;Cardiac,Diabetic&#x60;)
and match ANY-overlap via GIN.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'state',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'city',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'district',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'pincode',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'business_type',
				type: 'Query',
				schema: z.enum(['PCD', 'ThirdParty']).optional()
			},
			{
				name: 'medicine_system',
				type: 'Query',
				schema: z.enum(['Allopathic', 'Ayurvedic']).optional()
			},
			{
				name: 'order_value',
				type: 'Query',
				schema: z.enum(['Below5000', 'Upto25000', 'Upto50000', 'Above50000']).optional()
			},
			{
				name: 'buy_timeline',
				type: 'Query',
				schema: z.enum(['WithinWeek', 'Within15Days', 'WithinMonth']).optional()
			},
			{
				name: 'has_drug_licence',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'has_gst',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'gst_verified',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'product_ranges',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'dosage_forms',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			}
		],
		response: BrowseMarketplaceResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/marketplace/leads/:id/purchase',
		alias: 'postApiv1platformmarketplaceleadsIdpurchase',
		description: `Debits 1 credit from the caller&#x27;s tenant lead-credit balance + transfers
the lead to the tenant&#x27;s CRM (via the LeadPurchasedV1 event consumed by CRM).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ amount_paisa: z.number().int().gte(1) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'id',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: PurchaseLeadResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `The route does not support the &#x60;X-Tenant-Id&#x60; operator scope (it acts on the
caller&#x27;s own tenant only) and the header selected a different tenant
(&#x60;tenant_scope_not_supported&#x60;, ADR 0039).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Lead already sold OR credit-row concurrency conflict`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/persons',
		alias: 'getApiv1platformpersons',
		description: `Requires &#x60;platform.users.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'email',
				type: 'Query',
				schema: z.string().email()
			}
		],
		response: PersonDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/persons/:personId',
		alias: 'getApiv1platformpersonsPersonId',
		description: `Requires &#x60;platform.users.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'personId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: PersonDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;person_not_found&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/persons/:personId/global-suspend',
		alias: 'postApiv1platformpersonsPersonIdglobalSuspend',
		description: `Reason is mandatory per data-retention.md audit canon.

Requires &#x60;platform.users.manage&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
An operator cannot change their own Person: the caller&#x27;s own &#x60;personId&#x60; is refused with 403 &#x60;self_modification_forbidden&#x60; (super users exempt).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;person_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'personId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: PersonDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;last_owner_protected&#x60; — the person is the only active owner of a tenant; nothing was changed. &#x60;person_memberships_changing&#x60; — the person&#x27;s memberships kept changing while the change was checked (a reactivation raced it); nothing was changed, retry`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/persons/:personId/lift-global-suspension',
		alias: 'postApiv1platformpersonsPersonIdliftGlobalSuspension',
		description: `Requires &#x60;platform.users.manage&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
An operator cannot change their own Person: the caller&#x27;s own &#x60;personId&#x60; is refused with 403 &#x60;self_modification_forbidden&#x60; (super users exempt).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'personId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: PersonDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/persons/:personId/memberships',
		alias: 'getApiv1platformpersonsPersonIdmemberships',
		description: `Requires &#x60;platform.users.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'personId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: ListPersonMembershipsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/platform/persons/:personId/profile',
		alias: 'patchApiv1platformpersonsPersonIdprofile',
		description: `Updates Person.FirstName / Person.LastName — distinct from the
per-Tenant designation/department/status_message which move via
PATCH /api/v1/users/{userId}/profile.

Requires &#x60;platform.users.manage&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
An operator cannot change their own Person: the caller&#x27;s own &#x60;personId&#x60; is refused with 403 &#x60;self_modification_forbidden&#x60; (super users exempt).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;person_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;first_name&#x60;, &#x60;last_name&#x60;, and nothing is written. A full-replace body that re-sends a stored value UNCHANGED is accepted (a value stored before the rule existed never blocks an untouched save); only a changed value is checked.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdatePersonProfileRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'personId',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: PersonDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/stats',
		alias: 'getApiv1platformstats',
		description: `Requires &#x60;platform.tenants.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'delta_window',
				type: 'Query',
				schema: z.enum(['', '24h', '7d', '30d']).optional().default('')
			}
		],
		response: PlatformStatsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/tenants',
		alias: 'getApiv1platformtenants',
		description: `Requires &#x60;platform.tenants.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.

A keyset page (ADR 0038), newest first on &#x60;(created_at, id)&#x60; DESC. The platform company itself rides on
top of the FIRST page (it does not count toward &#x60;page_size&#x60;, and is on no other page) when it matches the
filters. &#x60;status&#x60; keeps one lifecycle status; &#x60;q&#x60; keeps the companies whose slug, legal name or display
name contains it (case-insensitive, served by the trigram index: the table is not behind row-level
security). &#x60;status_counts&#x60; ride the first page only and are the whole platform&#x27;s per status, whatever
the filters are (the status chips).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['active', 'suspended', 'pending']).optional()
			},
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			}
		],
		response: ListAllTenantsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_status_filter&#x60;, &#x60;invalid_cursor&#x60; (also a cursor that decodes but was not issued by this API), &#x60;invalid_page_size&#x60; (not a positive integer), &#x60;search_query_too_short&#x60;, &#x60;search_query_too_long&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts',
		alias: 'postApiv1platformunverifiedContacts',
		description: `Lead Agent registers a new prospect for verification.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateUnverifiedContactRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: z.object({ contact_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/platform/unverified-contacts',
		alias: 'getApiv1platformunverifiedContacts',
		description: `Cursor-paginated list of contacts. Optional &#x60;status&#x60; filter.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['new', 'in_call', 'verified', 'rejected', 'busy']).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			}
		],
		response: ListUnverifiedContactsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/calls',
		alias: 'postApiv1platformunverifiedContactsIdcalls',
		description: `Records one call attempt against the contact. When &#x60;outcome&#x3D;busy&#x60;,
callback window fields are required; otherwise they MUST be omitted.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: LogVerificationCallRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'id',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: z.object({ call_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/reject',
		alias: 'postApiv1platformunverifiedContactsIdreject',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'id',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: z.void(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/verify',
		alias: 'postApiv1platformunverifiedContactsIdverify',
		description: `Refuses with 409 (&#x60;contact_already_terminal&#x60;) when the contact
is already in a terminal state (Verified or Rejected) — the
handler will NOT emit a duplicate &#x60;LeadVerifiedV1&#x60; /
fabricate a phantom PlatformLead. Per ADR 0059 review-pass
H11.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'id',
				type: 'Path',
				schema: z.string().uuid()
			}
		],
		response: z.object({ platform_lead_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Contact already in a terminal state (Verified or Rejected)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Field-level validation failure (RFC 9457 with &#x60;errors&#x60; map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/bills',
		alias: 'postApiv1purchasebills',
		description: `Covers received, not yet billed lines of one supplier&#x27;s receipts (three-way match: 409
&#x60;over_billed&#x60; above what was received). The GST is CGST + SGST within the company&#x27;s state and
IGST between states, per line, rounded half up. A rate more than 2% off the order&#x27;s holds the bill
(&#x60;review: needs_review&#x60;) until a manager accepts it. The same supplier invoice cannot be entered
twice in a fiscal year (409 &#x60;duplicate_bill&#x60;). The due date is the bill date plus the supplier&#x27;s
terms, capped at 45 days for a micro or small supplier (MSMED Act s.15). Gate &#x60;purchase.bills.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseBillRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;duplicate_bill&#x60;, &#x60;over_billed&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_bill&#x60;, &#x60;invoice_total_mismatch&#x60; (carries &#x60;invoice_total_paise&#x60;, &#x60;computed_total_paise&#x60; and the company&#x27;s &#x60;tolerance_paise&#x60;), &#x60;invalid_goods_receipt&#x60;, &#x60;supplier_inactive&#x60;, &#x60;supplier_mismatch&#x60;, &#x60;company_gstin_missing&#x60; (record the company GSTIN; the code the sales side answers too)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/bills',
		alias: 'getApiv1purchasebills',
		description: `Newest first (keyset). Gate &#x60;purchase.bills.read&#x60;. &#x60;q&#x60; is a bill number (&#x60;PB-0012&#x60;) or the start of the supplier&#x27;s name.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseBillPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/bills/:billId',
		alias: 'getApiv1purchasebillsBillId',
		description: `Gate &#x60;purchase.bills.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'billId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseBill,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/bills/:billId/variance-acceptances',
		alias: 'postApiv1purchasebillsBillIdvarianceAcceptances',
		description: `Releases a bill held as &#x60;needs_review&#x60;; a held bill takes no payment. Maker-checker: gate
&#x60;purchase.bills.accept_variance&#x60; (seeded to managers only), and the member who entered the bill is
refused 403 &#x60;own_bill&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'billId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseBill,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;no_variance_to_accept&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes',
		alias: 'postApiv1purchasedebitNotes',
		description: `Reasons: &#x60;expired&#x60; and &#x60;damaged&#x60; send quarantined units back to the maker through Inventory&#x27;s
&#x60;return_to_maker&#x60; (every line names &#x60;product_id&#x60; and &#x60;batch_id&#x60;; 409 &#x60;not_quarantined&#x60; when fewer
units are set apart); &#x60;short&#x60; and &#x60;rate_difference&#x60; have no stock lines. With &#x60;bill_id&#x60; the value
comes off the bill&#x27;s outstanding amount (409 &#x60;exceeds_outstanding&#x60;). Gate &#x60;purchase.bills.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseDebitNoteRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;not_quarantined&#x60;, &#x60;exceeds_outstanding&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_debit_note&#x60;, &#x60;supplier_mismatch&#x60;, &#x60;batch_not_from_supplier&#x60;, &#x60;item_mismatch&#x60;, &#x60;bill_line_required&#x60;, &#x60;company_gstin_missing&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/debit-notes',
		alias: 'getApiv1purchasedebitNotes',
		description: `Newest first (keyset). Gate &#x60;purchase.bills.read&#x60;. &#x60;q&#x60; is a debit-note number (&#x60;DN-0012&#x60;) or the start of the supplier&#x27;s name.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseDebitNotePage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/debit-notes/:noteId',
		alias: 'getApiv1purchasedebitNotesNoteId',
		description: `Gate &#x60;purchase.bills.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'noteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseDebitNote,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/:noteId/credit-notes',
		alias: 'postApiv1purchasedebitNotesNoteIdcreditNotes',
		description: `The ITC reversal follows the supplier&#x27;s own GST credit note. Gate &#x60;purchase.bills.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ supplier_credit_ref: z.string().max(100) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'noteId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseDebitNote,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_debit_note&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts',
		alias: 'postApiv1purchasegoodsReceipts',
		description: `ONE tenant transaction: the order&#x27;s received quantities move (the over-receipt guard), each
medicine line goes into Inventory (the batch &#x60;(product, batch_number)&#x60; is found or created;
accepted plus free units come in as one inbound movement carrying the GRN number, costed at the
landed rate &#x60;rate x qty / (qty + free)&#x60;), packing material goes into the material ledger. Rejected
units never enter stock. Without &#x60;purchase_order_id&#x60; the caller also needs
&#x60;purchase.receipts.direct&#x60; (403 &#x60;direct_receipt_not_allowed&#x60;). Both the purchase team and the
godown hold &#x60;purchase.receipts.manage&#x60;. Non-fatal &#x60;warnings&#x60;: &#x60;past_sellable_cutoff&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseGoodsReceiptRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;po_not_receivable&#x60;, &#x60;over_receipt&#x60; (accepted units above the order plus the company&#x27;s &#x60;purchase.over_receipt_bps&#x60; allowance, default 0, or free units above the scheme), &#x60;batch_mismatch&#x60; (the batch exists with another expiry or MRP), &#x60;batch_expired&#x60;, &#x60;batch_conflict&#x60; (another receipt created the same new batch at the same moment: post again), &#x60;insufficient_material_stock&#x60;, &#x60;duplicate_receipt&#x60; (this challan&#x27;s line is already booked; &#x60;existing_number&#x60; names the receipt)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_goods_receipt&#x60;, &#x60;invalid_batch&#x60; (a manufacture date after today, a bad batch spec), &#x60;licence_required&#x60;, &#x60;supplier_inactive&#x60;, &#x60;supplier_mismatch&#x60;, &#x60;item_mismatch&#x60;, &#x60;product_not_found&#x60;, &#x60;product_inactive&#x60;, &#x60;material_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/goods-receipts',
		alias: 'getApiv1purchasegoodsReceipts',
		description: `Newest first (keyset). &#x60;to_bill&#x3D;true&#x60; lists the receipts a bill has not fully taken. Gate &#x60;purchase.orders.read&#x60;. &#x60;q&#x60; is a receipt number (&#x60;GRN-0012&#x60;) or the start of the supplier&#x27;s name.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'to_bill',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseGoodsReceiptPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/goods-receipts/:receiptId',
		alias: 'getApiv1purchasegoodsReceiptsReceiptId',
		description: `Gate &#x60;purchase.orders.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'receiptId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseGoodsReceipt,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/job-work-balances',
		alias: 'getApiv1purchasejobWorkBalances',
		description: `Sent, returned, consumed and the balance over the open challans. Gate &#x60;purchase.jobwork.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'job_worker_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseBalances,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans',
		alias: 'postApiv1purchasejobWorkChallans',
		description: `Material out: each line leaves stock (never below zero) and the challan keeps the balance with the
job worker. Inputs are due back within one year (CGST Act s.143; &#x60;return_due_on&#x60;). Gate
&#x60;purchase.jobwork.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseChallanRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;insufficient_material_stock&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_job_work&#x60;, &#x60;supplier_inactive&#x60;, &#x60;material_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/job-work-challans',
		alias: 'getApiv1purchasejobWorkChallans',
		description: `Newest first (keyset). &#x60;open&#x3D;true&#x60; lists the challans that still have material with the job worker. Gate &#x60;purchase.jobwork.read&#x60;. &#x60;q&#x60; is a challan number (&#x60;JW-0012&#x60;) or the start of the job worker&#x27;s name.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'open',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'job_worker_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseChallanPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/job-work-challans/:challanId',
		alias: 'getApiv1purchasejobWorkChallansChallanId',
		description: `Gate &#x60;purchase.jobwork.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'challanId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseChallan,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans/:challanId/receipts',
		alias: 'postApiv1purchasejobWorkChallansChallanIdreceipts',
		description: `Each line takes part of its balance back as returned material (it goes back into stock) or books
it as consumed in the manufacture; finished goods back are noted (&#x60;fg_description&#x60;, &#x60;fg_qty&#x60;, and the
&#x60;grn_id&#x60; of the receipt that took them in). The challan closes when every balance is zero. Gate
&#x60;purchase.jobwork.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseChallanReceiptRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'challanId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseChallan,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;job_work_closed&#x60;, &#x60;over_received&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_job_work&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/job-work-returns',
		alias: 'getApiv1purchasejobWorkReturns',
		description: `Table 4 (goods sent to job workers, with the type of goods and the rate of each tax head) and table
5A (goods received back, with the job worker&#x27;s challan and date, the nature of the job work and the
losses) for &#x60;from&#x60; to &#x60;to&#x60; (at most 366 days, at most 10,000 rows a table, else 422
&#x60;period_too_large&#x60;). JSON keeps paise and ISO dates. With &#x60;format&#x3D;csv&#x60; and &#x60;table&#x3D;4&#x60; or &#x60;table&#x3D;5A&#x60;
one table is written per file in the offline tool&#x27;s columns: rupees with two decimals, dd-mm-yyyy
dates, the state only for an unregistered job worker, every text cell neutralised against formula
injection. Tables 5B and 5C are out of scope. Filing stays outside LeadKart. Gate &#x60;purchase.jobwork.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'from',
				type: 'Query',
				schema: z.string()
			},
			{
				name: 'to',
				type: 'Query',
				schema: z.string()
			},
			{
				name: 'format',
				type: 'Query',
				schema: z.enum(['json', 'csv']).optional().default('json')
			},
			{
				name: 'table',
				type: 'Query',
				schema: z.enum(['4', '5A']).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseItc04,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials',
		alias: 'postApiv1purchasematerials',
		description: `Packing material is stock by quantity, with no batch. Gate &#x60;purchase.materials.manage&#x60;. 409 &#x60;material_name_taken&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseMaterialRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;material_name_taken&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_material&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/materials',
		alias: 'getApiv1purchasematerials',
		description: `Newest first (keyset). Gate &#x60;purchase.materials.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'active',
				type: 'Query',
				schema: z.enum(['active', 'inactive']).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterialPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/materials/:materialId',
		alias: 'getApiv1purchasematerialsMaterialId',
		description: `Gate &#x60;purchase.materials.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterial,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/purchase/materials/:materialId',
		alias: 'patchApiv1purchasematerialsMaterialId',
		description: `Only the fields sent change. Gate &#x60;purchase.materials.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseMaterialRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterial,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;material_name_taken&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_material&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/adjustments',
		alias: 'postApiv1purchasematerialsMaterialIdadjustments',
		description: `An opening balance or a physical count; the ledger keeps the row. The quantity never goes below zero (409 &#x60;insufficient_material_stock&#x60;). Gate &#x60;purchase.materials.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseMaterialAdjustRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterial,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;insufficient_material_stock&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_material&#x60;, &#x60;material_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/deactivate',
		alias: 'postApiv1purchasematerialsMaterialIddeactivate',
		description: `Gate &#x60;purchase.materials.manage&#x60;. 409 &#x60;material_already_inactive&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterial,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;material_already_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/materials/:materialId/movements',
		alias: 'getApiv1purchasematerialsMaterialIdmovements',
		description: `Newest first (keyset on &#x60;(occurred_at, id)&#x60; DESC). Gate &#x60;purchase.materials.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMovementPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/reactivate',
		alias: 'postApiv1purchasematerialsMaterialIdreactivate',
		description: `Gate &#x60;purchase.materials.manage&#x60;. 409 &#x60;material_already_active&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'materialId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterial,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;material_already_active&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/materials/options',
		alias: 'getApiv1purchasematerialsoptions',
		description: `Every material by name, active first, at most 500. Gate &#x60;purchase.materials.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseMaterialOptions,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/orders',
		alias: 'postApiv1purchaseorders',
		description: `Lines are medicines (&#x60;kind: product&#x60;, an Inventory product) or packing material
(&#x60;kind: material&#x60;); the description, HSN and GST rate are stamped from the master. Free
(scheme) units cost nothing. Gate &#x60;purchase.orders.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseOrderRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_purchase_order&#x60;, &#x60;supplier_inactive&#x60;, &#x60;product_not_found&#x60;, &#x60;product_inactive&#x60;, &#x60;material_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/orders',
		alias: 'getApiv1purchaseorders',
		description: `Newest first (keyset). &#x60;view&#x3D;awaiting&#x60; (or &#x60;open&#x60;) lists the orders placed or part received. Gate &#x60;purchase.orders.read&#x60;. &#x60;q&#x60; is an order number (&#x60;PO-0012&#x60;, &#x60;po12&#x60;, &#x60;12&#x60;) or the start of the supplier&#x27;s name.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'view',
				type: 'Query',
				schema: z
					.enum([
						'open',
						'awaiting',
						'draft',
						'placed',
						'part_received',
						'received',
						'short_closed',
						'cancelled'
					])
					.optional()
			},
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrderPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/orders/:orderId',
		alias: 'getApiv1purchaseordersOrderId',
		description: `Gate &#x60;purchase.orders.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrder,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/purchase/orders/:orderId',
		alias: 'patchApiv1purchaseordersOrderId',
		description: `The draft is replaced whole. A placed order is a commitment to the supplier and is not edited (409 &#x60;invalid_state_transition&#x60;). Gate &#x60;purchase.orders.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseOrderRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrder,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_purchase_order&#x60;, &#x60;supplier_inactive&#x60;, &#x60;product_not_found&#x60;, &#x60;product_inactive&#x60;, &#x60;material_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/orders/:orderId/cancel',
		alias: 'postApiv1purchaseordersOrderIdcancel',
		description: `A reason is required. After a receipt the order is short-closed instead. Gate &#x60;purchase.orders.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().max(500) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrder,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_purchase_order&#x60; (a reason is required)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/orders/:orderId/placements',
		alias: 'postApiv1purchaseordersOrderIdplacements',
		description: `Sends the draft to the supplier. There is no approval step (owner decision 2026-11-30). Gate &#x60;purchase.orders.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrder,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;supplier_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/orders/:orderId/short-closures',
		alias: 'postApiv1purchaseordersOrderIdshortClosures',
		description: `Ends an order that will not be filled in full. A reason is required. Gate &#x60;purchase.orders.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().max(500) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'orderId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseOrder,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;invalid_state_transition&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_purchase_order&#x60; (a reason is required)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/payables',
		alias: 'getApiv1purchasepayables',
		description: `The open bills, earliest due first (keyset on &#x60;(due_on, id)&#x60;). &#x60;bucket&#x60; narrows to an ageing
bucket by days past due at &#x60;as_of&#x60; (default today in IST): &#x60;not_due&#x60;, &#x60;1_15&#x60;, &#x60;16_30&#x60;, &#x60;31_60&#x60;,
&#x60;over_60&#x60;. Red means overdue only. Gate &#x60;purchase.payments.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'bucket',
				type: 'Query',
				schema: z.enum(['not_due', '1_15', '16_30', '31_60', 'over_60']).optional()
			},
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'as_of',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchasePayablePage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/payables/ageing-buckets',
		alias: 'getApiv1purchasepayablesageingBuckets',
		description: `Not yet due, 1-15, 16-30, 31-60, over 60, and what falls due in the next 7 days. Gate &#x60;purchase.payments.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'as_of',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseAgeing,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/payments',
		alias: 'postApiv1purchasepayments',
		description: `Allocated bill by bill; what is not allocated stays on account (an advance). Each allocation is
checked against the bill&#x27;s outstanding amount under the bill&#x27;s lock (409 &#x60;exceeds_outstanding&#x60;),
and a bill held for a rate variance takes none (409 &#x60;bill_needs_review&#x60;). Cash above 10,000 rupees
to one supplier in a day answers a &#x60;cash_over_limit&#x60; warning, never a refusal (Income Tax Act
s.40A(3)). A supplier switched off can still be paid. Gate &#x60;purchase.payments.record&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchasePaymentRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;exceeds_outstanding&#x60;, &#x60;bill_needs_review&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_payment&#x60;, &#x60;supplier_mismatch&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/payments',
		alias: 'getApiv1purchasepayments',
		description: `Newest first (keyset). Gate &#x60;purchase.payments.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'supplier_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchasePaymentPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/payments/:paymentId',
		alias: 'getApiv1purchasepaymentsPaymentId',
		description: `Gate &#x60;purchase.payments.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'paymentId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchasePayment,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/payments/:paymentId/allocations',
		alias: 'postApiv1purchasepaymentsPaymentIdallocations',
		description: `Sets money the payment holds on account against bills of its supplier (Tally&#x27;s Agst Ref from On
Account). One transaction: the payment is locked first (the sum is at most &#x60;on_account_paise&#x60;,
else 409 &#x60;exceeds_on_account&#x60;), then each bill in id order (at most what it owes, else 409
&#x60;exceeds_outstanding&#x60;; a held bill takes none, 409 &#x60;bill_needs_review&#x60;). Gate
&#x60;purchase.payments.record&#x60;; answers the payment to a holder of &#x60;purchase.payments.read&#x60; (ADR 0074).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: postApiv1purchasepaymentsPaymentIdallocations_Body
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'paymentId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchasePayment,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;exceeds_on_account&#x60;, &#x60;exceeds_outstanding&#x60;, &#x60;bill_needs_review&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_payment&#x60;, &#x60;supplier_mismatch&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/reorder-suggestions',
		alias: 'getApiv1purchasereorderSuggestions',
		description: `Products under their reorder level counting sellable stock (the Inventory low-stock rule) and
packing material at or under its reorder level, less what is on order and not yet received, with
the quantity that takes each back to its level and its last supplier, rate and date. The lowest
stock first, at most 100 of each kind. Gate &#x60;purchase.orders.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'as_of',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z
			.object({
				items: z.array(
					z
						.object({
							kind: z.enum(['product', 'material']),
							item_id: z.string().uuid(),
							name: z.string(),
							on_hand: z.number().int(),
							reorder_level: z.number().int(),
							on_order: z.number().int(),
							suggested_qty: z.number().int(),
							last_supplier_id: z.string().uuid().optional(),
							last_supplier_name: z.string().optional(),
							last_rate_paise: z.number().int().optional(),
							last_received_on: z.string().optional()
						})
						.passthrough()
				)
			})
			.passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/summary',
		alias: 'getApiv1purchasesummary',
		description: `What waits to be received, billed and paid: the orders awaiting goods (late, due today), the
receipts to bill, the bills held for a variance, the materials at or under their reorder level, the
payables ageing and the first orders and bills to act on. It is also the data the Home facts of the
owner, the office and accounts are built from. Any purchase read permission.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'as_of',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSummary,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers',
		alias: 'postApiv1purchasesuppliers',
		description: `A contract manufacturer, a packing-material maker or anyone else the company buys from.
A &#x60;manufacturer&#x60; needs its drug licence and manufacturing licence (&#x60;licence_required&#x60;); they
are stamped on every batch it supplies. The GSTIN fixes the state and the PAN; without one a
&#x60;state_code&#x60; is required. One live GSTIN per company (409 &#x60;gstin_taken&#x60;). Gate
&#x60;purchase.suppliers.manage&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseSupplierRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseCreatedResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;gstin_taken&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_supplier&#x60;, &#x60;licence_required&#x60;, or a &#x60;&lt;field&gt;_too_long&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers',
		alias: 'getApiv1purchasesuppliers',
		description: `Newest first, keyset on &#x60;(created_at, id)&#x60; DESC. Gate &#x60;purchase.suppliers.read&#x60;. &#x60;q&#x60; keeps the suppliers whose name starts with it.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			},
			{
				name: 'active',
				type: 'Query',
				schema: z.enum(['active', 'inactive']).optional()
			},
			{
				name: 'kind',
				type: 'Query',
				schema: z.enum(['manufacturer', 'packing', 'other']).optional()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplierPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers/:supplierId',
		alias: 'getApiv1purchasesuppliersSupplierId',
		description: `Gate &#x60;purchase.suppliers.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'supplierId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplier,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/purchase/suppliers/:supplierId',
		alias: 'patchApiv1purchasesuppliersSupplierId',
		description: `Only the fields sent change; the whole result is validated again. Gate &#x60;purchase.suppliers.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: PurchaseSupplierRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'supplierId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplier,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;gstin_taken&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;invalid_supplier&#x60;, &#x60;licence_required&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers/:supplierId/deactivate',
		alias: 'postApiv1purchasesuppliersSupplierIddeactivate',
		description: `An inactive supplier takes no new order, receipt or bill; its history stays (ADR 0073). Gate &#x60;purchase.suppliers.manage&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'supplierId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplier,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;supplier_already_inactive&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers/:supplierId/ledger-entries',
		alias: 'getApiv1purchasesuppliersSupplierIdledgerEntries',
		description: `Its bills (credit), payments and debit notes (debit), newest first (keyset). Gate &#x60;purchase.suppliers.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'supplierId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseLedgerPage,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers/:supplierId/reactivate',
		alias: 'postApiv1purchasesuppliersSupplierIdreactivate',
		description: `Gate &#x60;purchase.suppliers.manage&#x60;. 409 &#x60;gstin_taken&#x60; when another live supplier now holds its GSTIN.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'supplierId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplier,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;supplier_already_active&#x60;, &#x60;gstin_taken&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers/options',
		alias: 'getApiv1purchasesuppliersoptions',
		description: `Every supplier by name, active first, at most 500. Gate &#x60;purchase.suppliers.read&#x60;.`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: PurchaseSupplierOptions,
		errors: [
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/roles',
		alias: 'getApiv1roles',
		description: `Requires &#x60;identity.roles.view&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
&#x60;?status&#x3D;active|inactive|all&#x60; (default &#x60;active&#x60;) picks the listing; roles are never deleted (ADR 0073),
so an inactive role is listed with &#x60;?status&#x3D;inactive&#x60;. &#x60;status_counts&#x60; carries the company&#x27;s roles per
status, whatever &#x60;status&#x60; is. Anything else is 400 &#x60;invalid_status_filter&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['active', 'inactive', 'all']).optional().default('active')
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListRolesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_status_filter&#x60; - &#x60;status&#x60; is not active, inactive or all`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/roles',
		alias: 'postApiv1roles',
		description: `Requires &#x60;identity.roles.create&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;role_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;name&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateRoleRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `An ACTIVE role of this tenant already has this name (&#x60;role_name_taken&#x60;); a deleted (inactive) role frees its name (ADR 0073 addendum)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;role_invalid&#x60; (name length, &#x60;hierarchy_level&#x60; outside 1-99) or &#x60;role_parent_not_eligible&#x60;
(the parent is missing, deleted, or not strictly more senior than the new role&#x27;s level).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/roles/:roleId',
		alias: 'getApiv1rolesRoleId',
		description: `Requires &#x60;identity.roles.view&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_role_id&#x60; — the path id is not a role id`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;role_not_found&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/roles/:roleId',
		alias: 'patchApiv1rolesRoleId',
		description: `At least one of &#x60;name&#x60; and &#x60;hierarchy_level&#x60; is required: a body that carries neither (&#x60;{}&#x60;, &#x60;null&#x60;) is
&#x60;400 invalid_body&#x60;. An empty &#x60;name&#x60; skips rename; omitting &#x60;hierarchy_level&#x60; (or sending &#x60;null&#x60;) skips
re-level — using a pointer field instead of a -1 sentinel keeps the wire shape clean.
Changing what a role confers, re-levelling it or deleting it is acting on every member who holds it, active or
not: the caller must strictly outrank each holder (owners may act on owners) and must not hold the role
themself, except an owner, who may edit a custom role they hold (&#x60;insufficient_rank&#x60;,
&#x60;self_modification_forbidden&#x60;); a rename acts on nobody. Every active holder&#x27;s
session ends the way an authority change on the member does: their old token answers 401 &#x60;stale_token&#x60;, the
refresh succeeds with the new permissions and rank.
A re-level is refused with 422 &#x60;role_level_breaks_reporting&#x60; only when it would NEWLY break a reporting line: an
active holder that is strictly junior to their (active) manager would no longer be, or a direct report that is
strictly junior to a holder would no longer be. Lines that are already broken, and inactive managers or
reports, do not block it.
Requires &#x60;identity.roles.update&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;role_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;name&#x60;, and nothing is written. A full-replace body that re-sends a stored value UNCHANGED is accepted (a value stored before the rule existed never blocks an untouched save); only a changed value is checked.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateRoleRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_name_taken&#x60;, or &#x60;role_system_default&#x60; (a system-default role, Company Owner among them, cannot be
renamed or re-levelled by anyone, super users included).
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;validation_failed&#x60; / &#x60;role_invalid&#x60;, or &#x60;role_level_breaks_reporting&#x60; (the new level would newly break a reporting
line of an active holder: no longer strictly junior to their manager, or a direct report no longer strictly
junior to the holder; lines already broken do not count).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/roles/:roleId/deactivate',
		alias: 'postApiv1rolesRoleIddeactivate',
		description: `Requires &#x60;identity.roles.manage&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum). A role is never deleted (ADR 0073): it goes inactive.
The decision is exactly what deleting a role used to ask. The caller must hold every permission the role carries (deactivating removes them from every holder) and must be allowed to act on every holder, active or not (answered before &#x60;role_in_use&#x60;). A role still held by ANY member, active or inactive, is refused with 409 &#x60;role_in_use&#x60; (a role is deleted only once nobody holds it, owner ruling 2026-11-25): the body carries &#x60;holders&#x60; (every holder), &#x60;holder_names&#x60; (display names of up to 5 of them) and &#x60;errors.active_holders&#x60; (how many are active). A system-default role is 409 &#x60;role_system_default&#x60;.
An inactive role confers nothing (no permission, no rank), takes no new holder (&#x60;role_inactive&#x60; on assign), cannot be edited or be a parent, and is hidden from the default list. The assignments of its INACTIVE holders are kept (nothing is deleted); a holder reactivated while the role is inactive receives nothing from it. Idempotent: an inactive role answers 200. Answers the updated role.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_in_use&#x60; (any member, active or inactive, holds the role; &#x60;holders&#x60;, &#x60;holder_names&#x60;) or &#x60;role_system_default&#x60; (system-default roles cannot be made inactive)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/roles/:roleId/parent',
		alias: 'patchApiv1rolesRoleIdparent',
		description: `ADR 0058 (Wave 9.4, supersedes ADR 0054) — single-parent
organizational hierarchy backed by a dedicated
&#x60;identity.role_hierarchy_edges&#x60; aggregate. Permission
resolution stays flat per role; the hierarchy is consumed by
approval workflows + reporting.

The &#x60;parent_role_id&#x60; key is REQUIRED (a body without it is 400
&#x60;invalid_body&#x60;): pass &#x60;{&quot;parent_role_id&quot;: null}&#x60; (or an empty string) to
clear the parent (role becomes a root). Pass a UUID referencing
a role in the SAME tenant to set / re-point the parent.

Cycle prevention + cross-tenant safety are declarative at the
DB layer (composite FK + cycle trigger). Surfaces as 422
&#x60;role_hierarchy_cycle&#x60; / &#x60;role_hierarchy_cross_tenant&#x60;, 400
&#x60;role_hierarchy_self_reference&#x60;, 409
&#x60;role_hierarchy_edge_already_exists&#x60;.

Optional &#x60;reason&#x60; (10-1024 chars) is recorded onto the new
edge OR the cleared edge for audit.
Requires &#x60;identity.roles.update&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;role_hierarchy_invalid_reason&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetRoleParentRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_system_default&#x60; (a system-default role&#x27;s parent cannot change), or role already has an active parent edge (single-parent
invariant: at most one active edge per child). Caller
should reload to discover the existing edge before
retrying.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;role_parent_not_eligible&#x60; (the parent is missing, deleted, in another tenant, or not strictly more
senior than the child), or a cycle / cross-tenant refusal.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/roles/:roleId/permissions',
		alias: 'putApiv1rolesRoleIdpermissions',
		description: `The &#x60;permissions&#x60; key is REQUIRED and may not be &#x60;null&#x60;: &#x60;{}&#x60; and &#x60;{&quot;permissions&quot;: null}&#x60; are 400
&#x60;invalid_body&#x60;; an explicit &#x60;[]&#x60; clears the role. Changing the set requires the caller to hold every
permission added AND every permission removed.
Permission names MUST match the closed
&#x60;permission.IdentityPermissions&#x60; catalogue; unknown names surface
as 422 (&#x60;permission_unknown&#x60;).
Requires &#x60;identity.roles.update&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum). Conferring a permission the caller does not hold is rejected with &#x60;grant_exceeds_authority&#x60;. &#x60;identity.roles.create&#x60;, &#x60;identity.roles.update&#x60; and &#x60;identity.roles.manage&#x60; exist only in the platform tenant: nobody may put them on a company role or member (&#x60;grant_exceeds_authority&#x60;; that includes putting one on a company member&#x27;s revoked list), while removing one from a company role or member is never refused by the grant ceiling (that includes taking a stale one off the revoked list). Inside the platform tenant removing one still needs the caller to hold it.
Changing what a role confers, re-levelling it or deleting it is acting on every ACTIVE member who holds it: the
caller must strictly outrank each active holder (owners may act on owners) and must not hold the role
themself (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); a rename acts on nobody. Every active holder&#x27;s
session ends the way an authority change on the member does: their old token answers 401 &#x60;stale_token&#x60;, the
refresh succeeds with the new permissions and rank.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ReplaceRolePermissionsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_system_default&#x60; (system-default roles, Company Owner among them, cannot be changed by anyone)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/roles/:roleId/permissions/grant',
		alias: 'postApiv1rolesRoleIdpermissionsgrant',
		description: `Requires &#x60;identity.roles.update&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum). Conferring a permission the caller does not hold is rejected with &#x60;grant_exceeds_authority&#x60;. &#x60;identity.roles.create&#x60;, &#x60;identity.roles.update&#x60; and &#x60;identity.roles.manage&#x60; exist only in the platform tenant: nobody may put them on a company role or member (&#x60;grant_exceeds_authority&#x60;; that includes putting one on a company member&#x27;s revoked list), while removing one from a company role or member is never refused by the grant ceiling (that includes taking a stale one off the revoked list). Inside the platform tenant removing one still needs the caller to hold it.
Changing what a role confers, re-levelling it or deleting it is acting on every ACTIVE member who holds it: the
caller must strictly outrank each active holder (owners may act on owners) and must not hold the role
themself (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); a rename acts on nobody. Every active holder&#x27;s
session ends the way an authority change on the member does: their old token answers 401 &#x60;stale_token&#x60;, the
refresh succeeds with the new permissions and rank.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ permission: z.string() }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_system_default&#x60; (system-default roles cannot be changed by anyone)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/roles/:roleId/permissions/revoke',
		alias: 'postApiv1rolesRoleIdpermissionsrevoke',
		description: `Requires &#x60;identity.roles.update&#x60; (LeadKart PLATFORM authority only: NO company member satisfies it, not &#x60;tenant.admin&#x60;, not the Company Owner, not any explicit grant; it is satisfied by &#x60;platform.roles.manage&#x60; for a platform operator acting on the company, by an impersonation session, and by a LeadKart platform-tenant member who holds it (own tenant); owner ruling 2026-11-25, ADR 0073 addendum).
Changing what a role confers, re-levelling it or deleting it is acting on every ACTIVE member who holds it: the
caller must strictly outrank each active holder (owners may act on owners) and must not hold the role
themself (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); a rename acts on nobody. Every active holder&#x27;s
session ends the way an authority change on the member does: their old token answers 401 &#x60;stale_token&#x60;, the
refresh succeeds with the new permissions and rank.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ permission: z.string() }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_system_default&#x60; (system-default roles cannot be changed by anyone)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/roles/:roleId/reactivate',
		alias: 'postApiv1rolesRoleIdreactivate',
		description: `Requires &#x60;identity.roles.manage&#x60;. Reactivating gives the role&#x27;s permissions back to every holder, so it asks the deactivate authority (the caller holds every permission the role carries and may act on every holder) PLUS a durable hold of each of those permissions: a permission held only until a date cannot be conferred this way (403 &#x60;grant_exceeds_authority&#x60;). The security stamp of every ACTIVE holder rotates (their tokens are refreshed). Idempotent: an active role answers 200. Answers the updated role. If a newer ACTIVE role now has this role&#x27;s name it cannot come back: 409 &#x60;role_name_taken&#x60; (nothing changes).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: RoleDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;role_name_taken&#x60; - an active role already has this name (rename or deactivate that one first); &#x60;role_system_default&#x60; - the role is a system-default role, which is never deactivated or reactivated`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/sales-targets',
		alias: 'getApiv1salesTargets',
		description: `The caller&#x27;s scope as a tree of members, the caller&#x27;s own tree first, then by name: each
member&#x27;s own target over the range, what they achieved, and the roll-up of their subtree
(&#x60;team_target_paise&#x60;, &#x60;team_achieved_paise&#x60;, computed by Go from today&#x27;s reporting tree). The
scope is the caller&#x27;s orders scope (ADR 0075/0076): &#x60;orders.orders.read_all&#x60; is every member
(the Owner and Administrator tier through &#x60;tenant.admin&#x60;, and also the functional dispatch and
accounts roles, which hold &#x60;read_all&#x60; to see every order: they see every rep&#x27;s target too),
&#x60;read_team&#x60; is the caller and everyone under them, otherwise only the caller. &#x60;member&#x3D;me&#x60;
narrows it to the caller alone.

The tree holds the people a target is for: the active members who sell (their roles hold
&#x60;crm.leads.manage&#x60;, or a lead is assigned to them now: the order&#x27;s credit goes to the
customer&#x27;s rep), anyone with a target or sales in the range (a leaver stays while they have
either, so a manager&#x27;s roll-up still adds up), the caller, and the managers above them. A
dispatcher or an accountant with none of those is left out.

&#x60;can_set&#x60; marks the members the caller may set a target for (the two &#x60;PUT&#x60; saves): never
the caller; a holder of &#x60;orders.targets.manage&#x60; sets the members under them in the reporting
tree (reading every order through &#x60;read_all&#x60; widens nothing); &#x60;tenant.admin&#x60; sets every
member they strictly outrank (ADR 0069); platform staff any member.

No &#x60;from&#x60; and &#x60;to&#x60; is the company&#x27;s current business month. &#x60;current_period&#x60; and
&#x60;current_day&#x60; are the company&#x27;s month and day of month at &#x60;as_of&#x60; (its business-day offset),
the clock &quot;this month&quot;, the quarter and the days left run on.

&#x60;achieved_paise&#x60; is what the member sold, credited to the order&#x27;s seller (the customer lead&#x27;s
assignee when the order was created, stored on the order), measured on the company setting
&#x60;targets.basis&#x60;: &#x60;billed&#x60; (the default) is the invoices issued in the range less credit
notes, before tax; &#x60;booked&#x60; is the non-cancelled orders placed. A target is a month; a
range sums its months (&#x60;from&#x60; and &#x60;to&#x60; are inclusive, at most twelve months). &#x60;version&#x60; is
the plan&#x27;s version when the range is one month (the &#x60;expected_version&#x60; of the next save),
0 otherwise or when the member has no plan. &#x60;products&#x60; are the member&#x27;s product lines
(boxes) with the boxes sold.

Gate &#x60;orders.orders.read&#x60;. 400 &#x60;invalid_period&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'from',
				type: 'Query',
				schema: z
					.string()
					.regex(/^\d{4}-(0[1-9]|1[0-2])$/)
					.optional()
			},
			{
				name: 'to',
				type: 'Query',
				schema: z
					.string()
					.regex(/^\d{4}-(0[1-9]|1[0-2])$/)
					.optional()
			},
			{
				name: 'member',
				type: 'Query',
				schema: z.literal('me').optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: SalesTargetsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_period&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/sales-targets',
		alias: 'putApiv1salesTargets',
		description: `The save of &#x60;PUT /sales-targets/{periodId}&#x60; for plans of up to three months (each plan names
its &#x60;period&#x60;), in ONE transaction: every month is saved or none is. Each plan is checked
against its own month&#x27;s version, so a month that changed since it was read is &#x60;409
target_version_conflict&#x60; naming the member and the month, and nothing is written. The rules
of the month save apply to every month (who, the past-month lock and its reason).

Answers &#x60;200&#x60; with the board of the months saved (the first to the last) exactly as
&#x60;GET /sales-targets?from&#x3D;&amp;to&#x3D;&#x60; returns it to this caller (ADR 0074), or &#x60;204&#x60; when the caller
may write but not read it (&#x60;orders.orders.read&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetSalesTargetMonthsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: SalesTargetsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_period&#x60;, &#x60;invalid_membership_id&#x60;, &#x60;invalid_body&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;self_modification_forbidden&#x60; — a plan for the caller&#x27;s own membership; or the tenant scope is read-only`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;member_not_found&#x60; — a member the caller may not set a target for, or not in the company (the body names the &#x60;membership_id&#x60;); nothing is written`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;target_version_conflict&#x60; — a plan changed since it was read; the body names the &#x60;membership_id&#x60;, the &#x60;period&#x60; and its &#x60;current_version&#x60;; nothing is written`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;too_many_periods&#x60; (more than three months), and every refusal of the month save`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/sales-targets/:membershipId/:periodId/history',
		alias: 'getApiv1salesTargetsMembershipIdPeriodIdhistory',
		description: `Every version of the plan, newest first (at most 200): value, product lines, who changed it,
why and when (&#x60;changed_by&#x60; is absent when platform staff made the change). The member must
be inside the caller&#x27;s orders scope, else 404 &#x60;target_not_found&#x60; (as a member with no plan).
Gate &#x60;orders.orders.read&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'membershipId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'periodId',
				type: 'Path',
				schema: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: SalesTargetHistoryResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/sales-targets/:periodId',
		alias: 'putApiv1salesTargetsPeriodId',
		description: `Sets the plans of up to 500 members for one month in one transaction: each plan is a money
value (&#x60;value_paise&#x60;, null clears it, the plan is never deleted) and optionally product lines
(boxes; omitted keeps the stored lines, given replaces them). A plan identical to the stored
one changes nothing and keeps its version. &#x60;expected_version&#x60; is the plan&#x27;s version when the
caller read it (0 for a member with none). Two first saves of the same member-month at once:
one wins, the other is &#x60;409 target_version_conflict&#x60;.

Who (&#x60;can_set&#x60; on the board): never the caller (&#x60;403 self_modification_forbidden&#x60;). A holder of
&#x60;orders.targets.manage&#x60; (seeded on Team Lead, Sales Manager, Senior Manager) sets the members
under them in the reporting tree, at any depth; reading every order (&#x60;read_all&#x60;) widens
nothing. &#x60;tenant.admin&#x60; (the Owner and Administrator tier) sets every member they strictly
outrank (ADR 0069); platform staff any member. Anyone else, a member above or beside the
caller, or a member not in the company: &#x60;404 member_not_found&#x60;, alike.

A past month is locked (&#x60;period_locked&#x60;) unless the caller holds &#x60;tenant.admin&#x60; (or is
platform staff), who then need a &#x60;reason&#x60; (trimmed; spaces are no reason). An inactive member
keeps their plan but gets no new one (&#x60;member_not_eligible&#x60;). A product line must name an
active product (&#x60;product_inactive&#x60; names it in &#x60;product_id&#x60;): a member whose stored lines
include a product deactivated since cannot have their lines sent again until that line is
removed.

Answers &#x60;200&#x60; with the board of that month exactly as &#x60;GET /sales-targets?from&#x3D;&amp;to&#x3D;&#x60; returns
it to this caller (ADR 0074), or &#x60;204&#x60; when the caller may write but not read it
(&#x60;orders.orders.read&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: SetSalesTargetsRequest
			},
			{
				name: 'periodId',
				type: 'Path',
				schema: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: SalesTargetsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_period&#x60;, &#x60;invalid_membership_id&#x60;, &#x60;invalid_body&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;self_modification_forbidden&#x60; — a plan for the caller&#x27;s own membership; or the tenant scope is read-only`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;member_not_found&#x60; — a member the caller may not set a target for, or not in the company (the body names the &#x60;membership_id&#x60;); nothing is written`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;target_version_conflict&#x60; — a plan changed since it was read; the body names the &#x60;membership_id&#x60;, the &#x60;period&#x60; and its &#x60;current_version&#x60;; nothing is written`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;member_not_eligible&#x60; (the body names the &#x60;membership_id&#x60;: inactive with no plan for the month), &#x60;period_locked&#x60;, &#x60;reason_required&#x60;, &#x60;reason_too_long&#x60; (over 500 characters), &#x60;reason_invalid_characters&#x60; (U+0000), &#x60;product_inactive&#x60; (the body names the &#x60;product_id&#x60;), &#x60;too_many_plans&#x60;, &#x60;invalid_target_plan&#x60; (negative value, a line with no positive quantity, a product twice, more than 200 lines, a member twice)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/search',
		alias: 'getApiv1search',
		description: `Requires &#x60;platform.tenants.view&#x60; OR &#x60;platform.users.view&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
Each category needs its own permission: &#x60;persons&#x60; needs &#x60;platform.users.view&#x60;, &#x60;tenants&#x60; needs &#x60;platform.tenants.view&#x60;.
Without &#x60;include&#x60; the response carries the categories the caller is authorised for; naming a
category the caller may not see is 403 &#x60;search_category_forbidden&#x60; (the message names the category).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100)
			},
			{
				name: 'limit',
				type: 'Query',
				schema: z.number().int().gte(1).lte(20).optional().default(5)
			},
			{
				name: 'include',
				type: 'Query',
				schema: z.string().optional().default('persons,tenants')
			}
		],
		response: SearchResponse,
		errors: [
			{
				status: 400,
				description: `Query too short or invalid include list`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Missing both permissions (&#x60;forbidden&#x60;), or an explicitly requested category the caller lacks the permission for (&#x60;search_category_forbidden&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items',
		alias: 'postApiv1tasksworkItems',
		description: `Creates a new manual task in the caller&#x27;s tenant. The caller&#x27;s
membership becomes the AssignedByMembershipID; the request body&#x27;s
&#x60;assigned_to_membership_id&#x60; must reference an active membership in
the same tenant (otherwise 422 &#x60;assignee_inactive&#x60;). Emits
&#x60;tasks.work_item_created.v1&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateWorkItemRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: z.object({ work_item_id: z.string().uuid() }).passthrough(),
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `The tenant selected by &#x60;X-Tenant-Id&#x60; is suspended, so it can be
read and its lifecycle managed but not written otherwise (&#x60;tenant_not_active&#x60;).
Routes that carry the tenant in the path (&#x60;/api/v1/tenants/{tenantId}/...&#x60;) are
exempt: the path is authoritative there, with or without the header.
`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tasks/work-items',
		alias: 'getApiv1tasksworkItems',
		description: `Cursor-paginated list, scoped by permission (ADR 0076 section 2.3). Own (no
scope permission): the tasks assigned to the caller plus the ones the caller assigned
to someone else. &#x60;tasks.work_items.read_team&#x60; adds the caller&#x27;s whole reporting subtree
at any depth, leavers included. &#x60;tasks.work_items.read_all&#x60; (or &#x60;tenant.admin&#x60;,
operator reach) sees the company. A &#x60;?assignee&#x3D;&#x60; outside the caller&#x27;s scope is 403.
A scope that cannot be resolved is 500, never an empty list.

&#x60;lead_id&#x60; keeps the tasks raised for one CRM lead and &#x60;open&#x3D;true&#x60; keeps only the tasks that are
not finished (pending, in progress or overdue). Both only narrow: they never widen what the
caller&#x27;s scope shows (a task on the lead assigned outside the scope stays hidden), and both
are served by an index with the keyset order (&#x60;due_at&#x60;, &#x60;id&#x60;, newest first) unchanged, so a
handover page never receives pages of finished tasks. A &#x60;lead_id&#x60; that is not a UUID or an
&#x60;open&#x60; that is not &#x60;true&#x60; or &#x60;false&#x60; is 400. A &#x60;page_size&#x60; that is not a positive integer is
400 &#x60;invalid_page_size&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'lead_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'open',
				type: 'Query',
				schema: z.boolean().optional()
			},
			{
				name: 'state',
				type: 'Query',
				schema: z.enum(['pending', 'in_progress', 'completed', 'overdue', 'cancelled']).optional()
			},
			{
				name: 'type',
				type: 'Query',
				schema: z
					.enum(['manual', 'callback_reminder', 'reorder_reminder', 'follow_up', 'custom'])
					.optional()
			},
			{
				name: 'priority',
				type: 'Query',
				schema: z.enum(['low', 'medium', 'high', 'urgent']).optional()
			},
			{
				name: 'assignee',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'batch_id',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'due_before',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			},
			{
				name: 'due_after',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListWorkItemsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/:workItemId',
		alias: 'getApiv1tasksworkItemsWorkItemId',
		description: `A work item outside the caller&#x27;s scope (see the list) is 404 &#x60;work_item_not_found&#x60;,
exactly like an unknown id (ADR 0076 V10), and so is every write on it (W1).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: WorkItemDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/:workItemId/assignments',
		alias: 'getApiv1tasksworkItemsWorkItemIdassignments',
		description: `ADR 0076 A1/A2 (the audit read behind &quot;anything that person has done till date should be
audited and visible even after they have left&quot;). Every reassignment of the task, single,
bulk and &quot;the task followed its lead&quot;, is one row, newest first, cursor-paginated
(ADR 0038). Rows carry membership ids only: the previous and the new assignee, the actor,
the reason and, for a bulk transfer, the shared &#x60;batch_id&#x60;. Members who have left stay on
the rows; resolve their names with the member names read, which includes inactive members.
Gate &#x60;tasks.work_items.read&#x60;; the task must be inside the caller&#x27;s scope, else 404
&#x60;work_item_not_found&#x60; exactly like a missing task. A &#x60;page_size&#x60; that is not a positive
integer is 400 &#x60;invalid_page_size&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListWorkItemAssignmentsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/:workItemId/cancel',
		alias: 'postApiv1tasksworkItemsWorkItemIdcancel',
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1).max(1000) }).passthrough()
			},
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: WorkItemDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Cannot cancel a completed task`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Reason missing`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/:workItemId/complete',
		alias: 'postApiv1tasksworkItemsWorkItemIdcomplete',
		requestFormat: 'json',
		parameters: [
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: WorkItemDto,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Cannot complete a cancelled task`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/:workItemId/reassign',
		alias: 'postApiv1tasksworkItemsWorkItemIdreassign',
		description: `Moves the task to a new membership. The caller must hold
&#x60;tasks.work_items.reassign&#x60;, the task must be inside the caller&#x27;s scope (else 404
&#x60;work_item_not_found&#x60;, nothing runs), and the new assignee must be an ACTIVE member
inside the caller&#x27;s scope: the caller or their reporting subtree, or any active member
for a caller who sees the whole company. Anything else (unknown, inactive, outside the
team) is one answer, 422 &#x60;assignee_not_eligible&#x60; (ADR 0076 W5; it replaces 403
&#x60;reassign_forbidden&#x60; and 422 &#x60;assignee_inactive&#x60;).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ReassignWorkItemRequest
			},
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: WorkItemDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Cannot reassign a terminal task`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;assignee_not_eligible&#x60; — the new assignee is unknown, inactive or outside the caller&#x27;s scope (ADR 0076 W5)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/:workItemId/start',
		alias: 'postApiv1tasksworkItemsWorkItemIdstart',
		requestFormat: 'json',
		parameters: [
			{
				name: 'workItemId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: WorkItemDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. As &#x60;TenantScopeForbidden&#x60; (&#x60;forbidden&#x60;, &#x60;tenant_scope_forbidden&#x60;), plus
&#x60;tenant_scope_read_only&#x60;: the request is not a read, &#x60;X-Tenant-Id&#x60; names another
tenant, and this route is not one of the identity writes operators may perform
under scope. Writes to crm, orders, tasks, dispatch and inventory are never
accepted under a foreign &#x60;X-Tenant-Id&#x60;; call them as a member of the tenant.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Work item is in a terminal / overdue state`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/bulk-reassign',
		alias: 'postApiv1tasksworkItemsbulkReassign',
		description: `ADR 0076 L6, the twin of &#x60;POST /crm/leads/bulk-assign&#x60;. Name either &#x60;work_item_ids&#x60;
(up to 500) or &#x60;from_assignee_membership_id&#x60; (every open task that member holds);
never both. Gate &#x60;tasks.work_items.reassign&#x60;. Finished tasks are history and never
move. Each task is its own transaction (a call that stops part-way has moved some tasks
and is safe to repeat; the CRM call is one all-or-nothing transaction) and its
reassignment event and history row carry the call&#x27;s &#x60;batch_id&#x60;; a task the caller cannot
see (or that does not exist) is skipped as &#x60;work_item_not_found&#x60;, a finished one as
&#x60;work_item_terminal&#x60;, and with &#x60;from_assignee_membership_id&#x60; one that left that member since
the selection as &#x60;work_item_moved&#x60; (never pulled back). A task already with the target counts as assigned (the CRM rule),
so a repeat reports the same number. &#x60;remaining&#x60; counts further open tasks of the source
member (capped at 500): call again while it is above zero.

Answers (ADR 0076 W2): 400 malformed body or ids, both or neither selection, over 500
ids; 403 a source member outside the caller&#x27;s scope (&#x60;forbidden&#x60;); 422 &#x60;reason_required&#x60;,
&#x60;reason_too_long&#x60; (over 1000 bytes), &#x60;reason_invalid_characters&#x60; (U+0000),
&#x60;same_assignee&#x60;, or &#x60;assignee_not_eligible&#x60; (the target must be active and inside the
caller&#x27;s scope). The answer is its own envelope (ADR 0074 section 4), not a work item:
200 only, never 204; the count field is &#x60;assigned&#x60;, the same name the CRM call uses.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: BulkReassignWorkItemsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: BulkReassignWorkItemsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;forbidden&#x60; (the source member is outside the caller&#x27;s scope), or &#x60;tenant_scope_read_only&#x60; (see &#x60;TenantScopeReadOnly&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_required&#x60;; &#x60;reason_too_long&#x60;; &#x60;reason_invalid_characters&#x60;; &#x60;same_assignee&#x60;; &#x60;assignee_not_eligible&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/dashboard',
		alias: 'getApiv1tasksworkItemsdashboard',
		description: `Returns the BRD §6.8 dashboard tallies. By default scoped to the
caller&#x27;s own tasks; pass &#x60;?include_team&#x3D;true&#x60; to count the caller&#x27;s scope
(requires &#x60;tasks.work_items.read_team&#x60; or &#x60;tasks.work_items.read_all&#x60;): the
reporting subtree for a team caller, the whole company for an all-scope caller.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'include_team',
				type: 'Query',
				schema: z.boolean().optional().default(false)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: DashboardResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;X-Tenant-Id&#x60; is malformed or supplied more than once (&#x60;invalid_tenant_scope&#x60;), or
differs from the tenant in the URL (&#x60;tenant_scope_conflict&#x60;). Every platform-tenant
member (is_platform with the platform slug anchor, not an impersonation token) can
see it, whether or not they hold scope authority; every other caller has the header
ignored. The same 400 also covers an invalid list filter or cursor on routes that
take them, and a &#x60;page_size&#x60; that is not a positive integer (&#x60;invalid_page_size&#x60;).
`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/handover-summary',
		alias: 'getApiv1tasksworkItemshandoverSummary',
		description: `ADR 0076 section 5.2, the tasks half of the leaver screen (the CRM half is
&#x60;GET /crm/leads/handover-summary&#x60;): how many open tasks (pending, in progress,
overdue) the member holds, so a manager sees what needs a new owner. Gate
&#x60;tasks.work_items.read&#x60;. A member outside the caller&#x27;s scope is 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'assignee',
				type: 'Query',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TasksHandoverSummaryResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 500,
				description: `Server error`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tenants',
		alias: 'getApiv1tenants',
		description: `Canonical slug-lookup per ADR 0052. Returns &#x60;{tenants: [0..1 match]}&#x60;.
Enumeration-safe per ADR 0044 — callers who lack access to the matched
tenant see an empty list, indistinguishable from &quot;no such slug.&quot;

Supersedes &#x60;GET /api/v1/tenants/by-slug/{slug}&#x60; (deprecated; grandfathered
for v0.2 frontend-contract compatibility per ADR 0049).

v0.2 supports &#x60;slug&#x60; only; future filters (&#x60;status&#x60;, &#x60;created_after&#x60;)
land per Stripe listing-endpoint canon.

Requires &#x60;identity.tenants.view&#x60; (held by a tenant admin through &#x60;tenant.admin&#x60;, in the
caller&#x27;s own tenant) or &#x60;platform.tenants.view&#x60;; a caller holding neither is refused with
403 &#x60;forbidden&#x60;. The response carries the tenant&#x27;s full profile.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'slug',
				type: 'Query',
				schema: z.string().min(1).max(64)
			}
		],
		response: ListTenantsResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tenants',
		alias: 'postApiv1tenants',
		description: `Platform operators only (is_platform + slug anchor) — ADR 0068. Tenant
onboarding is operator-led (ADR 0053 &quot;no public sign-up surface&quot;).
Requires &#x60;platform.tenants.create&#x60;.

The company is created &#x60;active&#x60; (the operator&#x27;s registration is the approval; owner
ruling 2026-11-21: only an active company&#x27;s members sign in), so its first admin
signs in at once. &#x60;pending&#x60; is produced by no route today.

The first admin&#x27;s temporary password is checked against the DEFAULT password policy
(the new tenant has no stored policy yet; default: 8 characters minimum with an
upper-case letter, a lower-case letter, a digit and a symbol): &#x60;422 password_policy_violation&#x60; with
&#x60;errors.admin_password&#x60;. A breached or common password (the block list every password
set consults, ADR 0068 D13 addendum: &#x60;Welcome@123&#x60;, &#x60;Pharma@123&#x60;, &#x60;P@ssw0rd1!&#x60;, a run
such as &#x60;Abcdefg1!&#x60;) is &#x60;422 password_breached&#x60;. Nothing is created on either.

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;tenant_invalid (company names) / person_invalid (admin names)&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; (or &#x60;[&quot;required&quot;]&#x60; / &#x60;[&quot;too_long&quot;]&#x60; for a blank or over-long name) for &#x60;legal_name&#x60;, &#x60;display_name&#x60;, &#x60;admin_first_name&#x60;, &#x60;admin_last_name&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: RegisterTenantRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			}
		],
		response: RegisterTenantResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 401,
				description: `Missing or invalid bearer token`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Authenticated but missing the required permission. Every authenticated operation
outside the forced-change allowlist can also answer &#x60;403&#x60; with
&#x60;error: password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;
(see the API description; no &#x60;WWW-Authenticate&#x60;, do not refresh), and an
impersonation token answers &#x60;403 impersonation_not_allowed&#x60; on the routes it may
not reach (platform plane, tenant lifecycle, search, self-service).
`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Email already has an active membership in another tenant`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Invalid input, nothing is written. &#x60;password_policy_violation&#x60; with
&#x60;errors.admin_password&#x60; (rule codes); &#x60;password_breached&#x60; (a breached or common
password). &#x60;tenant_invalid&#x60; (company names) or
&#x60;person_invalid&#x60; (admin names) with &#x60;errors{&lt;field&gt;: [&lt;code&gt;]}&#x60; for &#x60;legal_name&#x60;,
&#x60;display_name&#x60;, &#x60;admin_first_name&#x60;, &#x60;admin_last_name&#x60;; the code is &#x60;required&#x60;
(blank), &#x60;too_long&#x60; (company names over 200 bytes, admin names over 100) or
&#x60;invalid_characters&#x60;. A malformed &#x60;slug&#x60; or &#x60;admin_email&#x60; is a 400
(&#x60;invalid_slug&#x60; / &#x60;invalid_email&#x60;) carrying &#x60;errors{slug: [&quot;invalid_slug&quot;]}&#x60; /
&#x60;errors{admin_email: [&quot;invalid_email&quot;]}&#x60;, not a 422. Never a 500.
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 503,
				description: `Every password-hashing slot of this process was busy for longer than the queue
timeout (the process bounds concurrent Argon2id work, ADR 0068 D12), or the caller&#x27;s
own address already had its share of operations running and a full line of waiting
ones. A caller&#x27;s operations beyond its share WAIT their turn (within the same queue
timeout) instead of failing, so a burst from one office address is served; only the
wait that runs out, or the line that is full, answers this. Nothing was done and
nothing was counted; retry after &#x60;Retry-After&#x60; seconds. Every login branch (real
account, unknown email, locked account) answers this the same way.
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tenants/:tenantId',
		alias: 'getApiv1tenantsTenantId',
		description: `Requires &#x60;identity.tenants.view&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tenants/:tenantId/activate',
		alias: 'postApiv1tenantsTenantIdactivate',
		description: `A company registered through &#x60;POST /api/v1/tenants&#x60; is created &#x60;active&#x60;, so activating
it answers 204 and changes nothing (no event, &#x60;activated_at&#x60; is kept): idempotent, not
an error.         Requires &#x60;identity.tenants.activate&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/tenants/:tenantId/admin-contact',
		alias: 'patchApiv1tenantsTenantIdadminContact',
		description: `A malformed phone or postal address is 422 &#x60;validation_failed&#x60; with an &#x60;errors&#x60;
entry: &#x60;phone: [&quot;invalid_phone&quot;]&#x60;, or one entry per refused part of the address under
&#x60;address.street&#x60;, &#x60;address.city&#x60;, &#x60;address.district&#x60;, &#x60;address.state&#x60;, &#x60;address.state_code&#x60; or
&#x60;address.pincode&#x60;, whose value is &#x60;required&#x60; (blank), &#x60;too_long&#x60; (over its limit),
&#x60;invalid_pincode&#x60; (not 6 digits with a leading 1-9) or, for &#x60;address.city&#x60; only, &#x60;invalid_city&#x60;.
Each value is a stable code, never a sentence.
Requires &#x60;identity.tenants.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateTenantAdminContactRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/tenants/:tenantId/audit/events',
		alias: 'getApiv1tenantsTenantIdauditevents',
		description: `Requires &#x60;identity.tenants.view&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). That is the Company Owner and the Administrator tier, and platform staff in the company: a manager does not read the raw log (ADR 0076 A4).

Optional filters (ADR 0076 A3), combined with AND: &#x60;actor&#x60; is a membership id and keeps what that member of the company did (&quot;everything X did in this company&quot;), active or not, so a member who has left still has their trail; &#x60;from&#x60; (inclusive) and &#x60;to&#x60; (exclusive) are RFC 3339 times. An &#x60;actor&#x60; that is not a member of this company, or unknown, matches nothing (an empty page, the same answer for both). A value that does not parse is 400 &#x60;invalid_filter&#x60;. The platform-access rows (&#x60;platform.scope.read&#x60; / &#x60;.write&#x60;) are never part of this feed; they are read through &#x60;GET /platform/audit/access&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'actor',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'from',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			},
			{
				name: 'to',
				type: 'Query',
				schema: z.string().datetime({ offset: true }).optional()
			}
		],
		response: ListAuditEventsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_filter&#x60; — &#x60;actor&#x60; is not a UUID or &#x60;from&#x60; / &#x60;to&#x60; is not an RFC 3339 time; &#x60;invalid_cursor&#x60;; &#x60;invalid_page_size&#x60; — &#x60;page_size&#x60; is not a positive integer; &#x60;invalid_tenant_id&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/tenants/:tenantId/display-preferences',
		alias: 'patchApiv1tenantsTenantIddisplayPreferences',
		description: `Requires &#x60;identity.tenants.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateTenantDisplayPreferencesRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/tenants/:tenantId/profile',
		alias: 'patchApiv1tenantsTenantIdprofile',
		description: `Requires &#x60;identity.tenants.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;tenant_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;legal_name&#x60;, &#x60;display_name&#x60;, and nothing is written. A full-replace body that re-sends a stored value UNCHANGED is accepted (a value stored before the rule existed never blocks an untouched save); only a changed value is checked.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateTenantProfileRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/tenants/:tenantId/settings',
		alias: 'patchApiv1tenantsTenantIdsettings',
		description: `A company that has not set a policy reports the default policy on every read, so the body a client read back is always accepted (full replace).

Requires &#x60;identity.tenants.update_settings&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateTenantSettingsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/tenants/:tenantId/statutory',
		alias: 'patchApiv1tenantsTenantIdstatutory',
		description: `Empty strings clear the corresponding declaration; the aggregate
accepts a zero Statutory VO for tenants that haven&#x27;t yet
onboarded their compliance IDs.
A malformed GST, PAN or drug-licence number is 422 &#x60;validation_failed&#x60; with an
&#x60;errors&#x60; entry under &#x60;gst_number&#x60; (&#x60;[&quot;invalid_gstin&quot;]&#x60;), &#x60;pan_number&#x60; (&#x60;[&quot;invalid_pan&quot;]&#x60;) or
&#x60;drug_licence_number&#x60; (&#x60;[&quot;invalid_drug_licence&quot;]&#x60;). Each value is a stable code, never a sentence.
When both a GSTIN and a PAN are sent, the PAN must be the one embedded in the GSTIN
(characters 3 to 12); otherwise the answer is 422 &#x60;tenant_invalid&#x60; with
&#x60;errors{pan_number: [&quot;gstin_pan_mismatch&quot;]}&#x60;, nothing is written and the message echoes
neither number. A GSTIN alone or a PAN alone is never a mismatch.
Requires &#x60;identity.tenants.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateTenantStatutoryRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/tenants/:tenantId/suspend',
		alias: 'postApiv1tenantsTenantIdsuspend',
		description: `Reason is mandatory per data-retention.md audit canon.

Requires &#x60;identity.tenants.suspend&#x60; held by a platform-tenant operator; platform-tenant membership alone is refused with 403 &#x60;forbidden&#x60;.

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;tenant_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ reason: z.string().min(1) }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'tenantId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TenantDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users',
		alias: 'getApiv1users',
		description: `Requires &#x60;identity.users.view&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).

&#x60;?status&#x3D;active|inactive|all&#x60; (default &#x60;active&#x60;, so existing callers are unchanged) picks the listing; anything else is 400 &#x60;invalid_status_filter&#x60;. A deactivated member is listed with &#x60;?status&#x3D;inactive&#x60; and can be reactivated from there. The FIRST page (no &#x60;cursor&#x60;) also carries &#x60;status_counts&#x60; (&#x60;active&#x60; and &#x60;inactive&#x60;, the whole tenant whatever &#x60;status&#x60; is) for the status chips; later pages omit it.

Each inactive row carries its latest &#x60;handover&#x60; (ADR 0077), read for the whole page at once, so a list can flag a leaver whose work still waits for an owner (&#x60;handover.status&#x60; &#x60;needs_owner&#x60;); a member who never had a handover, and every active row, has none.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			},
			{
				name: 'status',
				type: 'Query',
				schema: z.enum(['active', 'inactive', 'all']).optional().default('active')
			},
			{
				name: 'reports_to',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'manager',
				type: 'Query',
				schema: z.enum(['none', 'inactive']).optional()
			},
			{
				name: 'role',
				type: 'Query',
				schema: z.string().uuid().optional()
			},
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100).optional()
			}
		],
		response: ListUsersResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_status_filter&#x60; — &#x60;status&#x60; is not active, inactive or all; &#x60;invalid_filter&#x60; — &#x60;reports_to&#x60; or &#x60;role&#x60; is not a UUID, or &#x60;manager&#x60; is not &#x60;none&#x60; or &#x60;inactive&#x60;; &#x60;search_query_too_short&#x60;, &#x60;search_query_too_long&#x60; — &#x60;q&#x60;; &#x60;invalid_cursor&#x60;; &#x60;invalid_page_size&#x60; — &#x60;page_size&#x60; is not a positive integer`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users',
		alias: 'postApiv1users',
		description: `Requires &#x60;identity.users.create&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).

**Who may add users (owner ruling 2026-11-21):** a super user, a platform operator holding
&#x60;platform.users.create&#x60; or &#x60;platform.users.manage&#x60; (through &#x60;X-Tenant-Id&#x60; or an impersonation
session), and, inside a company, ONLY the Company Owner and the Administrator tier (rank 0 to 10).
Everyone below that tier is refused, even a member who still holds &#x60;identity.users.create&#x60; from
before the ruling: the route answers &#x60;403 forbidden&#x60; (the permission is not in the caller&#x27;s
&#x60;effective_permissions&#x60;), and the command, deciding on the caller&#x27;s stored roles under the tenant
lock, answers &#x60;403 admin_tier_required&#x60; for a stale token. A refused caller learns nothing about the
email (no &#x60;email_has_active_membership&#x60;).

The temporary password is checked against the password policy of the TARGET tenant
(the effective tenant: the caller&#x27;s own, or the one an operator acts in through
&#x60;X-Tenant-Id&#x60;): &#x60;422 password_policy_violation&#x60; with &#x60;errors.password&#x60;. Nothing is
created on a violation.

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;user_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;first_name&#x60;, &#x60;last_name&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: CreateUserRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: CreateUserResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_body&#x60; — the body is not valid JSON; &#x60;invalid_email&#x60; — the email is not a valid address (with &#x60;errors{email: [&quot;invalid_email&quot;]}&#x60;); &#x60;invalid_manager_id&#x60; — &#x60;manager_id&#x60; is not a UUID`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `&#x60;forbidden&#x60; (the caller lacks &#x60;identity.users.create&#x60;, including every member below the Administrator tier), &#x60;admin_tier_required&#x60; (the caller&#x27;s stored rank is below the Administrator tier), &#x60;insufficient_rank&#x60; (with &#x60;manager_id&#x60;: the caller may not appoint a manager more senior than themself; nothing is created), or &#x60;tenant_scope_forbidden&#x60; (see TenantScopeForbidden)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;email_has_active_membership&#x60; — the email already has an active membership in another tenant`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;password_policy_violation&#x60; — the password fails the target tenant&#x27;s policy (field &#x60;errors.password&#x60;, see PasswordPolicyViolation); &#x60;password_breached&#x60; — the temporary password is a breached or common one (the block list every password set consults, ADR 0068 D13 addendum); &#x60;user_invalid&#x60; — the new membership violates a domain invariant (see &#x60;message&#x60;); &#x60;manager_not_eligible&#x60; — &#x60;manager_id&#x60; is unknown, inactive, or would make the tree deeper than 64; &#x60;manager_reason_too_long&#x60; / &#x60;manager_reason_invalid_characters&#x60;. Nothing is created on any of these.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			},
			{
				status: 503,
				description: `Every password-hashing slot of this process was busy for longer than the queue
timeout (the process bounds concurrent Argon2id work, ADR 0068 D12), or the caller&#x27;s
own address already had its share of operations running and a full line of waiting
ones. A caller&#x27;s operations beyond its share WAIT their turn (within the same queue
timeout) instead of failing, so a burst from one office address is served; only the
wait that runs out, or the line that is full, answers this. Nothing was done and
nothing was counted; retry after &#x60;Retry-After&#x60; seconds. Every login branch (real
account, unknown email, locked account) answers this the same way.
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users/:userId',
		alias: 'getApiv1usersUserId',
		description: `Requires &#x60;identity.users.view&#x60; or self (path id equals the caller&#x27;s membership) (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).

&#x60;permission_overrides&#x60; (live grants with their expiry, and revoked names) is returned ONLY to a caller who holds &#x60;identity.users.update_permissions&#x60; AND may act on this member (strictly outranks them; owners on owners; super users and exempt platform operators); for every other caller the field is absent (never an error). It is what &#x60;PATCH .../permission-overrides&#x60; replaces, so a form seeds from it and re-sends what it does not mean to remove.

&#x60;overrides_version&#x60; is returned with &#x60;permission_overrides&#x60; (and is absent whenever that field is): an opaque token for exactly the live overrides in this response. It changes whenever the live set does, including at the instant a time-bound grant expires. &#x60;PATCH .../permission-overrides&#x60; requires it.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/deactivate',
		alias: 'postApiv1usersUserIddeactivate',
		description: `Requires &#x60;identity.users.deactivate&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069).

**Handover (ADR 0077).** The body may carry &#x60;handover&#x60;: where the leaver&#x27;s work and reports go. Absent means the team lead. The deactivation policy decides first (rank, then the last owner: the company&#x27;s only owner is 409 &#x60;last_owner_protected&#x60;, never a plan error); the deactivation is never blocked by the plan&#x27;s outcome. In the same transaction the member&#x27;s Pending permission requests are cancelled (cause &#x60;requester_left&#x60;), their direct reports move to &#x60;reports_to_membership_id&#x60; (default the team lead: the nearest active manager above them, else an active Company Owner; a report that cannot move by the rank rules is skipped and stays), and the plan is stored. Their leads and open tasks then move from the outbox within seconds, to &#x60;work.to&#x60; &#x3D; &#x60;manager&#x60;, &#x60;member&#x60; (&#x60;work.membership_id&#x60;) or &#x60;auto&#x60; (the lightest-loaded of the leaver&#x27;s teammates who may take that kind; none qualifying means the team lead). &quot;The team lead&quot; for the work is the nearest member up the leaver&#x27;s chain, else a Company Owner, who holds &#x60;crm.leads.manage&#x60; and &#x60;tasks.work_items.manage&#x60;; nobody: the work stays where it is (&#x60;needs_owner&#x60;). Every receiver must be inside the caller&#x27;s lead and task scope (ADR 0076 W5: own, team or company, read from the caller&#x27;s &#x60;read_team&#x60; / &#x60;read_all&#x60;), and is checked again, with the permission, when the work moves. A pending reminder the leaver holds on a colleague&#x27;s lead goes to that lead&#x27;s owner, as does an open task on a lead someone else owns. Every record carries the reason &quot;Left the company: ...&quot; (cut to 500 characters) and the admin as the assigner. If the receiver cannot take the work when the job runs, it falls back to the team lead, then stays in today&#x27;s queue under the team lead&#x27;s custody and the handover reads &#x60;needs_owner&#x60;. Only the plan&#x27;s own input is refused, before anything is written: 422 &#x60;assignee_not_eligible&#x60; (the named member is not an active member other than the leaver, or is outside the caller&#x27;s scope; &#x60;errors[&quot;handover.work.membership_id&quot;] &#x3D; [&quot;lacks_permission&quot;]&#x60; when they cannot work leads and tasks), 422 &#x60;manager_not_eligible&#x60; (the reports&#x27; new manager, or there are reports and nobody active above the leaver and no active owner). The answer&#x27;s &#x60;handover&#x60; shows the progress (&#x60;running&#x60; until leads and tasks have both reported, &#x60;needs_attention&#x60; when a kind has not reported within 15 minutes).

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;user_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;user_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;reason&#x60;, and nothing is written.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: DeactivateUserRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;last_owner_protected&#x60; — the change would leave the tenant without an active owner; &#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users/:userId/handover-previews',
		alias: 'getApiv1usersUserIdhandoverPreviews',
		description: `ADR 0077. Requires &#x60;identity.users.deactivate&#x60;, the gate of the deactivation itself. Counts what the
deactivation settles or hands on: the member&#x27;s direct reports, the Pending permission requests they raised
(cancelled by the deactivation), the Pending requests waiting on them to decide (already with the next
manager up), and how many teammates auto-assign would choose from (the team lead&#x27;s other active direct
reports who hold &#x60;crm.leads.manage&#x60; or &#x60;tasks.work_items.manage&#x60;). &#x60;effective_manager&#x60; is the team lead, the
nearest active manager above the member, absent when nobody active is above. Lead and task counts stay on
the two &#x60;handover-summary&#x60; reads. An unknown member (or one of another company) is 404 &#x60;user_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: HandoverPreviewDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/handover-retries',
		alias: 'postApiv1usersUserIdhandoverRetries',
		description: `ADR 0077 (review LVR-I4). A hand-over reads &#x60;needs_attention&#x60; when a kind of work (leads or tasks) has not
reported within 15 minutes of the deactivation or of its latest retry (a module stopped: a dead-lettered
event, a handler that cannot run). A retry re-sends the plan the deactivation stored to the kinds that never
reported and records who retried and when (the bound restarts); the modules run it as the first time and
move only what the leaver still holds. Idempotent: a hand-over that is still running, has settled
(&#x60;done&#x60;, &#x60;needs_owner&#x60;) or was just retried is answered as it is and nothing is sent. Requires
&#x60;identity.users.deactivate&#x60;, and the caller must outrank the member (&#x60;insufficient_rank&#x60;), as for the
deactivation. No body. 404 &#x60;user_not_found&#x60; for a member not in the company, 404 &#x60;handover_not_found&#x60; for
one with no hand-over.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'put',
		path: '/api/v1/users/:userId/manager',
		alias: 'putApiv1usersUserIdmanager',
		description: `ManagerID MUST be a Membership in the same tenant — composite FK
at the schema layer enforces this; cross-tenant ID surfaces as 422.
Requires &#x60;identity.users.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: AssignUserManagerRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;manager_not_eligible&#x60; — the manager is not an active member of this tenant more senior than the member, or the link would close a reporting cycle; &#x60;reason_too_long&#x60; / &#x60;reason_invalid_characters&#x60;; otherwise validation (&#x60;user_invalid&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'delete',
		path: '/api/v1/users/:userId/manager',
		alias: 'deleteApiv1usersUserIdmanager',
		description: `Requires &#x60;identity.users.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/users/:userId/permission-overrides',
		alias: 'patchApiv1usersUserIdpermissionOverrides',
		description: `Both arrays are required; empty arrays clear the corresponding overlay. This REPLACES the whole set: read the current one first from &#x60;GET /users/{userId}&#x60; (&#x60;permission_overrides&#x60;) and re-send what must stay. A name that is already a live grant and is re-sent keeps its existing expiry (a time-bound grant from an approved permission request stays time-bound and cannot be extended by re-sending it); every other granted name is permanent.

**Precondition.** &#x60;overrides_version&#x60; is required: send the value &#x60;GET /users/{userId}&#x60; returned with the overrides the form was opened on. The save is applied only while the member&#x27;s live overrides still have that version, decided inside the transaction that holds the tenant&#x27;s authority lock. When they do not (a time-bound grant has expired since, a permission request was approved, another admin saved, or this same form was already saved once) the answer is &#x60;409 overrides_changed&#x60; and NOTHING is written: read the user again and repeat the change on what is there now. Without it a re-sent name whose time-bound grant had expired would become a permanent grant, and a grant approved after the form opened would be erased. A caller who may not act on the member is refused by rank (&#x60;403&#x60;) whatever version is sent. A missing, &#x60;null&#x60; or blank &#x60;overrides_version&#x60; is &#x60;400 invalid_body&#x60; with &#x60;errors.overrides_version: [&quot;required&quot;]&#x60;. A retry of the SAME request with the same &#x60;X-Command-Id&#x60; is answered from the stored reply, not re-decided.

Permission names
MUST match the closed &#x60;permission.IdentityPermissions&#x60; catalogue;
unknown names surface as 422 (&#x60;permission_unknown&#x60;). A name listed twice in one array is stored once; a name present in BOTH arrays is a 422 &#x60;validation_failed&#x60; with &#x60;errors{revoked: [&quot;also_granted&quot;]}&#x60; (compare your own two arrays to find the names).
Requires &#x60;identity.users.update_permissions&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069). Conferring a permission the caller does not hold is rejected with &#x60;grant_exceeds_authority&#x60;. &#x60;identity.roles.create&#x60;, &#x60;identity.roles.update&#x60; and &#x60;identity.roles.manage&#x60; exist only in the platform tenant: nobody may put them on a company role or member (&#x60;grant_exceeds_authority&#x60;; that includes putting one on a company member&#x27;s revoked list), while removing one from a company role or member is never refused by the grant ceiling (that includes taking a stale one off the revoked list). Inside the platform tenant removing one still needs the caller to hold it.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: ReplaceUserPermissionOverridesRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;overrides_changed&#x60; — the member&#x27;s live overrides are no longer the ones &#x60;overrides_version&#x60; names (a time-bound grant expired, a request was approved, or someone else saved after the form was opened); nothing was changed, read the user again; &#x60;owner_protected&#x60; — tenant.admin cannot be revoked from an owner; &#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'patch',
		path: '/api/v1/users/:userId/profile',
		alias: 'patchApiv1usersUserIdprofile',
		description: `Requires &#x60;identity.users.update&#x60; or self (path id equals the caller&#x27;s membership) (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068).  Editing ANOTHER member&#x27;s profile is also an authority decision: the caller must strictly outrank the member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided under the tenant&#x27;s authority lock (ADR 0069); editing one&#x27;s own profile is unchanged.

Text a person types that other people read is refused when it holds control characters (including CR, LF and TAB), Unicode direction overrides, or invisible or line-breaking characters (zero-width space, soft hyphen, word joiner and invisible operators, Hangul fillers, line and paragraph separators, annotation, object-replacement and tag characters, BOM; a zero-width joiner or non-joiner is accepted only INSIDE a word, between two letters or marks): 422 &#x60;user_invalid&#x60; with &#x60;errors{&lt;field&gt;: [&quot;invalid_characters&quot;]}&#x60; for &#x60;designation&#x60;, &#x60;department&#x60;, &#x60;status_message&#x60;, and nothing is written. A full-replace body that re-sends a stored value UNCHANGED is accepted (a value stored before the rule existed never blocks an untouched save); only a changed value is checked.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: UpdateUserProfileRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `Conflict with the current state of the resource (see the &#x60;error&#x60; code)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/reactivate',
		alias: 'postApiv1usersUserIdreactivate',
		description: `Requires &#x60;identity.users.reactivate&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069). Reactivating an OWNER from outside the tenant (a platform operator under &#x60;X-Tenant-Id&#x60;) needs &#x60;platform.tenants.ownership&#x60; (&#x60;ownership_authority_required&#x60;), like deactivating one.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;person_active_elsewhere&#x60; — the person already has an active membership in another company (a person is active in at most one); nothing was changed; &#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users/:userId/reporting-history',
		alias: 'getApiv1usersUserIdreportingHistory',
		description: `ADR 0076 L12. One row per manager change of the member: set, replace, clear, the first manager given at
&#x60;POST /users&#x60;, and each report moved by &#x60;POST /users/{userId}/reports/transfer&#x60; (those rows share a &#x60;batch_id&#x60;
and carry the call&#x27;s &#x60;reason&#x60;). Rows are append-only and never deleted, so a leaver&#x27;s history stays readable;
the member may be active or inactive. Keyset-paginated, newest first (&#x60;cursor&#x60;, &#x60;page_size&#x60;).

Requires &#x60;identity.users.view&#x60; or self (path id equals the caller&#x27;s membership), the same gate as
&#x60;GET /users/{userId}&#x60;; a manager, HR, the Administrator tier and platform staff through the operator scope
read it, a caller without the permission gets 403. &#x60;changed_by&#x60; is the member of this company who made
the change; a change made by LeadKart support shows &#x60;by_support: true&#x60; and no member, and never names the
operator. An unknown member (or one of another company) is 404 &#x60;user_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'cursor',
				type: 'Query',
				schema: z.string().optional()
			},
			{
				name: 'page_size',
				type: 'Query',
				schema: z.number().int().gte(1).lte(200).optional().default(50)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: ListReportingHistoryResponse,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/reports/transfer',
		alias: 'postApiv1usersUserIdreportstransfer',
		description: `ADR 0076 L8. The prompt a deactivation offers: deactivation itself is never blocked by the reports a member
has and rewrites nothing, so a leaver&#x27;s reports keep their link and the managers above still see them (the
reporting tree includes inactive members). This call moves them in one transaction under the tenant&#x27;s authority
lock. &#x60;{userId}&#x60; may be active or inactive.

&#x60;manager_id&#x60; is the member the reports move under; omitted, it is the leaver&#x27;s effective manager (the nearest
ACTIVE member above them, else the company&#x27;s Company Owner). The new manager must be an active member other than
&#x60;{userId}&#x60; (else the whole call is &#x60;422 manager_not_eligible&#x60; and nothing moves). Each direct report is then decided
exactly as a single &#x60;PUT /users/{userId}/manager&#x60; would be: the caller must outrank the report, the new manager must be
strictly more senior than the report, no cycle, no tree deeper than 64 levels, and no authority over the departed
manager is needed (ADR 0069 D3 as amended). A report that fails is returned in &#x60;skipped&#x60; with its code
(&#x60;manager_not_eligible&#x60;, &#x60;insufficient_rank&#x60;, &#x60;forbidden&#x60;); the others move. &#x60;reason&#x60; is required.

Requires &#x60;identity.users.update&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60;
equivalents for platform operators; ADR 0068). This route answers its own envelope, not the member (ADR 0074 section 4).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: TransferReportsRequest
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: TransferReportsResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;invalid_body&#x60;, &#x60;invalid_manager_id&#x60; or &#x60;invalid_user_id&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;member_roles_inconsistent&#x60; — the new manager&#x27;s or the leaver&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles; nothing was changed`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `&#x60;reason_required&#x60; (422 like every bulk transfer, ADR 0076 W2); &#x60;manager_not_eligible&#x60; — the new manager is unknown, inactive, or the leaver; or nobody active is above the leaver and the company has no active Company Owner; &#x60;reason_too_long&#x60; (over 500 characters) / &#x60;reason_invalid_characters&#x60;. Each moved report appends a reporting-line history row with the &#x60;reason&#x60; and one shared &#x60;batch_id&#x60;.`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/roles',
		alias: 'postApiv1usersUserIdroles',
		description: `Requires &#x60;identity.roles.assign&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069). Conferring a permission the caller does not hold is rejected with &#x60;grant_exceeds_authority&#x60;. &#x60;identity.roles.create&#x60;, &#x60;identity.roles.update&#x60; and &#x60;identity.roles.manage&#x60; exist only in the platform tenant: nobody may put them on a company role or member (&#x60;grant_exceeds_authority&#x60;; that includes putting one on a company member&#x27;s revoked list), while removing one from a company role or member is never refused by the grant ceiling (that includes taking a stale one off the revoked list). Inside the platform tenant removing one still needs the caller to hold it. Only a super user may assign a super-admin role. The role&#x27;s level must be below the caller&#x27;s rank (owners: any tenant role). A deleted or unknown role is &#x60;role_not_found&#x60;.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'body',
				type: 'Body',
				schema: z.object({ role_id: z.string().uuid() }).passthrough()
			},
			{
				name: 'X-Command-Id',
				type: 'Header',
				schema: z.string().min(36).max(36).uuid().optional()
			},
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed id: &#x60;invalid_user_id&#x60; (path) or &#x60;invalid_role_id&#x60; (body &#x60;role_id&#x60;)`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `&#x60;role_not_found&#x60; — no live role with that id in the target tenant (or the user does not exist)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'delete',
		path: '/api/v1/users/:userId/roles/:roleId',
		alias: 'deleteApiv1usersUserIdrolesRoleId',
		description: `Requires &#x60;identity.roles.revoke&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068). Self-target forbidden (&#x60;self_modification_forbidden&#x60;). The caller must strictly outrank the target member (&#x60;insufficient_rank&#x60;; owners may act on owners; super users and exempt platform operators are exempt), decided inside the transaction that holds the tenant&#x27;s authority lock (ADR 0069).
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'userId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'roleId',
				type: 'Path',
				schema: z.string().uuid()
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: UserDto,
		errors: [
			{
				status: 400,
				description: `Malformed request (invalid body, bad param shape). On a list: &#x60;invalid_cursor&#x60;, and &#x60;invalid_page_size&#x60; when &#x60;page_size&#x60; is not a positive integer.`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is one of: &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in
the effective tenant, or is not a valid actor), &#x60;tenant_scope_forbidden&#x60; (see
TenantScopeForbidden), &#x60;self_modification_forbidden&#x60; (the caller targeted themself),
&#x60;insufficient_rank&#x60; (the caller does not strictly outrank the target member or role,
ADR 0069), &#x60;grant_exceeds_authority&#x60; (the change confers or removes a permission the
caller does not hold, or &#x60;tenant.admin&#x60; as a non-owner), &#x60;admin_tier_required&#x60; (the change would give
&#x60;identity.users.create&#x60; to a role or a member below the Administrator tier: a role below the tier cannot
contain it, it cannot be an override of a member below the tier, and it cannot be requested or approved
below the tier; owner ruling 2026-11-21), &#x60;ownership_authority_required&#x60;
(a platform operator acting under &#x60;X-Tenant-Id&#x60; tried to change who OWNS the tenant:
assign or revoke Company Owner, confer or remove &#x60;tenant.admin&#x60; by role or override, or
deactivate or reactivate an owner, without &#x60;platform.tenants.ownership&#x60;; super users are unaffected).
Editing a role acts on its active holders (&#x60;insufficient_rank&#x60;, &#x60;self_modification_forbidden&#x60;); lifting a
member&#x27;s explicit revoke (an overrides change, or approving a request for a revoked name) needs the Admin
tier or above (&#x60;grant_exceeds_authority&#x60;).
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 404,
				description: `Resource not found (per ADR 0044, enumeration-safe — may also mean &quot;exists but no access&quot;)`,
				schema: ErrorResponse
			},
			{
				status: 409,
				description: `&#x60;last_owner_protected&#x60; — the change would leave the tenant without an active owner; &#x60;member_roles_inconsistent&#x60; — the member&#x27;s assigned roles cannot be loaded as this tenant&#x27;s roles, so its rank cannot be decided; nothing was changed (an assignment row written outside the commands, e.g. an operator repair or a restored backup, pointing at a role of another tenant)`,
				schema: ErrorResponse
			},
			{
				status: 422,
				description: `Validation failure (RFC 9457 with field-level errors map)`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users/names',
		alias: 'getApiv1usersnames',
		description: `ADR 0076 V11, L3. Turns membership ids into display names, so a screen can show &quot;reassigned by Priya Sharma&quot;
for any actor stamp on a lead, quotation, order, task or history row. A name resolves for good: a member who
has left still has theirs, with &#x60;is_active: false&#x60;.

&#x60;ids&#x60; is a comma-separated list of membership ids (or the parameter repeated), 1 to 100 distinct ids; none is
400 &#x60;ids_required&#x60;, more than 100 is 400 &#x60;too_many_ids&#x60;, an entry that is not a UUID is 400 &#x60;invalid_ids&#x60;.
The answer lists the members found in the order asked, each once. An id that is unknown, or belongs to another
company, is simply absent: the answer never says whether an id exists elsewhere. Nothing but &#x60;id&#x60;,
&#x60;display_name&#x60; and &#x60;is_active&#x60; is returned: no email, phone, person id, designation or roles.

Readable by any member who can read at least one record that carries an actor stamp, which is &quot;whoever can see
the record&quot;: it needs ANY of &#x60;identity.users.view&#x60;, &#x60;identity.tenants.view&#x60;, &#x60;crm.leads.read&#x60;,
&#x60;tasks.work_items.read&#x60;, &#x60;orders.quotations.read&#x60;, &#x60;orders.orders.read&#x60;, &#x60;dispatch.consignment_notes.read&#x60;,
&#x60;inventory.stock.read&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents
for platform operators; ADR 0068). A caller holding none is 403.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'ids',
				type: 'Query',
				schema: z.array(z.string().uuid()).min(1).max(100)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: MemberNamesResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;ids_required&#x60;, &#x60;too_many_ids&#x60; or &#x60;invalid_ids&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	},
	{
		method: 'get',
		path: '/api/v1/users/search',
		alias: 'getApiv1userssearch',
		description: `The picker behind reassignment, of leads or of tasks (&#x60;for&#x60;). The route is open to whoever holds &#x60;crm.leads.assign&#x60; OR &#x60;tasks.work_items.reassign&#x60; (satisfied by &#x60;tenant.admin&#x60; in the caller&#x27;s own tenant, or by &#x60;platform.*&#x60; equivalents for platform operators; ADR 0068); the permission that is then required is the one of the purpose asked for: &#x60;for&#x3D;leads&#x60; (the default) needs &#x60;crm.leads.assign&#x60;, &#x60;for&#x3D;tasks&#x60; needs &#x60;tasks.work_items.reassign&#x60;, otherwise 403 &#x60;forbidden&#x60; (an Accounts, Purchase, Dispatch or HR manager hands tasks over but never leads). An unknown &#x60;for&#x60; is 400 &#x60;invalid_search_purpose&#x60;. It searches the caller&#x27;s effective tenant only.

Returns ACTIVE members whose display name (first name, a space, last name) contains &#x60;q&#x60;, case-insensitively, best first (by name), at most &#x60;limit&#x60;, among the members the caller may assign THAT KIND of work to (ADR 0076 W5), by the scope of that module: for leads the whole company for a caller who reads all leads (the Owner, the Administrator tier, platform staff in the company, or &#x60;crm.leads.read_all&#x60;), the caller and everyone under them in the reporting tree for a holder of &#x60;crm.leads.read_team&#x60; (a Team Lead, a manager), the caller alone otherwise; for tasks the same three tiers through &#x60;tasks.work_items.read_all&#x60;, &#x60;tasks.work_items.read_team&#x60; and own. The bound is part of the search itself, so &#x60;limit&#x60; and &quot;no match&quot; mean what they say. A hit carries &#x60;membership_id&#x60;, &#x60;display_name&#x60; and &#x60;designation&#x60; only: no email, no phone, no person id. A deactivated or globally suspended person is never offered. &#x60;q&#x60; is trimmed and measured in characters: under 2 is 400 &#x60;search_query_too_short&#x60;, over 100 is 400 &#x60;search_query_too_long&#x60;. An empty match is 200 with &#x60;members: []&#x60;, which a client shows as &quot;no match&quot; and keeps apart from a failed call.
`,
		requestFormat: 'json',
		parameters: [
			{
				name: 'q',
				type: 'Query',
				schema: z.string().min(2).max(100)
			},
			{
				name: 'for',
				type: 'Query',
				schema: z.enum(['leads', 'tasks']).optional().default('leads')
			},
			{
				name: 'limit',
				type: 'Query',
				schema: z.number().int().gte(1).lte(20).optional().default(10)
			},
			{
				name: 'X-Tenant-Id',
				type: 'Header',
				schema: z.string().uuid().optional()
			}
		],
		response: SearchMembersResponse,
		errors: [
			{
				status: 400,
				description: `&#x60;search_query_too_short&#x60;, &#x60;search_query_too_long&#x60; or &#x60;invalid_search_purpose&#x60;`,
				schema: ErrorResponse
			},
			{
				status: 403,
				description: `Forbidden. &#x60;error&#x60; is &#x60;forbidden&#x60; (the caller lacks the route&#x27;s permission in the
effective tenant) or &#x60;tenant_scope_forbidden&#x60; (&#x60;X-Tenant-Id&#x60; names another tenant
and the caller is neither a super user nor a platform operator holding
&#x60;platform.tenants.view&#x60;). On path-tenant routes (&#x60;/api/v1/tenants/{tenantId}/...&#x60;,
the lifecycle routes) a header equal to the path tenant is not a scope request, so
&#x60;tenant_scope_forbidden&#x60; is never returned there: the route&#x27;s own permission
decides, with &#x60;forbidden&#x60;. &#x60;tenant_scope_forbidden&#x60; is decided before any tenant
lookup and is identical for existing, unknown and suspended tenants, so it cannot
be used to probe which tenants exist.
(Like every authenticated operation, also &#x60;403 password_change_required&#x60; while the token carries &#x60;must_change_password&#x60;.)
`,
				schema: ErrorResponse
			},
			{
				status: 429,
				description: `Rate limit exceeded; &#x60;Retry-After&#x60; carries the whole seconds to wait (rounded up).
EVERY operation can answer this: a global per-client limiter (10 requests/s, burst 60)
runs in front of the whole API, and its key map is capped (a new client is refused while
the cap is full). The bucket is the client address (the end client the BFF forwards in
&#x60;X-Forwarded-For&#x60;, never the BFF; IPv6 clients share a bucket per /64). Confirm-email-change
and tenant registration also carry their own tighter per-client limit. The four credential
operations are the exception (owner decision 2026-11-29): login, request-password-reset
and reset-password are limited per PERSON and refresh per SESSION, from every address
together, and the global per-client limiter skips them (see those operations).
change-password is limited per PERSON too (5 per minute, burst 5, whichever address the
requests come from).
`,
				schema: ErrorResponse
			}
		]
	}
];
