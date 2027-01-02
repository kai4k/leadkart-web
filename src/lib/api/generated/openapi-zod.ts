/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * Zod schemas mirroring leadkart-go/api/openapi.yaml.
 * Source-of-record per backend ADR 0050.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PrintImage } from './contract/schema/PrintImage';
import { PrintLicence } from './contract/schema/PrintLicence';
import { PrintLetterhead } from './contract/schema/PrintLetterhead';
import { PrintParty } from './contract/schema/PrintParty';
import { PrintBatch } from './contract/schema/PrintBatch';
import { PrintLine } from './contract/schema/PrintLine';
import { PrintSlipLine } from './contract/schema/PrintSlipLine';
import { PrintTaxRow } from './contract/schema/PrintTaxRow';
import { PrintTotals } from './contract/schema/PrintTotals';
import { PrintPayment } from './contract/schema/PrintPayment';
import { PrintTerms } from './contract/schema/PrintTerms';
import { PrintMeta } from './contract/schema/PrintMeta';
import { PrintSheet } from './contract/schema/PrintSheet';
import { PrintInvoice } from './contract/schema/PrintInvoice';
import { PrintCreditLine } from './contract/schema/PrintCreditLine';
import { PrintCreditNote } from './contract/schema/PrintCreditNote';
import { PrintApplication } from './contract/schema/PrintApplication';
import { PrintReceipt } from './contract/schema/PrintReceipt';
import { PrintPackingSlip } from './contract/schema/PrintPackingSlip';
import { PrintPurchaseOrderLine } from './contract/schema/PrintPurchaseOrderLine';
import { PrintPurchaseOrder } from './contract/schema/PrintPurchaseOrder';
import { PrintDebitNoteLine } from './contract/schema/PrintDebitNoteLine';
import { PrintDebitNote } from './contract/schema/PrintDebitNote';
import { PrintBankAccount } from './contract/schema/PrintBankAccount';
import { PrintSlipCheque } from './contract/schema/PrintSlipCheque';
import { PrintDepositSlip } from './contract/schema/PrintDepositSlip';
import { PrintJobWorkLine } from './contract/schema/PrintJobWorkLine';
import { PrintJobWorkChallan } from './contract/schema/PrintJobWorkChallan';
import { PrintBalance } from './contract/schema/PrintBalance';
import { PrintStatementRow } from './contract/schema/PrintStatementRow';
import { PrintStatementBill } from './contract/schema/PrintStatementBill';
import { PrintCustomerStatement } from './contract/schema/PrintCustomerStatement';
import { PrintDocument } from './contract/schema/PrintDocument';
import { SalesBasis } from './contract/schema/SalesBasis';
import { ActivityMetrics } from './contract/schema/ActivityMetrics';
import { LeaderboardMetric } from './contract/schema/LeaderboardMetric';
import { ActivityTargetValues } from './contract/schema/ActivityTargetValues';
import { ActivityTargetChanges } from './contract/schema/ActivityTargetChanges';
import { ActivityChanges } from './contract/schema/ActivityChanges';
import { GrowthFigures } from './contract/schema/GrowthFigures';
import { GrowthChanges } from './contract/schema/GrowthChanges';
import { PeriodRange } from './contract/schema/PeriodRange';
import { MonthRange } from './contract/schema/MonthRange';
import { Performance } from './contract/schema/Performance';
import { Compared } from './contract/schema/Compared';
import { ScorecardNode } from './contract/schema/ScorecardNode';
import { Scorecards } from './contract/schema/Scorecards';
import { MemberScorecard } from './contract/schema/MemberScorecard';
import { Leaderboard } from './contract/schema/Leaderboard';
import { GrowthMonth } from './contract/schema/GrowthMonth';
import { Growth } from './contract/schema/Growth';
import { EmployeeDocument } from './contract/schema/EmployeeDocument';
import { WorkdayPolicyDto } from './contract/schema/WorkdayPolicyDto';
import { PatchWorkdayPolicyRequest } from './contract/schema/PatchWorkdayPolicyRequest';
import { HolidayDto } from './contract/schema/HolidayDto';
import { DayNoteRequest } from './contract/schema/DayNoteRequest';
import { TodayDto } from './contract/schema/TodayDto';
import { AttendanceDayDto } from './contract/schema/AttendanceDayDto';
import { ListAttendanceDaysResponse } from './contract/schema/ListAttendanceDaysResponse';
import { CreatedCorrectionResponse } from './contract/schema/CreatedCorrectionResponse';
import { RequestCorrectionRequest } from './contract/schema/RequestCorrectionRequest';
import { RejectCorrectionRequest } from './contract/schema/RejectCorrectionRequest';
import { CorrectionDto } from './contract/schema/CorrectionDto';
import { ListCorrectionsResponse } from './contract/schema/ListCorrectionsResponse';
import { SignInDto } from './contract/schema/SignInDto';
import { ListSignInsResponse } from './contract/schema/ListSignInsResponse';
import { AttendanceDayDetailDto } from './contract/schema/AttendanceDayDetailDto';
import { PeopleDayCounts } from './contract/schema/PeopleDayCounts';
import { ReportDecisionDto } from './contract/schema/ReportDecisionDto';
import { DailyReportDto } from './contract/schema/DailyReportDto';
import { ReportTodayDto } from './contract/schema/ReportTodayDto';
import { CreateReportRequest } from './contract/schema/CreateReportRequest';
import { EditReportRequest } from './contract/schema/EditReportRequest';
import { DecisionCommentRequest } from './contract/schema/DecisionCommentRequest';
import { CreatedReportResponse } from './contract/schema/CreatedReportResponse';
import { ListReportsResponse } from './contract/schema/ListReportsResponse';
import { ReviewDto } from './contract/schema/ReviewDto';
import { ReviewContentRequest } from './contract/schema/ReviewContentRequest';
import { CreateReviewRequest } from './contract/schema/CreateReviewRequest';
import { CreatedReviewResponse } from './contract/schema/CreatedReviewResponse';
import { ListReviewsResponse } from './contract/schema/ListReviewsResponse';
import { RegisterMemberDto } from './contract/schema/RegisterMemberDto';
import { ReviewBoardRowDto } from './contract/schema/ReviewBoardRowDto';
import { ReviewBoardResponse } from './contract/schema/ReviewBoardResponse';
import { ReportTallyDto } from './contract/schema/ReportTallyDto';
import { MonthTotalsDto } from './contract/schema/MonthTotalsDto';
import { ReviewMonthSummaryDto } from './contract/schema/ReviewMonthSummaryDto';
import { TeamSummaryDto } from './contract/schema/TeamSummaryDto';
import { TeamTasksDto } from './contract/schema/TeamTasksDto';
import { TeamRowDto } from './contract/schema/TeamRowDto';
import { TeamTodayResponse } from './contract/schema/TeamTodayResponse';
import { DayRegisterRowDto } from './contract/schema/DayRegisterRowDto';
import { DayRegisterSummaryDto } from './contract/schema/DayRegisterSummaryDto';
import { DayRegisterResponse } from './contract/schema/DayRegisterResponse';
import { MonthDayDto } from './contract/schema/MonthDayDto';
import { MonthRowDto } from './contract/schema/MonthRowDto';
import { MonthSummaryDto } from './contract/schema/MonthSummaryDto';
import { MonthRegisterResponse } from './contract/schema/MonthRegisterResponse';
import { LeaveTypeDto } from './contract/schema/LeaveTypeDto';
import { ListLeaveTypesResponse } from './contract/schema/ListLeaveTypesResponse';
import { CreateLeaveTypeRequest } from './contract/schema/CreateLeaveTypeRequest';
import { PatchLeaveTypeRequest } from './contract/schema/PatchLeaveTypeRequest';
import { CreatedLeaveTypeResponse } from './contract/schema/CreatedLeaveTypeResponse';
import { LeaveHolidayDto } from './contract/schema/LeaveHolidayDto';
import { LeavePreviewDto } from './contract/schema/LeavePreviewDto';
import { ApplyLeaveRequest } from './contract/schema/ApplyLeaveRequest';
import { CreatedLeaveRequestResponse } from './contract/schema/CreatedLeaveRequestResponse';
import { LeaveDecisionRequest } from './contract/schema/LeaveDecisionRequest';
import { LeaveRequestDto } from './contract/schema/LeaveRequestDto';
import { LeaveBalanceDto } from './contract/schema/LeaveBalanceDto';
import { LeaveRequestDetailDto } from './contract/schema/LeaveRequestDetailDto';
import { ListLeaveRequestsResponse } from './contract/schema/ListLeaveRequestsResponse';
import { LeaveBalancesResponse } from './contract/schema/LeaveBalancesResponse';
import { LeaveAdjustmentRequest } from './contract/schema/LeaveAdjustmentRequest';
import { LeaveBalanceRegisterRowDto } from './contract/schema/LeaveBalanceRegisterRowDto';
import { LeaveBalanceRegisterResponse } from './contract/schema/LeaveBalanceRegisterResponse';
import { ListHolidaysResponse } from './contract/schema/ListHolidaysResponse';
import { CreateHolidayRequest } from './contract/schema/CreateHolidayRequest';
import { CreatedHolidayResponse } from './contract/schema/CreatedHolidayResponse';
import { RenameHolidayRequest } from './contract/schema/RenameHolidayRequest';
import { DeactivateHolidayRequest } from './contract/schema/DeactivateHolidayRequest';
import { ExportFormat } from './contract/schema/ExportFormat';
import { Gstr1Section } from './contract/schema/Gstr1Section';
import { ReportRef } from './contract/schema/ReportRef';
import { ReportColumn } from './contract/schema/ReportColumn';
import { Report } from './contract/schema/Report';
import { CompanyOptionDto } from './contract/schema/CompanyOptionDto';
import { ErrorResponse } from './contract/schema/ErrorResponse';
import { RowCapProblem } from './contract/schema/RowCapProblem';
import { FileCreated } from './contract/schema/FileCreated';
import { CreatedShareLinkDto } from './contract/schema/CreatedShareLinkDto';
import { ReplayedShareLinkDto } from './contract/schema/ReplayedShareLinkDto';
import { ShareLinkDto } from './contract/schema/ShareLinkDto';
import { ShareLinkListDto } from './contract/schema/ShareLinkListDto';
import { FileDto } from './contract/schema/FileDto';
import { StatusCounts } from './contract/schema/StatusCounts';
import { CreditHoldProblem } from './contract/schema/CreditHoldProblem';
import { BelowAdvanceProblem } from './contract/schema/BelowAdvanceProblem';
import { ChequeInHandDto } from './contract/schema/ChequeInHandDto';
import { ChequesInHandProblem } from './contract/schema/ChequesInHandProblem';
import { ListSort } from './contract/schema/ListSort';
import { CompanyGstRateDto } from './contract/schema/CompanyGstRateDto';
import { CompanyScheduleClassDto } from './contract/schema/CompanyScheduleClassDto';
import { CompanyApprovalTierLimits } from './contract/schema/CompanyApprovalTierLimits';
import { CompanyCommercePolicy } from './contract/schema/CompanyCommercePolicy';
import { CompanySettingOption } from './contract/schema/CompanySettingOption';
import { CompanySettingsDto } from './contract/schema/CompanySettingsDto';
import { PatchCompanySettingsRequest } from './contract/schema/PatchCompanySettingsRequest';
import { CompanySettingsHistoryEntry } from './contract/schema/CompanySettingsHistoryEntry';
import { ImportKind } from './contract/schema/ImportKind';
import { ImportRowKind } from './contract/schema/ImportRowKind';
import { ImportStatus } from './contract/schema/ImportStatus';
import { ImportLogEntry } from './contract/schema/ImportLogEntry';
import { ListImportsResponse } from './contract/schema/ListImportsResponse';
import { InboxRowStatus } from './contract/schema/InboxRowStatus';
import { BulkLandingReason } from './contract/schema/BulkLandingReason';
import { InboxRowSummary } from './contract/schema/InboxRowSummary';
import { InboxChild } from './contract/schema/InboxChild';
import { InboxRow } from './contract/schema/InboxRow';
import { ListInboxResponse } from './contract/schema/ListInboxResponse';
import { DismissInboxRowRequest } from './contract/schema/DismissInboxRowRequest';
import { ListCompanySettingsHistoryResponse } from './contract/schema/ListCompanySettingsHistoryResponse';
import { CompanyScheduleClassesDto } from './contract/schema/CompanyScheduleClassesDto';
import { CreateCompanyScheduleClassRequest } from './contract/schema/CreateCompanyScheduleClassRequest';
import { PatchCompanyScheduleClassRequest } from './contract/schema/PatchCompanyScheduleClassRequest';
import { CompanyScheduleClassStatusRequest } from './contract/schema/CompanyScheduleClassStatusRequest';
import { CompanyGstRateChangedDto } from './contract/schema/CompanyGstRateChangedDto';
import { ListCompanyGstRatesResponse } from './contract/schema/ListCompanyGstRatesResponse';
import { CreateCompanyGstRateRequest } from './contract/schema/CreateCompanyGstRateRequest';
import { PatchCompanyGstRateRequest } from './contract/schema/PatchCompanyGstRateRequest';
import { CaptchaChallenge } from './contract/schema/CaptchaChallenge';
import { LoginRequest } from './contract/schema/LoginRequest';
import { LoginResponse } from './contract/schema/LoginResponse';
import { CompanyChoiceRequiredProblem } from './contract/schema/CompanyChoiceRequiredProblem';
import { CompanyChoiceListRequest } from './contract/schema/CompanyChoiceListRequest';
import { CompanyChoiceListResponse } from './contract/schema/CompanyChoiceListResponse';
import { CompanyChoiceRequest } from './contract/schema/CompanyChoiceRequest';
import { MfaCode } from './contract/schema/MfaCode';
import { MfaCodeRequest } from './contract/schema/MfaCodeRequest';
import { MfaTokenRequest } from './contract/schema/MfaTokenRequest';
import { MfaSecretResponse } from './contract/schema/MfaSecretResponse';
import { MfaChallengeProblem } from './contract/schema/MfaChallengeProblem';
import { CompanyChoiceDto } from './contract/schema/CompanyChoiceDto';
import { MfaEnrolmentConfirmationResponse } from './contract/schema/MfaEnrolmentConfirmationResponse';
import { MfaCodeOnlyRequest } from './contract/schema/MfaCodeOnlyRequest';
import { StepUpResponse } from './contract/schema/StepUpResponse';
import { MeMfaResponse } from './contract/schema/MeMfaResponse';
import { RecoveryCodesResponse } from './contract/schema/RecoveryCodesResponse';
import { MfaResetRequest } from './contract/schema/MfaResetRequest';
import { CapabilitiesMfa } from './contract/schema/CapabilitiesMfa';
import { SwitchCompanyRequest } from './contract/schema/SwitchCompanyRequest';
import { RefreshRequest } from './contract/schema/RefreshRequest';
import { LogoutRequest } from './contract/schema/LogoutRequest';
import { ChangePasswordRequest } from './contract/schema/ChangePasswordRequest';
import { PlatformResetPasswordRequest } from './contract/schema/PlatformResetPasswordRequest';
import { TemporaryPasswordResponse } from './contract/schema/TemporaryPasswordResponse';
import { ReactivateUserResponse } from './contract/schema/ReactivateUserResponse';
import { ChangeUserEmailRequest } from './contract/schema/ChangeUserEmailRequest';
import { CreateEmailChangeRequestRequest } from './contract/schema/CreateEmailChangeRequestRequest';
import { DenyEmailChangeRequestRequest } from './contract/schema/DenyEmailChangeRequestRequest';
import { EmailChangeRequestDto } from './contract/schema/EmailChangeRequestDto';
import { ListEmailChangeRequestsResponse } from './contract/schema/ListEmailChangeRequestsResponse';
import { PreferencesRequest } from './contract/schema/PreferencesRequest';
import { SavedViewDto } from './contract/schema/SavedViewDto';
import { SavedViewListDto } from './contract/schema/SavedViewListDto';
import { CreateSavedViewRequest } from './contract/schema/CreateSavedViewRequest';
import { SavedViewCreatedDto } from './contract/schema/SavedViewCreatedDto';
import { UpdateSavedViewRequest } from './contract/schema/UpdateSavedViewRequest';
import { SetDefaultSavedViewRequest } from './contract/schema/SetDefaultSavedViewRequest';
import { PreferencesDto } from './contract/schema/PreferencesDto';
import { CapabilityRoleDto } from './contract/schema/CapabilityRoleDto';
import { PasswordRulesDto } from './contract/schema/PasswordRulesDto';
import { ImpersonationContextDto } from './contract/schema/ImpersonationContextDto';
import { CapabilitiesDto } from './contract/schema/CapabilitiesDto';
import { SessionDto } from './contract/schema/SessionDto';
import { ListSessionsResponse } from './contract/schema/ListSessionsResponse';
import { RevokeAllSessionsRequest } from './contract/schema/RevokeAllSessionsRequest';
import { RevokeAllSessionsResponse } from './contract/schema/RevokeAllSessionsResponse';
import { RegisterTenantRequest } from './contract/schema/RegisterTenantRequest';
import { RegisterTenantResponse } from './contract/schema/RegisterTenantResponse';
import { AdminAddressDto } from './contract/schema/AdminAddressDto';
import { PasswordPolicyDto } from './contract/schema/PasswordPolicyDto';
import { MissingFieldGap } from './contract/schema/MissingFieldGap';
import { TenantDto } from './contract/schema/TenantDto';
import { UpdateTenantProfileRequest } from './contract/schema/UpdateTenantProfileRequest';
import { UpdateTenantStatutoryRequest } from './contract/schema/UpdateTenantStatutoryRequest';
import { DrugLicenceDto } from './contract/schema/DrugLicenceDto';
import { DrugLicenceListResponse } from './contract/schema/DrugLicenceListResponse';
import { CreatedDrugLicenceResponse } from './contract/schema/CreatedDrugLicenceResponse';
import { AddDrugLicenceRequest } from './contract/schema/AddDrugLicenceRequest';
import { EditDrugLicenceRequest } from './contract/schema/EditDrugLicenceRequest';
import { AdminAddressInput } from './contract/schema/AdminAddressInput';
import { UpdateTenantAdminContactRequest } from './contract/schema/UpdateTenantAdminContactRequest';
import { UpdateTenantSettingsRequest } from './contract/schema/UpdateTenantSettingsRequest';
import { UpdateTenantDisplayPreferencesRequest } from './contract/schema/UpdateTenantDisplayPreferencesRequest';
import { SuspendTenantRequest } from './contract/schema/SuspendTenantRequest';
import { GrantedOverrideDto } from './contract/schema/GrantedOverrideDto';
import { UserPermissionOverridesDto } from './contract/schema/UserPermissionOverridesDto';
import { UserHandoverDto } from './contract/schema/UserHandoverDto';
import { UserDto } from './contract/schema/UserDto';
import { MemberHitDto } from './contract/schema/MemberHitDto';
import { SearchMembersResponse } from './contract/schema/SearchMembersResponse';
import { ListUsersResponse } from './contract/schema/ListUsersResponse';
import { CreateUserRequest } from './contract/schema/CreateUserRequest';
import { CreateUserResponse } from './contract/schema/CreateUserResponse';
import { SetEmploymentRequest } from './contract/schema/SetEmploymentRequest';
import { UpdateUserProfileRequest } from './contract/schema/UpdateUserProfileRequest';
import { SwitchOffUserRequest } from './contract/schema/SwitchOffUserRequest';
import { BulkImportUserRow } from './contract/schema/BulkImportUserRow';
import { BulkImportUsersRequest } from './contract/schema/BulkImportUsersRequest';
import { BulkImportRowResult } from './contract/schema/BulkImportRowResult';
import { BulkImportAnswer } from './contract/schema/BulkImportAnswer';
import { ImportChunkRefusedProblem } from './contract/schema/ImportChunkRefusedProblem';
import { BulkAssumeTaken } from './contract/schema/BulkAssumeTaken';
import { CustomerAccountImportRow } from './contract/schema/CustomerAccountImportRow';
import { BulkImportCustomerAccountsRequest } from './contract/schema/BulkImportCustomerAccountsRequest';
import { OpeningReceivableImportRow } from './contract/schema/OpeningReceivableImportRow';
import { BulkImportOpeningReceivablesRequest } from './contract/schema/BulkImportOpeningReceivablesRequest';
import { CustomerImportRow } from './contract/schema/CustomerImportRow';
import { BulkImportCustomersRequest } from './contract/schema/BulkImportCustomersRequest';
import { ContactImportRow } from './contract/schema/ContactImportRow';
import { BulkImportContactsRequest } from './contract/schema/BulkImportContactsRequest';
import { ContactUploadStateCountsDto } from './contract/schema/ContactUploadStateCountsDto';
import { ContactUploadApprovalDto } from './contract/schema/ContactUploadApprovalDto';
import { ContactUploadDto } from './contract/schema/ContactUploadDto';
import { ListContactUploadsResponse } from './contract/schema/ListContactUploadsResponse';
import { ApproveUploadRequest } from './contract/schema/ApproveUploadRequest';
import { LeadImportRow } from './contract/schema/LeadImportRow';
import { BulkImportLeadsRequest } from './contract/schema/BulkImportLeadsRequest';
import { FollowUpImportRow } from './contract/schema/FollowUpImportRow';
import { BulkImportFollowUpsRequest } from './contract/schema/BulkImportFollowUpsRequest';
import { OpeningPayableImportRow } from './contract/schema/OpeningPayableImportRow';
import { BulkRetryRequest } from './contract/schema/BulkRetryRequest';
import { ImportNote } from './contract/schema/ImportNote';
import { BulkLandedRow } from './contract/schema/BulkLandedRow';
import { BulkRetryAnswer } from './contract/schema/BulkRetryAnswer';
import { InboxRowEditRequest } from './contract/schema/InboxRowEditRequest';
import { BulkLandingAnswer } from './contract/schema/BulkLandingAnswer';
import { RetryHeldRowRequest } from './contract/schema/RetryHeldRowRequest';
import { RetryHeldRowAnswer } from './contract/schema/RetryHeldRowAnswer';
import { ActivateUsersRequest } from './contract/schema/ActivateUsersRequest';
import { ActivatedUserDto } from './contract/schema/ActivatedUserDto';
import { SkippedUserDto } from './contract/schema/SkippedUserDto';
import { ActivateUsersResponse } from './contract/schema/ActivateUsersResponse';
import { HandoverRequestDto } from './contract/schema/HandoverRequestDto';
import { MarkUserLeftRequest } from './contract/schema/MarkUserLeftRequest';
import { HandoverPreviewDto } from './contract/schema/HandoverPreviewDto';
import { AssignUserRoleRequest } from './contract/schema/AssignUserRoleRequest';
import { AssignUserManagerRequest } from './contract/schema/AssignUserManagerRequest';
import { ReportingChangeDto } from './contract/schema/ReportingChangeDto';
import { MemberNamesResponse } from './contract/schema/MemberNamesResponse';
import { ListReportingHistoryResponse } from './contract/schema/ListReportingHistoryResponse';
import { PlatformAccessDto } from './contract/schema/PlatformAccessDto';
import { ListPlatformAccessResponse } from './contract/schema/ListPlatformAccessResponse';
import { TransferReportsRequest } from './contract/schema/TransferReportsRequest';
import { TransferReportsResponse } from './contract/schema/TransferReportsResponse';
import { ReplaceUserPermissionOverridesRequest } from './contract/schema/ReplaceUserPermissionOverridesRequest';
import { RoleDto } from './contract/schema/RoleDto';
import { ListRolesResponse } from './contract/schema/ListRolesResponse';
import { CreateRoleRequest } from './contract/schema/CreateRoleRequest';
import { UpdateRoleRequest } from './contract/schema/UpdateRoleRequest';
import { ReplaceRolePermissionsRequest } from './contract/schema/ReplaceRolePermissionsRequest';
import { RolePermissionRequest } from './contract/schema/RolePermissionRequest';
import { SetRoleParentRequest } from './contract/schema/SetRoleParentRequest';
import { PersonDto } from './contract/schema/PersonDto';
import { ListAllTenantsResponse } from './contract/schema/ListAllTenantsResponse';
import { ListTenantsResponse } from './contract/schema/ListTenantsResponse';
import { ListPersonMembershipsResponse } from './contract/schema/ListPersonMembershipsResponse';
import { GlobalSuspendPersonRequest } from './contract/schema/GlobalSuspendPersonRequest';
import { UpdatePersonProfileRequest } from './contract/schema/UpdatePersonProfileRequest';
import { PlatformStatsDeltas } from './contract/schema/PlatformStatsDeltas';
import { PlatformStatsResponse } from './contract/schema/PlatformStatsResponse';
import { CreateImpersonationSessionRequest } from './contract/schema/CreateImpersonationSessionRequest';
import { CreateImpersonationSessionResponse } from './contract/schema/CreateImpersonationSessionResponse';
import { ReplayedImpersonationSessionResponse } from './contract/schema/ReplayedImpersonationSessionResponse';
import { ImpersonationSessionDto } from './contract/schema/ImpersonationSessionDto';
import { ListImpersonationSessionsResponse } from './contract/schema/ListImpersonationSessionsResponse';
import { RecordSearchHit } from './contract/schema/RecordSearchHit';
import { RecordSearchGroup } from './contract/schema/RecordSearchGroup';
import { RecordSearchResponse } from './contract/schema/RecordSearchResponse';
import { SearchPersonHit } from './contract/schema/SearchPersonHit';
import { SearchTenantHit } from './contract/schema/SearchTenantHit';
import { SearchResponse } from './contract/schema/SearchResponse';
import { AuditEventDto } from './contract/schema/AuditEventDto';
import { ListAuditEventsResponse } from './contract/schema/ListAuditEventsResponse';
import { CreatePermissionRequestRequest } from './contract/schema/CreatePermissionRequestRequest';
import { CreatePermissionRequestResponse } from './contract/schema/CreatePermissionRequestResponse';
import { ApprovePermissionRequestRequest } from './contract/schema/ApprovePermissionRequestRequest';
import { DenyPermissionRequestRequest } from './contract/schema/DenyPermissionRequestRequest';
import { PermissionRequestDto } from './contract/schema/PermissionRequestDto';
import { ListPermissionRequestsResponse } from './contract/schema/ListPermissionRequestsResponse';
import { CreateUnverifiedContactRequest } from './contract/schema/CreateUnverifiedContactRequest';
import { UnverifiedContactDto } from './contract/schema/UnverifiedContactDto';
import { DoNotContactDto } from './contract/schema/DoNotContactDto';
import { ContactHolderDto } from './contract/schema/ContactHolderDto';
import { ContactDetailDto } from './contract/schema/ContactDetailDto';
import { CreateUnverifiedContactWarnings } from './contract/schema/CreateUnverifiedContactWarnings';
import { CreateUnverifiedContactResponse } from './contract/schema/CreateUnverifiedContactResponse';
import { LogVerificationCallRequest } from './contract/schema/LogVerificationCallRequest';
import { LogVerificationCallResponse } from './contract/schema/LogVerificationCallResponse';
import { GstStateCode } from './contract/schema/GstStateCode';
import { CrmLeadDto } from './contract/schema/CrmLeadDto';
import { LeadContactRequest } from './contract/schema/LeadContactRequest';
import { LeadContactDto } from './contract/schema/LeadContactDto';
import { LeadContactsResponse } from './contract/schema/LeadContactsResponse';
import { CreateLeadContactResponse } from './contract/schema/CreateLeadContactResponse';
import { LeadLicenceDto } from './contract/schema/LeadLicenceDto';
import { ReplaceLeadLicencesRequest } from './contract/schema/ReplaceLeadLicencesRequest';
import { LeadLicencesResponse } from './contract/schema/LeadLicencesResponse';
import { DuplicateLeadDto } from './contract/schema/DuplicateLeadDto';
import { LeadDuplicatesResponse } from './contract/schema/LeadDuplicatesResponse';
import { MergeLeadRequest } from './contract/schema/MergeLeadRequest';
import { CustomFieldDto } from './contract/schema/CustomFieldDto';
import { WebFormSettingsDto } from './contract/schema/WebFormSettingsDto';
import { LeadSettingsDto } from './contract/schema/LeadSettingsDto';
import { SetLeadSettingsRequest } from './contract/schema/SetLeadSettingsRequest';
import { WebFormDto } from './contract/schema/WebFormDto';
import { WebEnquiryRequest } from './contract/schema/WebEnquiryRequest';
import { WebEnquiryDto } from './contract/schema/WebEnquiryDto';
import { ListWebEnquiriesResponse } from './contract/schema/ListWebEnquiriesResponse';
import { CreateCampaignRequest } from './contract/schema/CreateCampaignRequest';
import { CreateCampaignResponse } from './contract/schema/CreateCampaignResponse';
import { CampaignDto } from './contract/schema/CampaignDto';
import { CampaignResultsDto } from './contract/schema/CampaignResultsDto';
import { CampaignDetailDto } from './contract/schema/CampaignDetailDto';
import { ListCampaignsResponse } from './contract/schema/ListCampaignsResponse';
import { AddCampaignLeadsRequest } from './contract/schema/AddCampaignLeadsRequest';
import { AddCampaignLeadsResponse } from './contract/schema/AddCampaignLeadsResponse';
import { CampaignLeadDto } from './contract/schema/CampaignLeadDto';
import { ListCampaignLeadsResponse } from './contract/schema/ListCampaignLeadsResponse';
import { CreateLeadRequest } from './contract/schema/CreateLeadRequest';
import { CreateLeadResponse } from './contract/schema/CreateLeadResponse';
import { UpdateLeadRequest } from './contract/schema/UpdateLeadRequest';
import { ListLeadsResponse } from './contract/schema/ListLeadsResponse';
import { AssignLeadRequest } from './contract/schema/AssignLeadRequest';
import { AssignLeadResponse } from './contract/schema/AssignLeadResponse';
import { BulkAssignLeadsRequest } from './contract/schema/BulkAssignLeadsRequest';
import { HandoverSummaryResponse } from './contract/schema/HandoverSummaryResponse';
import { LeadReminderAssignmentDto } from './contract/schema/LeadReminderAssignmentDto';
import { ListLeadReminderAssignmentsResponse } from './contract/schema/ListLeadReminderAssignmentsResponse';
import { BulkAssignLeadsResponse } from './contract/schema/BulkAssignLeadsResponse';
import { BulkChangeStageRequest } from './contract/schema/BulkChangeStageRequest';
import { BulkChangeTemperatureRequest } from './contract/schema/BulkChangeTemperatureRequest';
import { BulkAddRemindersRequest } from './contract/schema/BulkAddRemindersRequest';
import { BulkChangeResponse } from './contract/schema/BulkChangeResponse';
import { LeadAssignmentDto } from './contract/schema/LeadAssignmentDto';
import { LeadHistoryEventDto } from './contract/schema/LeadHistoryEventDto';
import { ListLeadHistoryResponse } from './contract/schema/ListLeadHistoryResponse';
import { ListLeadAssignmentsResponse } from './contract/schema/ListLeadAssignmentsResponse';
import { LeadCallDto } from './contract/schema/LeadCallDto';
import { ListLeadCallsResponse } from './contract/schema/ListLeadCallsResponse';
import { AddLeadNoteRequest } from './contract/schema/AddLeadNoteRequest';
import { AddLeadNoteResponse } from './contract/schema/AddLeadNoteResponse';
import { LeadNoteDto } from './contract/schema/LeadNoteDto';
import { ListLeadNotesResponse } from './contract/schema/ListLeadNotesResponse';
import { BulkReassignWorkItemsRequest } from './contract/schema/BulkReassignWorkItemsRequest';
import { WorkItemAssignmentDto } from './contract/schema/WorkItemAssignmentDto';
import { ListWorkItemAssignmentsResponse } from './contract/schema/ListWorkItemAssignmentsResponse';
import { BulkReassignWorkItemsResponse } from './contract/schema/BulkReassignWorkItemsResponse';
import { TasksHandoverSummaryResponse } from './contract/schema/TasksHandoverSummaryResponse';
import { ChangeStageRequest } from './contract/schema/ChangeStageRequest';
import { ChangeTemperatureRequest } from './contract/schema/ChangeTemperatureRequest';
import { LogCallRequest } from './contract/schema/LogCallRequest';
import { LogCallResponse } from './contract/schema/LogCallResponse';
import { ReminderDto } from './contract/schema/ReminderDto';
import { ListRemindersResponse } from './contract/schema/ListRemindersResponse';
import { CreateReminderRequest } from './contract/schema/CreateReminderRequest';
import { CreateReminderResponse } from './contract/schema/CreateReminderResponse';
import { CancelReminderRequest } from './contract/schema/CancelReminderRequest';
import { RescheduleReminderRequest } from './contract/schema/RescheduleReminderRequest';
import { VerifyUnverifiedContactRequest } from './contract/schema/VerifyUnverifiedContactRequest';
import { RejectUnverifiedContactRequest } from './contract/schema/RejectUnverifiedContactRequest';
import { ListUnverifiedContactsResponse } from './contract/schema/ListUnverifiedContactsResponse';
import { DoNotContactRequest } from './contract/schema/DoNotContactRequest';
import { CallbackWindowDto } from './contract/schema/CallbackWindowDto';
import { VerificationCallDto } from './contract/schema/VerificationCallDto';
import { ListContactCallsResponse } from './contract/schema/ListContactCallsResponse';
import { QuoteDto } from './contract/schema/QuoteDto';
import { MarketplaceLeadDto } from './contract/schema/MarketplaceLeadDto';
import { BrowseMarketplaceResponse } from './contract/schema/BrowseMarketplaceResponse';
import { PurchaseLeadDto } from './contract/schema/PurchaseLeadDto';
import { PurchaseDto } from './contract/schema/PurchaseDto';
import { MarketplaceLeadDetailDto } from './contract/schema/MarketplaceLeadDetailDto';
import { RequestPurchaseBody } from './contract/schema/RequestPurchaseBody';
import { CheckoutBody } from './contract/schema/CheckoutBody';
import { CheckoutLineDto } from './contract/schema/CheckoutLineDto';
import { CheckoutResponse } from './contract/schema/CheckoutResponse';
import { DistributionRuleDto } from './contract/schema/DistributionRuleDto';
import { DistributionRulesDto } from './contract/schema/DistributionRulesDto';
import { SetDistributionRulesRequest } from './contract/schema/SetDistributionRulesRequest';
import { LeadWalletResponse } from './contract/schema/LeadWalletResponse';
import { EntitlementDto } from './contract/schema/EntitlementDto';
import { ListPurchasesResponse } from './contract/schema/ListPurchasesResponse';
import { LeadWalletEntryDto } from './contract/schema/LeadWalletEntryDto';
import { ListWalletEntriesResponse } from './contract/schema/ListWalletEntriesResponse';
import { CatalogueLeadDto } from './contract/schema/CatalogueLeadDto';
import { LeadBuyerDto } from './contract/schema/LeadBuyerDto';
import { CatalogueLeadDetailDto } from './contract/schema/CatalogueLeadDetailDto';
import { ListCatalogueResponse } from './contract/schema/ListCatalogueResponse';
import { EditListingRequest } from './contract/schema/EditListingRequest';
import { StaffReasonRequest } from './contract/schema/StaffReasonRequest';
import { ReverifyRequest } from './contract/schema/ReverifyRequest';
import { TierDto } from './contract/schema/TierDto';
import { SetTierRequest } from './contract/schema/SetTierRequest';
import { DiscountRuleDto } from './contract/schema/DiscountRuleDto';
import { SetDiscountRuleRequest } from './contract/schema/SetDiscountRuleRequest';
import { ListEntitlementsResponse } from './contract/schema/ListEntitlementsResponse';
import { SetEntitlementRequest } from './contract/schema/SetEntitlementRequest';
import { BulkImportSupplierRow } from './contract/schema/BulkImportSupplierRow';
import { BulkImportSuppliersRequest } from './contract/schema/BulkImportSuppliersRequest';
import { BulkImportOpeningPayableRow } from './contract/schema/BulkImportOpeningPayableRow';
import { BulkImportOpeningPayablesRequest } from './contract/schema/BulkImportOpeningPayablesRequest';
import { BulkImportProductRow } from './contract/schema/BulkImportProductRow';
import { BulkLandingProductsRequest } from './contract/schema/BulkLandingProductsRequest';
import { BulkImportBatchRow } from './contract/schema/BulkImportBatchRow';
import { BulkLandingBatchesRequest } from './contract/schema/BulkLandingBatchesRequest';
import { ProductDto } from './contract/schema/ProductDto';
import { CreateProductRequest } from './contract/schema/CreateProductRequest';
import { CreateProductResponse } from './contract/schema/CreateProductResponse';
import { UpdateProductRequest } from './contract/schema/UpdateProductRequest';
import { CorrectProductRequest } from './contract/schema/CorrectProductRequest';
import { BulkProductsRequest } from './contract/schema/BulkProductsRequest';
import { BulkProductsResponse } from './contract/schema/BulkProductsResponse';
import { ProductCategoryDto } from './contract/schema/ProductCategoryDto';
import { ListProductCategoriesResponse } from './contract/schema/ListProductCategoriesResponse';
import { ListProductsResponse } from './contract/schema/ListProductsResponse';
import { BatchDto } from './contract/schema/BatchDto';
import { BlockBatchRequest } from './contract/schema/BlockBatchRequest';
import { CorrectBatchRequest } from './contract/schema/CorrectBatchRequest';
import { AddBatchRequest } from './contract/schema/AddBatchRequest';
import { FillBatchRequest } from './contract/schema/FillBatchRequest';
import { AddBatchResponse } from './contract/schema/AddBatchResponse';
import { FefoBatchesResponse } from './contract/schema/FefoBatchesResponse';
import { PickingLineDto } from './contract/schema/PickingLineDto';
import { PickingListResponse } from './contract/schema/PickingListResponse';
import { ListBatchesResponse } from './contract/schema/ListBatchesResponse';
import { BatchRegisterRowDto } from './contract/schema/BatchRegisterRowDto';
import { ListBatchRegisterResponse } from './contract/schema/ListBatchRegisterResponse';
import { MovementDto } from './contract/schema/MovementDto';
import { ProductMovementDto } from './contract/schema/ProductMovementDto';
import { MovementRegisterRowDto } from './contract/schema/MovementRegisterRowDto';
import { ListMovementRegisterResponse } from './contract/schema/ListMovementRegisterResponse';
import { ListProductMovementsResponse } from './contract/schema/ListProductMovementsResponse';
import { LogMovementRequest } from './contract/schema/LogMovementRequest';
import { RequestStockChangeRequest } from './contract/schema/RequestStockChangeRequest';
import { ReverseRequest } from './contract/schema/ReverseRequest';
import { ReverseMovementResponse } from './contract/schema/ReverseMovementResponse';
import { ReverseStockCountResponse } from './contract/schema/ReverseStockCountResponse';
import { RejectStockChangeRequest } from './contract/schema/RejectStockChangeRequest';
import { CreatedStockChangeResponse } from './contract/schema/CreatedStockChangeResponse';
import { StockChangeDto } from './contract/schema/StockChangeDto';
import { ListStockChangesResponse } from './contract/schema/ListStockChangesResponse';
import { EnterStockCountRequest } from './contract/schema/EnterStockCountRequest';
import { ReturnStockCountRequest } from './contract/schema/ReturnStockCountRequest';
import { CreatedStockCountResponse } from './contract/schema/CreatedStockCountResponse';
import { StockCountLineDto } from './contract/schema/StockCountLineDto';
import { StockCountDto } from './contract/schema/StockCountDto';
import { ListStockCountsResponse } from './contract/schema/ListStockCountsResponse';
import { LogMovementResponse } from './contract/schema/LogMovementResponse';
import { ListMovementsResponse } from './contract/schema/ListMovementsResponse';
import { LoseLeadRequest } from './contract/schema/LoseLeadRequest';
import { WorkItemDto } from './contract/schema/WorkItemDto';
import { ListWorkItemsResponse } from './contract/schema/ListWorkItemsResponse';
import { CreateWorkItemRequest } from './contract/schema/CreateWorkItemRequest';
import { SubmitWorkItemRequest } from './contract/schema/SubmitWorkItemRequest';
import { ReviewDecisionRequest } from './contract/schema/ReviewDecisionRequest';
import { WorkItemReviewDto } from './contract/schema/WorkItemReviewDto';
import { ListWorkItemReviewsResponse } from './contract/schema/ListWorkItemReviewsResponse';
import { TaskRecurrenceDto } from './contract/schema/TaskRecurrenceDto';
import { TaskSeriesRequest } from './contract/schema/TaskSeriesRequest';
import { TaskSeriesDto } from './contract/schema/TaskSeriesDto';
import { CreateTaskSeriesResponse } from './contract/schema/CreateTaskSeriesResponse';
import { ListTaskSeriesResponse } from './contract/schema/ListTaskSeriesResponse';
import { CreateWorkItemResponse } from './contract/schema/CreateWorkItemResponse';
import { CancelWorkItemRequest } from './contract/schema/CancelWorkItemRequest';
import { ReassignWorkItemRequest } from './contract/schema/ReassignWorkItemRequest';
import { DashboardResponse } from './contract/schema/DashboardResponse';
import { EwayBillDto } from './contract/schema/EwayBillDto';
import { ConsignmentNoteDto } from './contract/schema/ConsignmentNoteDto';
import { ListConsignmentNotesResponse } from './contract/schema/ListConsignmentNotesResponse';
import { RecordEwayBillRequest } from './contract/schema/RecordEwayBillRequest';
import { CreateConsignmentNoteRequest } from './contract/schema/CreateConsignmentNoteRequest';
import { CreateConsignmentNoteResponse } from './contract/schema/CreateConsignmentNoteResponse';
import { BulkDispatchRequest } from './contract/schema/BulkDispatchRequest';
import { BulkDispatchResponse } from './contract/schema/BulkDispatchResponse';
import { MarkDispatchedRequest } from './contract/schema/MarkDispatchedRequest';
import { AmendShipmentRequest } from './contract/schema/AmendShipmentRequest';
import { CorrectStatusRequest } from './contract/schema/CorrectStatusRequest';
import { MarkFailedRequest } from './contract/schema/MarkFailedRequest';
import { CreateSchemeRequest } from './contract/schema/CreateSchemeRequest';
import { CreateSchemeResponse } from './contract/schema/CreateSchemeResponse';
import { UpdateSchemeRequest } from './contract/schema/UpdateSchemeRequest';
import { SchemeDto } from './contract/schema/SchemeDto';
import { CreatePriceListRequest } from './contract/schema/CreatePriceListRequest';
import { UpdatePriceListRequest } from './contract/schema/UpdatePriceListRequest';
import { SetPriceListItemsRequest } from './contract/schema/SetPriceListItemsRequest';
import { PriceListVersionRequest } from './contract/schema/PriceListVersionRequest';
import { PriceListDto } from './contract/schema/PriceListDto';
import { PriceListListResponse } from './contract/schema/PriceListListResponse';
import { PriceListDetailDto } from './contract/schema/PriceListDetailDto';
import { SchemeListResponse } from './contract/schema/SchemeListResponse';
import { SchemeDetailDto } from './contract/schema/SchemeDetailDto';
import { ApplicableSchemesResponse } from './contract/schema/ApplicableSchemesResponse';
import { OrderLineItemDto } from './contract/schema/OrderLineItemDto';
import { QuotationLineRequest } from './contract/schema/QuotationLineRequest';
import { CreateQuotationRequest } from './contract/schema/CreateQuotationRequest';
import { QuotationDiscount } from './contract/schema/QuotationDiscount';
import { QuotationPricingRulesDto } from './contract/schema/QuotationPricingRulesDto';
import { RequestDiscountApprovalRequest } from './contract/schema/RequestDiscountApprovalRequest';
import { CreatedIdResponse } from './contract/schema/CreatedIdResponse';
import { PostWriteOffRequest } from './contract/schema/PostWriteOffRequest';
import { PostWriteOffResponse } from './contract/schema/PostWriteOffResponse';
import { WriteOffDto } from './contract/schema/WriteOffDto';
import { ReverseRefundRequest } from './contract/schema/ReverseRefundRequest';
import { ReverseWriteOffRequest } from './contract/schema/ReverseWriteOffRequest';
import { ListWriteOffsResponse } from './contract/schema/ListWriteOffsResponse';
import { BulkApproveRequest } from './contract/schema/BulkApproveRequest';
import { BulkApproveResponse } from './contract/schema/BulkApproveResponse';
import { ApprovalDto } from './contract/schema/ApprovalDto';
import { ListApprovalsResponse } from './contract/schema/ListApprovalsResponse';
import { RejectApprovalRequest } from './contract/schema/RejectApprovalRequest';
import { CreateQuotationResponse } from './contract/schema/CreateQuotationResponse';
import { ReviseQuotationRequest } from './contract/schema/ReviseQuotationRequest';
import { RejectQuotationRequest } from './contract/schema/RejectQuotationRequest';
import { ApproveQuotationResponse } from './contract/schema/ApproveQuotationResponse';
import { QuotationDto } from './contract/schema/QuotationDto';
import { ListQuotationsResponse } from './contract/schema/ListQuotationsResponse';
import { StockShortfallDto } from './contract/schema/StockShortfallDto';
import { StockGapDto } from './contract/schema/StockGapDto';
import { OrderStockDto } from './contract/schema/OrderStockDto';
import { OrderReceivableDto } from './contract/schema/OrderReceivableDto';
import { OrderTokenDto } from './contract/schema/OrderTokenDto';
import { StalledReceiptDto } from './contract/schema/StalledReceiptDto';
import { ReceiptEffectDto } from './contract/schema/ReceiptEffectDto';
import { CancellationDto } from './contract/schema/CancellationDto';
import { HeldMoneyDto } from './contract/schema/HeldMoneyDto';
import { OrderAdvanceDto } from './contract/schema/OrderAdvanceDto';
import { OrderDispatchGateDto } from './contract/schema/OrderDispatchGateDto';
import { OrderDto } from './contract/schema/OrderDto';
import { ListOrdersResponse } from './contract/schema/ListOrdersResponse';
import { DataCompleteness } from './contract/schema/DataCompleteness';
import { HomeLayout } from './contract/schema/HomeLayout';
import { HomeDrill } from './contract/schema/HomeDrill';
import { HomePeekRow } from './contract/schema/HomePeekRow';
import { HomeSubject } from './contract/schema/HomeSubject';
import { HomeRow } from './contract/schema/HomeRow';
import { HomeMemberFigure } from './contract/schema/HomeMemberFigure';
import { HomePlace } from './contract/schema/HomePlace';
import { HomeChequeTotal } from './contract/schema/HomeChequeTotal';
import { HomeSummary } from './contract/schema/HomeSummary';
import { SalesTargetProduct } from './contract/schema/SalesTargetProduct';
import { SalesTargetNode } from './contract/schema/SalesTargetNode';
import { SalesTargetsResponse } from './contract/schema/SalesTargetsResponse';
import { SetSalesTargetLine } from './contract/schema/SetSalesTargetLine';
import { SetSalesTargetPlan } from './contract/schema/SetSalesTargetPlan';
import { ActivityTargetsMember } from './contract/schema/ActivityTargetsMember';
import { ActivityTargetsResponse } from './contract/schema/ActivityTargetsResponse';
import { SetActivityTargetsRequest } from './contract/schema/SetActivityTargetsRequest';
import { SetSalesTargetsRequest } from './contract/schema/SetSalesTargetsRequest';
import { SetSalesTargetMonthPlan } from './contract/schema/SetSalesTargetMonthPlan';
import { SetSalesTargetMonthsRequest } from './contract/schema/SetSalesTargetMonthsRequest';
import { SalesTargetVersion } from './contract/schema/SalesTargetVersion';
import { SalesTargetHistoryResponse } from './contract/schema/SalesTargetHistoryResponse';
import { PackOrderRequest } from './contract/schema/PackOrderRequest';
import { InvoiceOrderResponse } from './contract/schema/InvoiceOrderResponse';
import { RefundInstruction } from './contract/schema/RefundInstruction';
import { CancelOrderRequest } from './contract/schema/CancelOrderRequest';
import { ApplicationLineDto } from './contract/schema/ApplicationLineDto';
import { RecordReceiptRequest } from './contract/schema/RecordReceiptRequest';
import { CreatedNumberResponse } from './contract/schema/CreatedNumberResponse';
import { ReceiptRowDto } from './contract/schema/ReceiptRowDto';
import { ListReceiptsResponse } from './contract/schema/ListReceiptsResponse';
import { CreditApplicationDto } from './contract/schema/CreditApplicationDto';
import { ListCreditApplicationsResponse } from './contract/schema/ListCreditApplicationsResponse';
import { CustomerCreditsDto } from './contract/schema/CustomerCreditsDto';
import { StatementEntryDto } from './contract/schema/StatementEntryDto';
import { StatementBillDto } from './contract/schema/StatementBillDto';
import { CustomerStatementDto } from './contract/schema/CustomerStatementDto';
import { ImportCreditPreviewDto } from './contract/schema/ImportCreditPreviewDto';
import { ApplyImportCreditsRequest } from './contract/schema/ApplyImportCreditsRequest';
import { ApplyImportCreditsResponse } from './contract/schema/ApplyImportCreditsResponse';
import { EffectDismissalDto } from './contract/schema/EffectDismissalDto';
import { OrderEffectDto } from './contract/schema/OrderEffectDto';
import { DismissOrderEffectRequest } from './contract/schema/DismissOrderEffectRequest';
import { AdvanceRefundDto } from './contract/schema/AdvanceRefundDto';
import { ReceiptCancelDto } from './contract/schema/ReceiptCancelDto';
import { ReceiptDto } from './contract/schema/ReceiptDto';
import { CancelReceiptRequest } from './contract/schema/CancelReceiptRequest';
import { RefundAdvanceRequest } from './contract/schema/RefundAdvanceRequest';
import { CreditReasonRequest } from './contract/schema/CreditReasonRequest';
import { ApplyCreditRequest } from './contract/schema/ApplyCreditRequest';
import { RecordPaymentRequest } from './contract/schema/RecordPaymentRequest';
import { RecordPaymentResponse } from './contract/schema/RecordPaymentResponse';
import { CreditNoteReturnDto } from './contract/schema/CreditNoteReturnDto';
import { MintCreditNoteRequest } from './contract/schema/MintCreditNoteRequest';
import { MintOpeningCreditNoteRequest } from './contract/schema/MintOpeningCreditNoteRequest';
import { MintCreditNoteResponse } from './contract/schema/MintCreditNoteResponse';
import { ReverseCreditNoteRequest } from './contract/schema/ReverseCreditNoteRequest';
import { ReverseCreditNoteResponse } from './contract/schema/ReverseCreditNoteResponse';
import { PaymentDto } from './contract/schema/PaymentDto';
import { ListPaymentsResponse } from './contract/schema/ListPaymentsResponse';
import { ReceivableDto } from './contract/schema/ReceivableDto';
import { CreditNoteLineDto } from './contract/schema/CreditNoteLineDto';
import { CreditNoteRestockDto } from './contract/schema/CreditNoteRestockDto';
import { CreditNoteDto } from './contract/schema/CreditNoteDto';
import { OpeningReceivableDto } from './contract/schema/OpeningReceivableDto';
import { OpeningPayableDto } from './contract/schema/OpeningPayableDto';
import { FillOpeningBillNumberRequest } from './contract/schema/FillOpeningBillNumberRequest';
import { PaymentReminderDto } from './contract/schema/PaymentReminderDto';
import { ReceivableDetailDto } from './contract/schema/ReceivableDetailDto';
import { ListReceivablesResponse } from './contract/schema/ListReceivablesResponse';
import { InvoiceRowDto } from './contract/schema/InvoiceRowDto';
import { ListInvoicesResponse } from './contract/schema/ListInvoicesResponse';
import { ConfirmOrderRequest } from './contract/schema/ConfirmOrderRequest';
import { CustomerAccountRowDto } from './contract/schema/CustomerAccountRowDto';
import { ListCustomerAccountsResponse } from './contract/schema/ListCustomerAccountsResponse';
import { CustomerAccountDto } from './contract/schema/CustomerAccountDto';
import { SetCustomerAccountRequest } from './contract/schema/SetCustomerAccountRequest';
import { ChangeDueDateRequest } from './contract/schema/ChangeDueDateRequest';
import { LogReminderRequest } from './contract/schema/LogReminderRequest';
import { DepositSlipChequeDto } from './contract/schema/DepositSlipChequeDto';
import { DepositSlipDto } from './contract/schema/DepositSlipDto';
import { ListDepositSlipsResponse } from './contract/schema/ListDepositSlipsResponse';
import { CreateDepositSlipRequest } from './contract/schema/CreateDepositSlipRequest';
import { SetDepositSlipChequesRequest } from './contract/schema/SetDepositSlipChequesRequest';
import { DepositSlipDayRequest } from './contract/schema/DepositSlipDayRequest';
import { BankAccountDto } from './contract/schema/BankAccountDto';
import { ListBankAccountsResponse } from './contract/schema/ListBankAccountsResponse';
import { BankAccountRequest } from './contract/schema/BankAccountRequest';
import { DocumentSettingsFields } from './contract/schema/DocumentSettingsFields';
import { PrintBankAccountDto } from './contract/schema/PrintBankAccountDto';
import { DocumentSettingsDto } from './contract/schema/DocumentSettingsDto';
import { SaveDocumentSettingsRequest } from './contract/schema/SaveDocumentSettingsRequest';
import { ChequeAllocationDto } from './contract/schema/ChequeAllocationDto';
import { ChequeReturnDto } from './contract/schema/ChequeReturnDto';
import { ChequeCorrectionDto } from './contract/schema/ChequeCorrectionDto';
import { UndoChequeStepRequest } from './contract/schema/UndoChequeStepRequest';
import { ChequeLegalDto } from './contract/schema/ChequeLegalDto';
import { ChequeDto } from './contract/schema/ChequeDto';
import { ListChequesResponse } from './contract/schema/ListChequesResponse';
import { RecordChequeRequest } from './contract/schema/RecordChequeRequest';
import { ChequeSeriesItem } from './contract/schema/ChequeSeriesItem';
import { RecordChequeSeriesRequest } from './contract/schema/RecordChequeSeriesRequest';
import { RecordChequeSeriesResponse } from './contract/schema/RecordChequeSeriesResponse';
import { SetChequeAllocationsRequest } from './contract/schema/SetChequeAllocationsRequest';
import { ChequeDayRequest } from './contract/schema/ChequeDayRequest';
import { BounceChequeRequest } from './contract/schema/BounceChequeRequest';
import { ReturnChequeRequest } from './contract/schema/ReturnChequeRequest';
import { ChequeComplaintRequest } from './contract/schema/ChequeComplaintRequest';
import { ChequeNoticeRequest } from './contract/schema/ChequeNoticeRequest';
import { CreditNoteDetailDto } from './contract/schema/CreditNoteDetailDto';
import { ListCreditNotesResponse } from './contract/schema/ListCreditNotesResponse';
import { InvoiceTaxLineDto } from './contract/schema/InvoiceTaxLineDto';
import { InvoiceDto } from './contract/schema/InvoiceDto';
import { ListNotificationPreferencesResponse } from './contract/schema/ListNotificationPreferencesResponse';
import { SetNotificationPreferenceRequest } from './contract/schema/SetNotificationPreferenceRequest';
import { NotificationDto } from './contract/schema/NotificationDto';
import { ListNotificationsResponse } from './contract/schema/ListNotificationsResponse';
import { UnreadCountResponse } from './contract/schema/UnreadCountResponse';
import { MarkAllReadResponse } from './contract/schema/MarkAllReadResponse';
import { PurchaseCreatedResponse } from './contract/schema/PurchaseCreatedResponse';
import { PurchaseReceiptFailure } from './contract/schema/PurchaseReceiptFailure';
import { PurchaseReceiptCancellation } from './contract/schema/PurchaseReceiptCancellation';
import { PurchaseDebitNoteFailure } from './contract/schema/PurchaseDebitNoteFailure';
import { PurchaseLinkedDoc } from './contract/schema/PurchaseLinkedDoc';
import { PurchaseSupplierRequest } from './contract/schema/PurchaseSupplierRequest';
import { PurchaseSupplier } from './contract/schema/PurchaseSupplier';
import { PurchaseSupplierRow } from './contract/schema/PurchaseSupplierRow';
import { PurchaseSupplierPage } from './contract/schema/PurchaseSupplierPage';
import { PurchaseSupplierOptions } from './contract/schema/PurchaseSupplierOptions';
import { PurchaseLedgerPage } from './contract/schema/PurchaseLedgerPage';
import { PurchaseMaterialRequest } from './contract/schema/PurchaseMaterialRequest';
import { PurchaseMaterialAdjustRequest } from './contract/schema/PurchaseMaterialAdjustRequest';
import { PurchaseMaterial } from './contract/schema/PurchaseMaterial';
import { PurchaseMaterialPage } from './contract/schema/PurchaseMaterialPage';
import { PurchaseMaterialOptions } from './contract/schema/PurchaseMaterialOptions';
import { PurchaseMovementPage } from './contract/schema/PurchaseMovementPage';
import { PurchaseBillVersionRequest } from './contract/schema/PurchaseBillVersionRequest';
import { PurchaseReasonRequest } from './contract/schema/PurchaseReasonRequest';
import { PurchaseOrderLineRequest } from './contract/schema/PurchaseOrderLineRequest';
import { PurchaseOrderRequest } from './contract/schema/PurchaseOrderRequest';
import { PurchaseOrderEditRequest } from './contract/schema/PurchaseOrderEditRequest';
import { PurchaseOrderLine } from './contract/schema/PurchaseOrderLine';
import { PurchaseOrder } from './contract/schema/PurchaseOrder';
import { PurchaseOrderRow } from './contract/schema/PurchaseOrderRow';
import { PurchaseOrderPage } from './contract/schema/PurchaseOrderPage';
import { PurchaseReceiptLineRequest } from './contract/schema/PurchaseReceiptLineRequest';
import { PurchaseGoodsReceiptRequest } from './contract/schema/PurchaseGoodsReceiptRequest';
import { PurchaseReceiptLine } from './contract/schema/PurchaseReceiptLine';
import { PurchaseGoodsReceipt } from './contract/schema/PurchaseGoodsReceipt';
import { PurchaseGoodsReceiptPage } from './contract/schema/PurchaseGoodsReceiptPage';
import { PurchaseBillLineRequest } from './contract/schema/PurchaseBillLineRequest';
import { PurchaseBillChargeRequest } from './contract/schema/PurchaseBillChargeRequest';
import { PurchaseBillRequest } from './contract/schema/PurchaseBillRequest';
import { PurchaseBillCharge } from './contract/schema/PurchaseBillCharge';
import { PurchaseBillComputedParts } from './contract/schema/PurchaseBillComputedParts';
import { PurchaseBillLine } from './contract/schema/PurchaseBillLine';
import { PurchaseBillPreviewRequest } from './contract/schema/PurchaseBillPreviewRequest';
import { PurchaseBillPreview } from './contract/schema/PurchaseBillPreview';
import { PurchaseBill } from './contract/schema/PurchaseBill';
import { PurchaseBillPage } from './contract/schema/PurchaseBillPage';
import { PurchasePayableRow } from './contract/schema/PurchasePayableRow';
import { PurchasePayablePage } from './contract/schema/PurchasePayablePage';
import { PurchaseBucket } from './contract/schema/PurchaseBucket';
import { PurchaseAgeing } from './contract/schema/PurchaseAgeing';
import { PurchaseCreditApplication } from './contract/schema/PurchaseCreditApplication';
import { PurchaseCreditApplicationPage } from './contract/schema/PurchaseCreditApplicationPage';
import { PurchaseSupplierCredits } from './contract/schema/PurchaseSupplierCredits';
import { PurchaseApplicationLine } from './contract/schema/PurchaseApplicationLine';
import { PurchaseCreditApplicationRequest } from './contract/schema/PurchaseCreditApplicationRequest';
import { PurchasePaymentRequest } from './contract/schema/PurchasePaymentRequest';
import { PurchasePayment } from './contract/schema/PurchasePayment';
import { PurchasePaymentPage } from './contract/schema/PurchasePaymentPage';
import { PurchaseDebitNoteLine } from './contract/schema/PurchaseDebitNoteLine';
import { PurchaseDebitNoteLineRequest } from './contract/schema/PurchaseDebitNoteLineRequest';
import { PurchaseDebitNoteRequest } from './contract/schema/PurchaseDebitNoteRequest';
import { PurchaseCreditNoteTaxRequest } from './contract/schema/PurchaseCreditNoteTaxRequest';
import { PurchaseCreditNoteRequest } from './contract/schema/PurchaseCreditNoteRequest';
import { PurchaseCreditNoteTax } from './contract/schema/PurchaseCreditNoteTax';
import { PurchaseDebitNote } from './contract/schema/PurchaseDebitNote';
import { PurchaseDebitNotePage } from './contract/schema/PurchaseDebitNotePage';
import { PurchaseChallanLineRequest } from './contract/schema/PurchaseChallanLineRequest';
import { PurchaseChallanRequest } from './contract/schema/PurchaseChallanRequest';
import { PurchaseChallanReceiptLine } from './contract/schema/PurchaseChallanReceiptLine';
import { PurchaseChallanReceiptRequest } from './contract/schema/PurchaseChallanReceiptRequest';
import { PurchaseChallanLine } from './contract/schema/PurchaseChallanLine';
import { PurchaseChallanReceipt } from './contract/schema/PurchaseChallanReceipt';
import { PurchaseChallan } from './contract/schema/PurchaseChallan';
import { PurchaseChallanPage } from './contract/schema/PurchaseChallanPage';
import { PurchaseBalances } from './contract/schema/PurchaseBalances';
import { PurchaseItc04 } from './contract/schema/PurchaseItc04';
import { PurchaseSummary } from './contract/schema/PurchaseSummary';

export {
	PrintImage,
	PrintLicence,
	PrintLetterhead,
	PrintParty,
	PrintBatch,
	PrintLine,
	PrintSlipLine,
	PrintTaxRow,
	PrintTotals,
	PrintPayment,
	PrintTerms,
	PrintMeta,
	PrintSheet,
	PrintInvoice,
	PrintCreditLine,
	PrintCreditNote,
	PrintApplication,
	PrintReceipt,
	PrintPackingSlip,
	PrintPurchaseOrderLine,
	PrintPurchaseOrder,
	PrintDebitNoteLine,
	PrintDebitNote,
	PrintBankAccount,
	PrintSlipCheque,
	PrintDepositSlip,
	PrintJobWorkLine,
	PrintJobWorkChallan,
	PrintBalance,
	PrintStatementRow,
	PrintStatementBill,
	PrintCustomerStatement,
	PrintDocument,
	SalesBasis,
	ActivityMetrics,
	LeaderboardMetric,
	ActivityTargetValues,
	ActivityTargetChanges,
	ActivityChanges,
	GrowthFigures,
	GrowthChanges,
	PeriodRange,
	MonthRange,
	Performance,
	Compared,
	ScorecardNode,
	Scorecards,
	MemberScorecard,
	Leaderboard,
	GrowthMonth,
	Growth,
	EmployeeDocument,
	WorkdayPolicyDto,
	PatchWorkdayPolicyRequest,
	HolidayDto,
	DayNoteRequest,
	TodayDto,
	AttendanceDayDto,
	ListAttendanceDaysResponse,
	CreatedCorrectionResponse,
	RequestCorrectionRequest,
	RejectCorrectionRequest,
	CorrectionDto,
	ListCorrectionsResponse,
	SignInDto,
	ListSignInsResponse,
	AttendanceDayDetailDto,
	PeopleDayCounts,
	ReportDecisionDto,
	DailyReportDto,
	ReportTodayDto,
	CreateReportRequest,
	EditReportRequest,
	DecisionCommentRequest,
	CreatedReportResponse,
	ListReportsResponse,
	ReviewDto,
	ReviewContentRequest,
	CreateReviewRequest,
	CreatedReviewResponse,
	ListReviewsResponse,
	RegisterMemberDto,
	ReviewBoardRowDto,
	ReviewBoardResponse,
	ReportTallyDto,
	MonthTotalsDto,
	ReviewMonthSummaryDto,
	TeamSummaryDto,
	TeamTasksDto,
	TeamRowDto,
	TeamTodayResponse,
	DayRegisterRowDto,
	DayRegisterSummaryDto,
	DayRegisterResponse,
	MonthDayDto,
	MonthRowDto,
	MonthSummaryDto,
	MonthRegisterResponse,
	LeaveTypeDto,
	ListLeaveTypesResponse,
	CreateLeaveTypeRequest,
	PatchLeaveTypeRequest,
	CreatedLeaveTypeResponse,
	LeaveHolidayDto,
	LeavePreviewDto,
	ApplyLeaveRequest,
	CreatedLeaveRequestResponse,
	LeaveDecisionRequest,
	LeaveRequestDto,
	LeaveBalanceDto,
	LeaveRequestDetailDto,
	ListLeaveRequestsResponse,
	LeaveBalancesResponse,
	LeaveAdjustmentRequest,
	LeaveBalanceRegisterRowDto,
	LeaveBalanceRegisterResponse,
	ListHolidaysResponse,
	CreateHolidayRequest,
	CreatedHolidayResponse,
	RenameHolidayRequest,
	DeactivateHolidayRequest,
	ExportFormat,
	Gstr1Section,
	ReportRef,
	ReportColumn,
	Report,
	CompanyOptionDto,
	ErrorResponse,
	RowCapProblem,
	FileCreated,
	CreatedShareLinkDto,
	ReplayedShareLinkDto,
	ShareLinkDto,
	ShareLinkListDto,
	FileDto,
	StatusCounts,
	CreditHoldProblem,
	BelowAdvanceProblem,
	ChequeInHandDto,
	ChequesInHandProblem,
	ListSort,
	CompanyGstRateDto,
	CompanyScheduleClassDto,
	CompanyApprovalTierLimits,
	CompanyCommercePolicy,
	CompanySettingOption,
	CompanySettingsDto,
	PatchCompanySettingsRequest,
	CompanySettingsHistoryEntry,
	ImportKind,
	ImportRowKind,
	ImportStatus,
	ImportLogEntry,
	ListImportsResponse,
	InboxRowStatus,
	BulkLandingReason,
	InboxRowSummary,
	InboxChild,
	InboxRow,
	ListInboxResponse,
	DismissInboxRowRequest,
	ListCompanySettingsHistoryResponse,
	CompanyScheduleClassesDto,
	CreateCompanyScheduleClassRequest,
	PatchCompanyScheduleClassRequest,
	CompanyScheduleClassStatusRequest,
	CompanyGstRateChangedDto,
	ListCompanyGstRatesResponse,
	CreateCompanyGstRateRequest,
	PatchCompanyGstRateRequest,
	CaptchaChallenge,
	LoginRequest,
	LoginResponse,
	CompanyChoiceRequiredProblem,
	CompanyChoiceListRequest,
	CompanyChoiceListResponse,
	CompanyChoiceRequest,
	MfaCode,
	MfaCodeRequest,
	MfaTokenRequest,
	MfaSecretResponse,
	MfaChallengeProblem,
	CompanyChoiceDto,
	MfaEnrolmentConfirmationResponse,
	MfaCodeOnlyRequest,
	StepUpResponse,
	MeMfaResponse,
	RecoveryCodesResponse,
	MfaResetRequest,
	CapabilitiesMfa,
	SwitchCompanyRequest,
	RefreshRequest,
	LogoutRequest,
	ChangePasswordRequest,
	PlatformResetPasswordRequest,
	TemporaryPasswordResponse,
	ReactivateUserResponse,
	ChangeUserEmailRequest,
	CreateEmailChangeRequestRequest,
	DenyEmailChangeRequestRequest,
	EmailChangeRequestDto,
	ListEmailChangeRequestsResponse,
	PreferencesRequest,
	SavedViewDto,
	SavedViewListDto,
	CreateSavedViewRequest,
	SavedViewCreatedDto,
	UpdateSavedViewRequest,
	SetDefaultSavedViewRequest,
	PreferencesDto,
	CapabilityRoleDto,
	PasswordRulesDto,
	ImpersonationContextDto,
	CapabilitiesDto,
	SessionDto,
	ListSessionsResponse,
	RevokeAllSessionsRequest,
	RevokeAllSessionsResponse,
	RegisterTenantRequest,
	RegisterTenantResponse,
	AdminAddressDto,
	PasswordPolicyDto,
	MissingFieldGap,
	TenantDto,
	UpdateTenantProfileRequest,
	UpdateTenantStatutoryRequest,
	DrugLicenceDto,
	DrugLicenceListResponse,
	CreatedDrugLicenceResponse,
	AddDrugLicenceRequest,
	EditDrugLicenceRequest,
	AdminAddressInput,
	UpdateTenantAdminContactRequest,
	UpdateTenantSettingsRequest,
	UpdateTenantDisplayPreferencesRequest,
	SuspendTenantRequest,
	GrantedOverrideDto,
	UserPermissionOverridesDto,
	UserHandoverDto,
	UserDto,
	MemberHitDto,
	SearchMembersResponse,
	ListUsersResponse,
	CreateUserRequest,
	CreateUserResponse,
	SetEmploymentRequest,
	UpdateUserProfileRequest,
	SwitchOffUserRequest,
	BulkImportUserRow,
	BulkImportUsersRequest,
	BulkImportRowResult,
	BulkImportAnswer,
	ImportChunkRefusedProblem,
	BulkAssumeTaken,
	CustomerAccountImportRow,
	BulkImportCustomerAccountsRequest,
	OpeningReceivableImportRow,
	BulkImportOpeningReceivablesRequest,
	CustomerImportRow,
	BulkImportCustomersRequest,
	ContactImportRow,
	BulkImportContactsRequest,
	ContactUploadStateCountsDto,
	ContactUploadApprovalDto,
	ContactUploadDto,
	ListContactUploadsResponse,
	ApproveUploadRequest,
	LeadImportRow,
	BulkImportLeadsRequest,
	FollowUpImportRow,
	BulkImportFollowUpsRequest,
	OpeningPayableImportRow,
	BulkRetryRequest,
	ImportNote,
	BulkLandedRow,
	BulkRetryAnswer,
	InboxRowEditRequest,
	BulkLandingAnswer,
	RetryHeldRowRequest,
	RetryHeldRowAnswer,
	ActivateUsersRequest,
	ActivatedUserDto,
	SkippedUserDto,
	ActivateUsersResponse,
	HandoverRequestDto,
	MarkUserLeftRequest,
	HandoverPreviewDto,
	AssignUserRoleRequest,
	AssignUserManagerRequest,
	ReportingChangeDto,
	MemberNamesResponse,
	ListReportingHistoryResponse,
	PlatformAccessDto,
	ListPlatformAccessResponse,
	TransferReportsRequest,
	TransferReportsResponse,
	ReplaceUserPermissionOverridesRequest,
	RoleDto,
	ListRolesResponse,
	CreateRoleRequest,
	UpdateRoleRequest,
	ReplaceRolePermissionsRequest,
	RolePermissionRequest,
	SetRoleParentRequest,
	PersonDto,
	ListAllTenantsResponse,
	ListTenantsResponse,
	ListPersonMembershipsResponse,
	GlobalSuspendPersonRequest,
	UpdatePersonProfileRequest,
	PlatformStatsDeltas,
	PlatformStatsResponse,
	CreateImpersonationSessionRequest,
	CreateImpersonationSessionResponse,
	ReplayedImpersonationSessionResponse,
	ImpersonationSessionDto,
	ListImpersonationSessionsResponse,
	RecordSearchHit,
	RecordSearchGroup,
	RecordSearchResponse,
	SearchPersonHit,
	SearchTenantHit,
	SearchResponse,
	AuditEventDto,
	ListAuditEventsResponse,
	CreatePermissionRequestRequest,
	CreatePermissionRequestResponse,
	ApprovePermissionRequestRequest,
	DenyPermissionRequestRequest,
	PermissionRequestDto,
	ListPermissionRequestsResponse,
	CreateUnverifiedContactRequest,
	UnverifiedContactDto,
	DoNotContactDto,
	ContactHolderDto,
	ContactDetailDto,
	CreateUnverifiedContactWarnings,
	CreateUnverifiedContactResponse,
	LogVerificationCallRequest,
	LogVerificationCallResponse,
	GstStateCode,
	CrmLeadDto,
	LeadContactRequest,
	LeadContactDto,
	LeadContactsResponse,
	CreateLeadContactResponse,
	LeadLicenceDto,
	ReplaceLeadLicencesRequest,
	LeadLicencesResponse,
	DuplicateLeadDto,
	LeadDuplicatesResponse,
	MergeLeadRequest,
	CustomFieldDto,
	WebFormSettingsDto,
	LeadSettingsDto,
	SetLeadSettingsRequest,
	WebFormDto,
	WebEnquiryRequest,
	WebEnquiryDto,
	ListWebEnquiriesResponse,
	CreateCampaignRequest,
	CreateCampaignResponse,
	CampaignDto,
	CampaignResultsDto,
	CampaignDetailDto,
	ListCampaignsResponse,
	AddCampaignLeadsRequest,
	AddCampaignLeadsResponse,
	CampaignLeadDto,
	ListCampaignLeadsResponse,
	CreateLeadRequest,
	CreateLeadResponse,
	UpdateLeadRequest,
	ListLeadsResponse,
	AssignLeadRequest,
	AssignLeadResponse,
	BulkAssignLeadsRequest,
	HandoverSummaryResponse,
	LeadReminderAssignmentDto,
	ListLeadReminderAssignmentsResponse,
	BulkAssignLeadsResponse,
	BulkChangeStageRequest,
	BulkChangeTemperatureRequest,
	BulkAddRemindersRequest,
	BulkChangeResponse,
	LeadAssignmentDto,
	LeadHistoryEventDto,
	ListLeadHistoryResponse,
	ListLeadAssignmentsResponse,
	LeadCallDto,
	ListLeadCallsResponse,
	AddLeadNoteRequest,
	AddLeadNoteResponse,
	LeadNoteDto,
	ListLeadNotesResponse,
	BulkReassignWorkItemsRequest,
	WorkItemAssignmentDto,
	ListWorkItemAssignmentsResponse,
	BulkReassignWorkItemsResponse,
	TasksHandoverSummaryResponse,
	ChangeStageRequest,
	ChangeTemperatureRequest,
	LogCallRequest,
	LogCallResponse,
	ReminderDto,
	ListRemindersResponse,
	CreateReminderRequest,
	CreateReminderResponse,
	CancelReminderRequest,
	RescheduleReminderRequest,
	VerifyUnverifiedContactRequest,
	RejectUnverifiedContactRequest,
	ListUnverifiedContactsResponse,
	DoNotContactRequest,
	CallbackWindowDto,
	VerificationCallDto,
	ListContactCallsResponse,
	QuoteDto,
	MarketplaceLeadDto,
	BrowseMarketplaceResponse,
	PurchaseLeadDto,
	PurchaseDto,
	MarketplaceLeadDetailDto,
	RequestPurchaseBody,
	CheckoutBody,
	CheckoutLineDto,
	CheckoutResponse,
	DistributionRuleDto,
	DistributionRulesDto,
	SetDistributionRulesRequest,
	LeadWalletResponse,
	EntitlementDto,
	ListPurchasesResponse,
	LeadWalletEntryDto,
	ListWalletEntriesResponse,
	CatalogueLeadDto,
	LeadBuyerDto,
	CatalogueLeadDetailDto,
	ListCatalogueResponse,
	EditListingRequest,
	StaffReasonRequest,
	ReverifyRequest,
	TierDto,
	SetTierRequest,
	DiscountRuleDto,
	SetDiscountRuleRequest,
	ListEntitlementsResponse,
	SetEntitlementRequest,
	BulkImportSupplierRow,
	BulkImportSuppliersRequest,
	BulkImportOpeningPayableRow,
	BulkImportOpeningPayablesRequest,
	BulkImportProductRow,
	BulkLandingProductsRequest,
	BulkImportBatchRow,
	BulkLandingBatchesRequest,
	ProductDto,
	CreateProductRequest,
	CreateProductResponse,
	UpdateProductRequest,
	CorrectProductRequest,
	BulkProductsRequest,
	BulkProductsResponse,
	ProductCategoryDto,
	ListProductCategoriesResponse,
	ListProductsResponse,
	BatchDto,
	BlockBatchRequest,
	CorrectBatchRequest,
	AddBatchRequest,
	FillBatchRequest,
	AddBatchResponse,
	FefoBatchesResponse,
	PickingLineDto,
	PickingListResponse,
	ListBatchesResponse,
	BatchRegisterRowDto,
	ListBatchRegisterResponse,
	MovementDto,
	ProductMovementDto,
	MovementRegisterRowDto,
	ListMovementRegisterResponse,
	ListProductMovementsResponse,
	LogMovementRequest,
	RequestStockChangeRequest,
	ReverseRequest,
	ReverseMovementResponse,
	ReverseStockCountResponse,
	RejectStockChangeRequest,
	CreatedStockChangeResponse,
	StockChangeDto,
	ListStockChangesResponse,
	EnterStockCountRequest,
	ReturnStockCountRequest,
	CreatedStockCountResponse,
	StockCountLineDto,
	StockCountDto,
	ListStockCountsResponse,
	LogMovementResponse,
	ListMovementsResponse,
	LoseLeadRequest,
	WorkItemDto,
	ListWorkItemsResponse,
	CreateWorkItemRequest,
	SubmitWorkItemRequest,
	ReviewDecisionRequest,
	WorkItemReviewDto,
	ListWorkItemReviewsResponse,
	TaskRecurrenceDto,
	TaskSeriesRequest,
	TaskSeriesDto,
	CreateTaskSeriesResponse,
	ListTaskSeriesResponse,
	CreateWorkItemResponse,
	CancelWorkItemRequest,
	ReassignWorkItemRequest,
	DashboardResponse,
	EwayBillDto,
	ConsignmentNoteDto,
	ListConsignmentNotesResponse,
	RecordEwayBillRequest,
	CreateConsignmentNoteRequest,
	CreateConsignmentNoteResponse,
	BulkDispatchRequest,
	BulkDispatchResponse,
	MarkDispatchedRequest,
	AmendShipmentRequest,
	CorrectStatusRequest,
	MarkFailedRequest,
	CreateSchemeRequest,
	CreateSchemeResponse,
	UpdateSchemeRequest,
	SchemeDto,
	CreatePriceListRequest,
	UpdatePriceListRequest,
	SetPriceListItemsRequest,
	PriceListVersionRequest,
	PriceListDto,
	PriceListListResponse,
	PriceListDetailDto,
	SchemeListResponse,
	SchemeDetailDto,
	ApplicableSchemesResponse,
	OrderLineItemDto,
	QuotationLineRequest,
	CreateQuotationRequest,
	QuotationDiscount,
	QuotationPricingRulesDto,
	RequestDiscountApprovalRequest,
	CreatedIdResponse,
	PostWriteOffRequest,
	PostWriteOffResponse,
	WriteOffDto,
	ReverseRefundRequest,
	ReverseWriteOffRequest,
	ListWriteOffsResponse,
	BulkApproveRequest,
	BulkApproveResponse,
	ApprovalDto,
	ListApprovalsResponse,
	RejectApprovalRequest,
	CreateQuotationResponse,
	ReviseQuotationRequest,
	RejectQuotationRequest,
	ApproveQuotationResponse,
	QuotationDto,
	ListQuotationsResponse,
	StockShortfallDto,
	StockGapDto,
	OrderStockDto,
	OrderReceivableDto,
	OrderTokenDto,
	StalledReceiptDto,
	ReceiptEffectDto,
	CancellationDto,
	HeldMoneyDto,
	OrderAdvanceDto,
	OrderDispatchGateDto,
	OrderDto,
	ListOrdersResponse,
	DataCompleteness,
	HomeLayout,
	HomeDrill,
	HomePeekRow,
	HomeSubject,
	HomeRow,
	HomeMemberFigure,
	HomePlace,
	HomeChequeTotal,
	HomeSummary,
	SalesTargetProduct,
	SalesTargetNode,
	SalesTargetsResponse,
	SetSalesTargetLine,
	SetSalesTargetPlan,
	ActivityTargetsMember,
	ActivityTargetsResponse,
	SetActivityTargetsRequest,
	SetSalesTargetsRequest,
	SetSalesTargetMonthPlan,
	SetSalesTargetMonthsRequest,
	SalesTargetVersion,
	SalesTargetHistoryResponse,
	PackOrderRequest,
	InvoiceOrderResponse,
	RefundInstruction,
	CancelOrderRequest,
	ApplicationLineDto,
	RecordReceiptRequest,
	CreatedNumberResponse,
	ReceiptRowDto,
	ListReceiptsResponse,
	CreditApplicationDto,
	ListCreditApplicationsResponse,
	CustomerCreditsDto,
	StatementEntryDto,
	StatementBillDto,
	CustomerStatementDto,
	ImportCreditPreviewDto,
	ApplyImportCreditsRequest,
	ApplyImportCreditsResponse,
	EffectDismissalDto,
	OrderEffectDto,
	DismissOrderEffectRequest,
	AdvanceRefundDto,
	ReceiptCancelDto,
	ReceiptDto,
	CancelReceiptRequest,
	RefundAdvanceRequest,
	CreditReasonRequest,
	ApplyCreditRequest,
	RecordPaymentRequest,
	RecordPaymentResponse,
	CreditNoteReturnDto,
	MintCreditNoteRequest,
	MintOpeningCreditNoteRequest,
	MintCreditNoteResponse,
	ReverseCreditNoteRequest,
	ReverseCreditNoteResponse,
	PaymentDto,
	ListPaymentsResponse,
	ReceivableDto,
	CreditNoteLineDto,
	CreditNoteRestockDto,
	CreditNoteDto,
	OpeningReceivableDto,
	OpeningPayableDto,
	FillOpeningBillNumberRequest,
	PaymentReminderDto,
	ReceivableDetailDto,
	ListReceivablesResponse,
	InvoiceRowDto,
	ListInvoicesResponse,
	ConfirmOrderRequest,
	CustomerAccountRowDto,
	ListCustomerAccountsResponse,
	CustomerAccountDto,
	SetCustomerAccountRequest,
	ChangeDueDateRequest,
	LogReminderRequest,
	DepositSlipChequeDto,
	DepositSlipDto,
	ListDepositSlipsResponse,
	CreateDepositSlipRequest,
	SetDepositSlipChequesRequest,
	DepositSlipDayRequest,
	BankAccountDto,
	ListBankAccountsResponse,
	BankAccountRequest,
	DocumentSettingsFields,
	PrintBankAccountDto,
	DocumentSettingsDto,
	SaveDocumentSettingsRequest,
	ChequeAllocationDto,
	ChequeReturnDto,
	ChequeCorrectionDto,
	UndoChequeStepRequest,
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
	ChequeComplaintRequest,
	ChequeNoticeRequest,
	CreditNoteDetailDto,
	ListCreditNotesResponse,
	InvoiceTaxLineDto,
	InvoiceDto,
	ListNotificationPreferencesResponse,
	SetNotificationPreferenceRequest,
	NotificationDto,
	ListNotificationsResponse,
	UnreadCountResponse,
	MarkAllReadResponse,
	PurchaseCreatedResponse,
	PurchaseReceiptFailure,
	PurchaseReceiptCancellation,
	PurchaseDebitNoteFailure,
	PurchaseLinkedDoc,
	PurchaseSupplierRequest,
	PurchaseSupplier,
	PurchaseSupplierRow,
	PurchaseSupplierPage,
	PurchaseSupplierOptions,
	PurchaseLedgerPage,
	PurchaseMaterialRequest,
	PurchaseMaterialAdjustRequest,
	PurchaseMaterial,
	PurchaseMaterialPage,
	PurchaseMaterialOptions,
	PurchaseMovementPage,
	PurchaseBillVersionRequest,
	PurchaseReasonRequest,
	PurchaseOrderLineRequest,
	PurchaseOrderRequest,
	PurchaseOrderEditRequest,
	PurchaseOrderLine,
	PurchaseOrder,
	PurchaseOrderRow,
	PurchaseOrderPage,
	PurchaseReceiptLineRequest,
	PurchaseGoodsReceiptRequest,
	PurchaseReceiptLine,
	PurchaseGoodsReceipt,
	PurchaseGoodsReceiptPage,
	PurchaseBillLineRequest,
	PurchaseBillChargeRequest,
	PurchaseBillRequest,
	PurchaseBillCharge,
	PurchaseBillComputedParts,
	PurchaseBillLine,
	PurchaseBillPreviewRequest,
	PurchaseBillPreview,
	PurchaseBill,
	PurchaseBillPage,
	PurchasePayableRow,
	PurchasePayablePage,
	PurchaseBucket,
	PurchaseAgeing,
	PurchaseCreditApplication,
	PurchaseCreditApplicationPage,
	PurchaseSupplierCredits,
	PurchaseApplicationLine,
	PurchaseCreditApplicationRequest,
	PurchasePaymentRequest,
	PurchasePayment,
	PurchasePaymentPage,
	PurchaseDebitNoteLine,
	PurchaseDebitNoteLineRequest,
	PurchaseDebitNoteRequest,
	PurchaseCreditNoteTaxRequest,
	PurchaseCreditNoteRequest,
	PurchaseCreditNoteTax,
	PurchaseDebitNote,
	PurchaseDebitNotePage,
	PurchaseChallanLineRequest,
	PurchaseChallanRequest,
	PurchaseChallanReceiptLine,
	PurchaseChallanReceiptRequest,
	PurchaseChallanLine,
	PurchaseChallanReceipt,
	PurchaseChallan,
	PurchaseChallanPage,
	PurchaseBalances,
	PurchaseItc04,
	PurchaseSummary
};

/** One operation in api/openapi.yaml. `path` uses `:param` segments; `response` is the main 2xx schema (z.void() for 204). */
export interface GeneratedEndpoint {
	readonly method: 'get' | 'post' | 'put' | 'patch' | 'delete';
	readonly path: string;
	readonly response: z.ZodType;
}

export const endpoints: readonly GeneratedEndpoint[] = [
	{ method: 'get', path: '/api/v1/analytics/activity-targets', response: ActivityTargetsResponse },
	{
		method: 'put',
		path: '/api/v1/analytics/activity-targets/:periodId',
		response: ActivityTargetsResponse
	},
	{ method: 'get', path: '/api/v1/analytics/growth', response: Growth },
	{ method: 'get', path: '/api/v1/analytics/leaderboards', response: Leaderboard },
	{ method: 'get', path: '/api/v1/analytics/reports/follow-up-compliances', response: Report },
	{
		method: 'post',
		path: '/api/v1/analytics/reports/follow-up-compliances/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/analytics/reports/lead-source-rois', response: Report },
	{
		method: 'post',
		path: '/api/v1/analytics/reports/lead-source-rois/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/analytics/reports/marketplace-rois', response: Report },
	{
		method: 'post',
		path: '/api/v1/analytics/reports/marketplace-rois/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/analytics/reports/rep-activities', response: Report },
	{
		method: 'post',
		path: '/api/v1/analytics/reports/rep-activities/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/analytics/scorecards', response: Scorecards },
	{ method: 'get', path: '/api/v1/analytics/scorecards/:membershipId', response: MemberScorecard },
	{ method: 'post', path: '/api/v1/auth/change-password', response: /*#__PURE__*/ z.void() },
	{ method: 'post', path: '/api/v1/auth/company-switches', response: LoginResponse },
	{ method: 'post', path: '/api/v1/auth/login', response: LoginResponse },
	{ method: 'get', path: '/api/v1/auth/login/challenges', response: CaptchaChallenge },
	{ method: 'post', path: '/api/v1/auth/login/companies', response: CompanyChoiceListResponse },
	{ method: 'post', path: '/api/v1/auth/login/company', response: LoginResponse },
	{ method: 'post', path: '/api/v1/auth/login/mfa', response: LoginResponse },
	{ method: 'post', path: '/api/v1/auth/login/mfa/enrolment', response: MfaSecretResponse },
	{
		method: 'post',
		path: '/api/v1/auth/login/mfa/enrolment/confirmation',
		response: MfaEnrolmentConfirmationResponse
	},
	{ method: 'post', path: '/api/v1/auth/logout', response: /*#__PURE__*/ z.void() },
	{ method: 'get', path: '/api/v1/auth/me/activity', response: ListAuditEventsResponse },
	{ method: 'get', path: '/api/v1/auth/me/capabilities', response: CapabilitiesDto },
	{ method: 'get', path: '/api/v1/auth/me/mfa', response: MeMfaResponse },
	{ method: 'post', path: '/api/v1/auth/me/mfa/enrolment', response: MfaSecretResponse },
	{
		method: 'post',
		path: '/api/v1/auth/me/mfa/enrolment/confirmation',
		response: RecoveryCodesResponse
	},
	{ method: 'post', path: '/api/v1/auth/me/mfa/recovery-codes', response: RecoveryCodesResponse },
	{ method: 'get', path: '/api/v1/auth/me/preferences', response: PreferencesDto },
	{ method: 'put', path: '/api/v1/auth/me/preferences', response: PreferencesDto },
	{ method: 'post', path: '/api/v1/auth/refresh', response: LoginResponse },
	{ method: 'get', path: '/api/v1/auth/sessions', response: ListSessionsResponse },
	{ method: 'delete', path: '/api/v1/auth/sessions', response: RevokeAllSessionsResponse },
	{ method: 'delete', path: '/api/v1/auth/sessions/:familyId', response: /*#__PURE__*/ z.void() },
	{ method: 'post', path: '/api/v1/auth/step-up', response: StepUpResponse },
	{ method: 'get', path: '/api/v1/company/bank-accounts', response: ListBankAccountsResponse },
	{ method: 'post', path: '/api/v1/company/bank-accounts', response: BankAccountDto },
	{ method: 'put', path: '/api/v1/company/bank-accounts/:accountId', response: BankAccountDto },
	{
		method: 'post',
		path: '/api/v1/company/bank-accounts/:accountId/activations',
		response: BankAccountDto
	},
	{
		method: 'post',
		path: '/api/v1/company/bank-accounts/:accountId/deactivations',
		response: BankAccountDto
	},
	{ method: 'get', path: '/api/v1/company/commerce-settings', response: CompanySettingsDto },
	{ method: 'patch', path: '/api/v1/company/commerce-settings', response: CompanySettingsDto },
	{
		method: 'get',
		path: '/api/v1/company/commerce-settings/history',
		response: ListCompanySettingsHistoryResponse
	},
	{ method: 'get', path: '/api/v1/company/document-settings', response: DocumentSettingsDto },
	{ method: 'put', path: '/api/v1/company/document-settings', response: DocumentSettingsDto },
	{
		method: 'get',
		path: '/api/v1/company/drug-schedule-classes',
		response: CompanyScheduleClassesDto
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes',
		response: CompanyScheduleClassesDto
	},
	{
		method: 'patch',
		path: '/api/v1/company/drug-schedule-classes/:classId',
		response: CompanyScheduleClassesDto
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes/:classId/deactivate',
		response: CompanyScheduleClassesDto
	},
	{
		method: 'post',
		path: '/api/v1/company/drug-schedule-classes/:classId/reactivate',
		response: CompanyScheduleClassesDto
	},
	{ method: 'get', path: '/api/v1/company/gst-rates', response: ListCompanyGstRatesResponse },
	{ method: 'post', path: '/api/v1/company/gst-rates', response: CompanyGstRateChangedDto },
	{
		method: 'patch',
		path: '/api/v1/company/gst-rates/:rateId',
		response: CompanyGstRateChangedDto
	},
	{
		method: 'get',
		path: '/api/v1/crm/calls',
		response: /*#__PURE__*/ z
			.object({
				items: /*#__PURE__*/ z.array(
					/*#__PURE__*/ z
						.object({
							id: /*#__PURE__*/ z.string().uuid(),
							lead_id: /*#__PURE__*/ z.string().uuid(),
							lead_name: /*#__PURE__*/ z.string(),
							outcome: /*#__PURE__*/ z.string(),
							notes: /*#__PURE__*/ z.string(),
							logged_by_membership_id: /*#__PURE__*/ z.string().uuid(),
							logged_by_name: /*#__PURE__*/ z.string(),
							logged_at: /*#__PURE__*/ z.string().datetime({ offset: true })
						})
						.passthrough()
				),
				has_more: /*#__PURE__*/ z.boolean(),
				next_cursor: /*#__PURE__*/ z.string()
			})
			.passthrough()
	},
	{ method: 'get', path: '/api/v1/crm/campaigns', response: ListCampaignsResponse },
	{ method: 'post', path: '/api/v1/crm/campaigns', response: CreateCampaignResponse },
	{ method: 'get', path: '/api/v1/crm/campaigns/:campaignId', response: CampaignDetailDto },
	{
		method: 'post',
		path: '/api/v1/crm/campaigns/:campaignId/close',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'get',
		path: '/api/v1/crm/campaigns/:campaignId/leads',
		response: ListCampaignLeadsResponse
	},
	{
		method: 'post',
		path: '/api/v1/crm/campaigns/:campaignId/leads',
		response: AddCampaignLeadsResponse
	},
	{ method: 'post', path: '/api/v1/crm/customers/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/crm/customers/bulk/retry', response: BulkRetryAnswer },
	{ method: 'get', path: '/api/v1/crm/distribution-rules', response: DistributionRulesDto },
	{ method: 'put', path: '/api/v1/crm/distribution-rules', response: DistributionRulesDto },
	{ method: 'post', path: '/api/v1/crm/follow-ups/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/crm/follow-ups/bulk/retry', response: BulkRetryAnswer },
	{ method: 'get', path: '/api/v1/crm/lead-duplicates', response: LeadDuplicatesResponse },
	{ method: 'get', path: '/api/v1/crm/lead-settings', response: LeadSettingsDto },
	{ method: 'put', path: '/api/v1/crm/lead-settings', response: LeadSettingsDto },
	{ method: 'post', path: '/api/v1/crm/leads', response: CreateLeadResponse },
	{ method: 'get', path: '/api/v1/crm/leads', response: ListLeadsResponse },
	{ method: 'patch', path: '/api/v1/crm/leads/:leadId', response: CrmLeadDto },
	{ method: 'get', path: '/api/v1/crm/leads/:leadId', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/assign', response: AssignLeadResponse },
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/assignments',
		response: ListLeadAssignmentsResponse
	},
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/calls', response: ListLeadCallsResponse },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/calls', response: LogCallResponse },
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/closed-reminders',
		response: ListRemindersResponse
	},
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/contacts', response: LeadContactsResponse },
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/contacts',
		response: CreateLeadContactResponse
	},
	{
		method: 'patch',
		path: '/api/v1/crm/leads/:leadId/contacts/:contactId',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/crm/leads/:leadId/contacts/:contactId/deactivate',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/convert', response: CrmLeadDto },
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/duplicates', response: LeadDuplicatesResponse },
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/history', response: ListLeadHistoryResponse },
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/licences', response: LeadLicencesResponse },
	{ method: 'put', path: '/api/v1/crm/leads/:leadId/licences', response: LeadLicencesResponse },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/lose', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/merge', response: CrmLeadDto },
	{ method: 'get', path: '/api/v1/crm/leads/:leadId/notes', response: ListLeadNotesResponse },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/notes', response: AddLeadNoteResponse },
	{
		method: 'get',
		path: '/api/v1/crm/leads/:leadId/reminder-assignments',
		response: ListLeadReminderAssignmentsResponse
	},
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/reminders', response: CreateReminderResponse },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/reopen', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/stage', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/temperature', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/:leadId/undo-convert', response: CrmLeadDto },
	{ method: 'post', path: '/api/v1/crm/leads/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/crm/leads/bulk-assign', response: BulkAssignLeadsResponse },
	{ method: 'post', path: '/api/v1/crm/leads/bulk/retry', response: BulkRetryAnswer },
	{
		method: 'post',
		path: '/api/v1/crm/leads/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/crm/leads/handover-summary', response: HandoverSummaryResponse },
	{ method: 'post', path: '/api/v1/crm/leads/reminder-additions', response: BulkChangeResponse },
	{ method: 'post', path: '/api/v1/crm/leads/stage-changes', response: BulkChangeResponse },
	{ method: 'post', path: '/api/v1/crm/leads/temperature-changes', response: BulkChangeResponse },
	{ method: 'get', path: '/api/v1/crm/reminders', response: ListRemindersResponse },
	{
		method: 'post',
		path: '/api/v1/crm/reminders/:reminderId/cancel',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'post', path: '/api/v1/crm/reminders/:reminderId/reschedule', response: ReminderDto },
	{
		method: 'post',
		path: '/api/v1/crm/reminders/:reminderId/sent',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/crm/reminders/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/crm/reports/funnels', response: Report },
	{ method: 'post', path: '/api/v1/crm/reports/funnels/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/crm/reports/hourly-calls', response: Report },
	{ method: 'post', path: '/api/v1/crm/reports/hourly-calls/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/crm/reports/lead-ageings', response: Report },
	{ method: 'post', path: '/api/v1/crm/reports/lead-ageings/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/crm/reports/lost-reasons', response: Report },
	{ method: 'post', path: '/api/v1/crm/reports/lost-reasons/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/crm/web-enquiries', response: ListWebEnquiriesResponse },
	{ method: 'get', path: '/api/v1/crm/web-forms/:formKey', response: WebFormDto },
	{
		method: 'post',
		path: '/api/v1/crm/web-forms/:formKey/enquiries',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'get', path: '/api/v1/data-completeness', response: DataCompleteness },
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes',
		response: CreateConsignmentNoteResponse
	},
	{
		method: 'get',
		path: '/api/v1/dispatch/consignment-notes',
		response: /*#__PURE__*/ z.union([ConsignmentNoteDto, ListConsignmentNotesResponse])
	},
	{
		method: 'get',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/delivered',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/dispatch',
		response: ConsignmentNoteDto
	},
	{
		method: 'put',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/eway-bills',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/failed',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/in-transit',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/redispatch',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/shipment-amendments',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/:consignmentNoteId/status-corrections',
		response: ConsignmentNoteDto
	},
	{
		method: 'post',
		path: '/api/v1/dispatch/consignment-notes/dispatches',
		response: BulkDispatchResponse
	},
	{ method: 'get', path: '/api/v1/dispatch/reports/dispatch-registers', response: Report },
	{
		method: 'post',
		path: '/api/v1/dispatch/reports/dispatch-registers/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/documents/:kindId/:sourceId', response: PrintDocument },
	{
		method: 'post',
		path: '/api/v1/documents/:kindId/:sourceId/share-links',
		response: /*#__PURE__*/ z.union([CreatedShareLinkDto, ReplayedShareLinkDto])
	},
	{
		method: 'get',
		path: '/api/v1/documents/:kindId/:sourceId/share-links',
		response: ShareLinkListDto
	},
	{
		method: 'post',
		path: '/api/v1/documents/:kindId/:sourceId/share-links/:linkId/revocations',
		response: ShareLinkDto
	},
	{ method: 'post', path: '/api/v1/email-change-requests', response: EmailChangeRequestDto },
	{
		method: 'get',
		path: '/api/v1/email-change-requests',
		response: ListEmailChangeRequestsResponse
	},
	{
		method: 'get',
		path: '/api/v1/email-change-requests/:requestId',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/email-change-requests/:requestId/approve',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/email-change-requests/:requestId/cancel',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/email-change-requests/:requestId/deny',
		response: EmailChangeRequestDto
	},
	{
		method: 'get',
		path: '/api/v1/exports/:id',
		response: /*#__PURE__*/ z
			.object({
				status: /*#__PURE__*/ z.enum(['pending', 'ready', 'failed']),
				format: /*#__PURE__*/ z.enum(['csv', 'xlsx', 'json']),
				file_name: /*#__PURE__*/ z.string().optional(),
				rows: /*#__PURE__*/ z.number().int(),
				ready_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
				expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
			})
			.passthrough()
	},
	{ method: 'get', path: '/api/v1/exports/:id/file', response: /*#__PURE__*/ z.instanceof(File) },
	{ method: 'post', path: '/api/v1/files', response: FileCreated },
	{ method: 'get', path: '/api/v1/files/:fileId', response: FileDto },
	{ method: 'get', path: '/api/v1/files/:fileId/contents', response: /*#__PURE__*/ z.void() },
	{ method: 'post', path: '/api/v1/files/employee-documents', response: FileCreated },
	{ method: 'post', path: '/api/v1/home/layout-resets', response: HomeLayout },
	{ method: 'get', path: '/api/v1/home/layouts', response: HomeLayout },
	{ method: 'put', path: '/api/v1/home/layouts', response: HomeLayout },
	{ method: 'get', path: '/api/v1/home/summary', response: HomeSummary },
	{ method: 'get', path: '/api/v1/imports', response: ListImportsResponse },
	{ method: 'get', path: '/api/v1/imports/:importId', response: ImportLogEntry },
	{ method: 'get', path: '/api/v1/imports/inbox', response: ListInboxResponse },
	{ method: 'get', path: '/api/v1/imports/inbox/:rowId', response: InboxRow },
	{ method: 'patch', path: '/api/v1/imports/inbox/:rowId', response: InboxRow },
	{ method: 'post', path: '/api/v1/imports/inbox/:rowId/dismiss', response: InboxRow },
	{
		method: 'post',
		path: '/api/v1/inventory/adjustment-requests',
		response: CreatedStockChangeResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/adjustment-requests',
		response: ListStockChangesResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/adjustment-requests/:requestId',
		response: StockChangeDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/adjustment-requests/:requestId/approve',
		response: StockChangeDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/adjustment-requests/:requestId/cancel',
		response: StockChangeDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/adjustment-requests/:requestId/reject',
		response: StockChangeDto
	},
	{ method: 'get', path: '/api/v1/inventory/batches', response: ListBatchRegisterResponse },
	{ method: 'get', path: '/api/v1/inventory/batches/:batchId', response: BatchDto },
	{ method: 'patch', path: '/api/v1/inventory/batches/:batchId', response: BatchDto },
	{ method: 'post', path: '/api/v1/inventory/batches/:batchId/block', response: BatchDto },
	{ method: 'post', path: '/api/v1/inventory/batches/:batchId/corrections', response: BatchDto },
	{
		method: 'post',
		path: '/api/v1/inventory/batches/:batchId/movements',
		response: LogMovementResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/batches/:batchId/movements',
		response: ListMovementsResponse
	},
	{ method: 'post', path: '/api/v1/inventory/batches/:batchId/unblock', response: BatchDto },
	{ method: 'post', path: '/api/v1/inventory/batches/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/inventory/batches/bulk/retry', response: RetryHeldRowAnswer },
	{
		method: 'post',
		path: '/api/v1/inventory/batches/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/inventory/movements', response: ListMovementRegisterResponse },
	{
		method: 'post',
		path: '/api/v1/inventory/movements/:movementId/reversals',
		response: ReverseMovementResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/orders/:orderId/picking-lines',
		response: PickingListResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/product-categories',
		response: ListProductCategoriesResponse
	},
	{ method: 'post', path: '/api/v1/inventory/products', response: CreateProductResponse },
	{ method: 'get', path: '/api/v1/inventory/products', response: ListProductsResponse },
	{ method: 'get', path: '/api/v1/inventory/products/:productId', response: ProductDto },
	{ method: 'patch', path: '/api/v1/inventory/products/:productId', response: ProductDto },
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/batches',
		response: AddBatchResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/batches',
		response: ListBatchesResponse
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/corrections',
		response: ProductDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/deactivate',
		response: ProductDto
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/fefo-batches',
		response: FefoBatchesResponse
	},
	{
		method: 'get',
		path: '/api/v1/inventory/products/:productId/movements',
		response: ListProductMovementsResponse
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/:productId/reactivate',
		response: ProductDto
	},
	{ method: 'post', path: '/api/v1/inventory/products/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/inventory/products/bulk/retry', response: RetryHeldRowAnswer },
	{
		method: 'post',
		path: '/api/v1/inventory/products/deactivations',
		response: BulkProductsResponse
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'post',
		path: '/api/v1/inventory/products/reactivations',
		response: BulkProductsResponse
	},
	{ method: 'get', path: '/api/v1/inventory/reports/near-expiries', response: Report },
	{ method: 'post', path: '/api/v1/inventory/reports/near-expiries/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/inventory/reports/stock-positions', response: Report },
	{
		method: 'post',
		path: '/api/v1/inventory/reports/stock-positions/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/inventory/reports/stock-summaries', response: Report },
	{
		method: 'post',
		path: '/api/v1/inventory/reports/stock-summaries/export',
		response: FileCreated
	},
	{ method: 'post', path: '/api/v1/inventory/stock-counts', response: CreatedStockCountResponse },
	{ method: 'get', path: '/api/v1/inventory/stock-counts', response: ListStockCountsResponse },
	{ method: 'get', path: '/api/v1/inventory/stock-counts/:countId', response: StockCountDto },
	{
		method: 'post',
		path: '/api/v1/inventory/stock-counts/:countId/approve',
		response: StockCountDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/stock-counts/:countId/cancel',
		response: StockCountDto
	},
	{ method: 'put', path: '/api/v1/inventory/stock-counts/:countId/lines', response: StockCountDto },
	{
		method: 'post',
		path: '/api/v1/inventory/stock-counts/:countId/reject',
		response: StockCountDto
	},
	{
		method: 'post',
		path: '/api/v1/inventory/stock-counts/:countId/reversals',
		response: ReverseStockCountResponse
	},
	{
		method: 'post',
		path: '/api/v1/inventory/stock-counts/:countId/submissions',
		response: StockCountDto
	},
	{ method: 'get', path: '/api/v1/lead-wallet', response: LeadWalletResponse },
	{ method: 'get', path: '/api/v1/lead-wallet/entries', response: ListWalletEntriesResponse },
	{ method: 'post', path: '/api/v1/marketplace/checkouts', response: CheckoutResponse },
	{ method: 'get', path: '/api/v1/marketplace/leads', response: BrowseMarketplaceResponse },
	{ method: 'get', path: '/api/v1/marketplace/leads/:leadId', response: MarketplaceLeadDetailDto },
	{ method: 'get', path: '/api/v1/marketplace/purchases', response: ListPurchasesResponse },
	{ method: 'post', path: '/api/v1/marketplace/purchases', response: PurchaseDto },
	{ method: 'get', path: '/api/v1/marketplace/purchases/:purchaseId', response: PurchaseDto },
	{
		method: 'post',
		path: '/api/v1/marketplace/purchases/:purchaseId/retry',
		response: PurchaseDto
	},
	{ method: 'get', path: '/api/v1/notifications', response: ListNotificationsResponse },
	{
		method: 'post',
		path: '/api/v1/notifications/:notificationId/dismiss',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/notifications/:notificationId/read',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'get',
		path: '/api/v1/notifications/preferences',
		response: ListNotificationPreferencesResponse
	},
	{
		method: 'put',
		path: '/api/v1/notifications/preferences/:categoryId',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'post', path: '/api/v1/notifications/read-all', response: MarkAllReadResponse },
	{ method: 'get', path: '/api/v1/notifications/unread-count', response: UnreadCountResponse },
	{
		method: 'post',
		path: '/api/v1/orders/advance-refunds/:advanceRefundId/reversals',
		response: ReceiptDto
	},
	{ method: 'get', path: '/api/v1/orders/applicable-schemes', response: ApplicableSchemesResponse },
	{ method: 'get', path: '/api/v1/orders/approvals', response: ListApprovalsResponse },
	{ method: 'get', path: '/api/v1/orders/approvals/:approvalId', response: ApprovalDto },
	{ method: 'post', path: '/api/v1/orders/approvals/:approvalId/approve', response: ApprovalDto },
	{ method: 'post', path: '/api/v1/orders/approvals/:approvalId/cancel', response: ApprovalDto },
	{ method: 'post', path: '/api/v1/orders/approvals/:approvalId/reject', response: ApprovalDto },
	{ method: 'post', path: '/api/v1/orders/approvals/bulk-approve', response: BulkApproveResponse },
	{ method: 'post', path: '/api/v1/orders/cheque-series', response: RecordChequeSeriesResponse },
	{ method: 'get', path: '/api/v1/orders/cheques', response: ListChequesResponse },
	{ method: 'post', path: '/api/v1/orders/cheques', response: ChequeDto },
	{ method: 'get', path: '/api/v1/orders/cheques/:chequeId', response: ChequeDto },
	{ method: 'put', path: '/api/v1/orders/cheques/:chequeId/allocations', response: ChequeDto },
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/bounces', response: ChequeDto },
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/clearance-reversals',
		response: ChequeDto
	},
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/clearances', response: ChequeDto },
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/complaints', response: ChequeDto },
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/deposit-reversals',
		response: ChequeDto
	},
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/deposits', response: ChequeDto },
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/notices', response: ChequeDto },
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/representations', response: ChequeDto },
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/returns', response: ChequeDto },
	{
		method: 'post',
		path: '/api/v1/orders/cheques/:chequeId/settlement-reversals',
		response: ChequeDto
	},
	{ method: 'post', path: '/api/v1/orders/cheques/:chequeId/settlements', response: ChequeDto },
	{
		method: 'post',
		path: '/api/v1/orders/cheques/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'post',
		path: '/api/v1/orders/credit-applications',
		response: /*#__PURE__*/ z.union([ReceiptDto, OpeningReceivableDto, ReceivableDetailDto])
	},
	{
		method: 'get',
		path: '/api/v1/orders/credit-applications',
		response: ListCreditApplicationsResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/credit-applications/:applicationId/reversals',
		response: /*#__PURE__*/ z.union([ReceiptDto, OpeningReceivableDto, ReceivableDetailDto])
	},
	{
		method: 'get',
		path: '/api/v1/orders/credit-notes/:creditNoteId',
		response: CreditNoteDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/credit-notes/:creditNoteId/restocks/retry',
		response: CreditNoteDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/credit-notes/:creditNoteId/reversals',
		response: ReverseCreditNoteResponse
	},
	{
		method: 'get',
		path: '/api/v1/orders/customer-accounts',
		response: ListCustomerAccountsResponse
	},
	{ method: 'get', path: '/api/v1/orders/customer-accounts/:leadId', response: CustomerAccountDto },
	{ method: 'put', path: '/api/v1/orders/customer-accounts/:leadId', response: CustomerAccountDto },
	{ method: 'post', path: '/api/v1/orders/customer-accounts/bulk', response: BulkLandingAnswer },
	{
		method: 'post',
		path: '/api/v1/orders/customer-accounts/bulk/retry',
		response: BulkRetryAnswer
	},
	{
		method: 'post',
		path: '/api/v1/orders/customer-accounts/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/orders/customers/:customerLeadId/credits',
		response: CustomerCreditsDto
	},
	{
		method: 'get',
		path: '/api/v1/orders/customers/:customerLeadId/statements',
		response: CustomerStatementDto
	},
	{ method: 'get', path: '/api/v1/orders/deposit-slips', response: ListDepositSlipsResponse },
	{ method: 'post', path: '/api/v1/orders/deposit-slips', response: DepositSlipDto },
	{ method: 'get', path: '/api/v1/orders/deposit-slips/:slipId', response: DepositSlipDto },
	{ method: 'put', path: '/api/v1/orders/deposit-slips/:slipId/cheques', response: DepositSlipDto },
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips/:slipId/clearances',
		response: DepositSlipDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips/:slipId/deposits',
		response: DepositSlipDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/deposit-slips/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/orders/imports/:importId/credit-application-proposals',
		response: ImportCreditPreviewDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/imports/:importId/credit-applications',
		response: ApplyImportCreditsResponse
	},
	{ method: 'get', path: '/api/v1/orders/invoices', response: ListInvoicesResponse },
	{ method: 'get', path: '/api/v1/orders/invoices/:invoiceId', response: InvoiceDto },
	{
		method: 'post',
		path: '/api/v1/orders/invoices/:invoiceId/due-date-changes',
		response: ReceivableDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/invoices/:invoiceId/reminders',
		response: CreatedIdResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/invoices/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/orders/opening-receivables/:openingReceivableId',
		response: OpeningReceivableDto
	},
	{
		method: 'patch',
		path: '/api/v1/orders/opening-receivables/:openingReceivableId',
		response: OpeningReceivableDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/opening-receivables/:openingReceivableId/cancellations',
		response: OpeningReceivableDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/opening-receivables/:openingReceivableId/credit-notes',
		response: MintCreditNoteResponse
	},
	{ method: 'post', path: '/api/v1/orders/opening-receivables/bulk', response: BulkLandingAnswer },
	{
		method: 'post',
		path: '/api/v1/orders/opening-receivables/bulk/retry',
		response: BulkRetryAnswer
	},
	{ method: 'get', path: '/api/v1/orders/orders', response: ListOrdersResponse },
	{ method: 'get', path: '/api/v1/orders/orders/:orderId', response: OrderDto },
	{ method: 'post', path: '/api/v1/orders/orders/:orderId/cancel', response: OrderDto },
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/cancellations/retry',
		response: OrderDto
	},
	{ method: 'post', path: '/api/v1/orders/orders/:orderId/complete', response: OrderDto },
	{ method: 'post', path: '/api/v1/orders/orders/:orderId/confirm', response: OrderDto },
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/credit-notes',
		response: ListCreditNotesResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/credit-notes',
		response: MintCreditNoteResponse
	},
	{ method: 'get', path: '/api/v1/orders/orders/:orderId/invoice', response: InvoiceDto },
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/invoice',
		response: InvoiceOrderResponse
	},
	{ method: 'post', path: '/api/v1/orders/orders/:orderId/pack', response: OrderDto },
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/payments',
		response: ListPaymentsResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/payments',
		response: RecordPaymentResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/payments/:paymentId/reversals',
		response: RecordPaymentResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/stock-releases/retry',
		response: OrderDto
	},
	{ method: 'post', path: '/api/v1/orders/orders/:orderId/stock-reservations', response: OrderDto },
	{
		method: 'get',
		path: '/api/v1/orders/orders/:orderId/write-offs',
		response: ListWriteOffsResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/write-offs',
		response: PostWriteOffResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/:orderId/write-offs/:writeOffId/reversals',
		response: CreatedIdResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/orders/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'post', path: '/api/v1/orders/price-lists', response: PriceListDetailDto },
	{ method: 'get', path: '/api/v1/orders/price-lists', response: PriceListListResponse },
	{ method: 'get', path: '/api/v1/orders/price-lists/:priceListId', response: PriceListDetailDto },
	{
		method: 'patch',
		path: '/api/v1/orders/price-lists/:priceListId',
		response: PriceListDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/price-lists/:priceListId/activations',
		response: PriceListDetailDto
	},
	{
		method: 'put',
		path: '/api/v1/orders/price-lists/:priceListId/items',
		response: PriceListDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/price-lists/:priceListId/withdrawals',
		response: PriceListDetailDto
	},
	{ method: 'post', path: '/api/v1/orders/quotations', response: CreateQuotationResponse },
	{ method: 'get', path: '/api/v1/orders/quotations', response: ListQuotationsResponse },
	{ method: 'get', path: '/api/v1/orders/quotations/:quotationId', response: QuotationDto },
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/approve',
		response: ApproveQuotationResponse
	},
	{
		method: 'post',
		path: '/api/v1/orders/quotations/:quotationId/discount-approvals',
		response: CreatedIdResponse
	},
	{ method: 'post', path: '/api/v1/orders/quotations/:quotationId/reject', response: QuotationDto },
	{ method: 'post', path: '/api/v1/orders/quotations/:quotationId/revise', response: QuotationDto },
	{
		method: 'post',
		path: '/api/v1/orders/quotations/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/orders/quotations/pricing-rules',
		response: QuotationPricingRulesDto
	},
	{ method: 'post', path: '/api/v1/orders/receipts', response: CreatedNumberResponse },
	{ method: 'get', path: '/api/v1/orders/receipts', response: ListReceiptsResponse },
	{ method: 'get', path: '/api/v1/orders/receipts/:receiptId', response: ReceiptDto },
	{
		method: 'post',
		path: '/api/v1/orders/receipts/:receiptId/cancellations',
		response: ReceiptDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/receipts/:receiptId/cancellations/retry',
		response: ReceiptDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/receipts/:receiptId/effect-dismissals',
		response: ReceiptDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/receipts/:receiptId/refunds',
		response: CreatedNumberResponse
	},
	{ method: 'post', path: '/api/v1/orders/receipts/:receiptId/retry', response: ReceiptDto },
	{
		method: 'post',
		path: '/api/v1/orders/receipts/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/orders/receivables', response: ListReceivablesResponse },
	{ method: 'get', path: '/api/v1/orders/receivables/:invoiceId', response: ReceivableDetailDto },
	{
		method: 'post',
		path: '/api/v1/orders/receivables/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/orders/reports/cheque-bounces', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/cheque-bounces/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/collections', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/collections/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/discounts-write-offs', response: Report },
	{
		method: 'post',
		path: '/api/v1/orders/reports/discounts-write-offs/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/orders/reports/gstr-1-returns', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/gstr-1-returns/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/gstr-3b-returns', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/gstr-3b-returns/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/receivable-ageings', response: Report },
	{
		method: 'post',
		path: '/api/v1/orders/reports/receivable-ageings/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/orders/reports/sales-batches', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/sales-batches/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/sales-lines', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/sales-lines/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/sales-registers', response: Report },
	{ method: 'post', path: '/api/v1/orders/reports/sales-registers/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/orders/reports/scheduled-drug-sales', response: Report },
	{
		method: 'post',
		path: '/api/v1/orders/reports/scheduled-drug-sales/export',
		response: FileCreated
	},
	{ method: 'post', path: '/api/v1/orders/schemes', response: CreateSchemeResponse },
	{ method: 'get', path: '/api/v1/orders/schemes', response: SchemeListResponse },
	{ method: 'get', path: '/api/v1/orders/schemes/:schemeId', response: SchemeDetailDto },
	{ method: 'patch', path: '/api/v1/orders/schemes/:schemeId', response: SchemeDetailDto },
	{
		method: 'post',
		path: '/api/v1/orders/schemes/:schemeId/activations',
		response: SchemeDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/orders/schemes/:schemeId/deactivations',
		response: SchemeDetailDto
	},
	{
		method: 'get',
		path: '/api/v1/people/attendance-corrections',
		response: ListCorrectionsResponse
	},
	{
		method: 'post',
		path: '/api/v1/people/attendance-corrections',
		response: CreatedCorrectionResponse
	},
	{
		method: 'get',
		path: '/api/v1/people/attendance-corrections/:correctionId',
		response: CorrectionDto
	},
	{
		method: 'post',
		path: '/api/v1/people/attendance-corrections/:correctionId/approve',
		response: CorrectionDto
	},
	{
		method: 'post',
		path: '/api/v1/people/attendance-corrections/:correctionId/cancel',
		response: CorrectionDto
	},
	{
		method: 'post',
		path: '/api/v1/people/attendance-corrections/:correctionId/reject',
		response: CorrectionDto
	},
	{ method: 'post', path: '/api/v1/people/attendance-day-ends', response: TodayDto },
	{ method: 'post', path: '/api/v1/people/attendance-day-starts', response: TodayDto },
	{ method: 'get', path: '/api/v1/people/attendance-days', response: ListAttendanceDaysResponse },
	{
		method: 'get',
		path: '/api/v1/people/attendance-days/:dayId',
		response: AttendanceDayDetailDto
	},
	{ method: 'get', path: '/api/v1/people/attendance-days/me', response: TodayDto },
	{
		method: 'get',
		path: '/api/v1/people/attendance-month-summaries',
		response: MonthRegisterResponse
	},
	{ method: 'get', path: '/api/v1/people/attendance-registers', response: DayRegisterResponse },
	{ method: 'get', path: '/api/v1/people/daily-reports', response: ListReportsResponse },
	{ method: 'post', path: '/api/v1/people/daily-reports', response: CreatedReportResponse },
	{ method: 'get', path: '/api/v1/people/daily-reports/:dailyReportId', response: DailyReportDto },
	{
		method: 'patch',
		path: '/api/v1/people/daily-reports/:dailyReportId',
		response: DailyReportDto
	},
	{
		method: 'post',
		path: '/api/v1/people/daily-reports/:dailyReportId/approve',
		response: DailyReportDto
	},
	{
		method: 'post',
		path: '/api/v1/people/daily-reports/:dailyReportId/return',
		response: DailyReportDto
	},
	{
		method: 'post',
		path: '/api/v1/people/daily-reports/:dailyReportId/submit',
		response: DailyReportDto
	},
	{
		method: 'post',
		path: '/api/v1/people/daily-reports/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/people/daily-reports/today', response: ReportTodayDto },
	{ method: 'get', path: '/api/v1/people/holidays', response: ListHolidaysResponse },
	{ method: 'post', path: '/api/v1/people/holidays', response: CreatedHolidayResponse },
	{ method: 'patch', path: '/api/v1/people/holidays/:holidayId', response: /*#__PURE__*/ z.void() },
	{
		method: 'post',
		path: '/api/v1/people/holidays/:holidayId/deactivate',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/people/holidays/:holidayId/reactivate',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'post', path: '/api/v1/people/leave-adjustments', response: LeaveBalancesResponse },
	{
		method: 'get',
		path: '/api/v1/people/leave-balance-registers',
		response: LeaveBalanceRegisterResponse
	},
	{ method: 'get', path: '/api/v1/people/leave-balances', response: LeaveBalancesResponse },
	{ method: 'get', path: '/api/v1/people/leave-previews', response: LeavePreviewDto },
	{ method: 'get', path: '/api/v1/people/leave-requests', response: ListLeaveRequestsResponse },
	{ method: 'post', path: '/api/v1/people/leave-requests', response: CreatedLeaveRequestResponse },
	{
		method: 'get',
		path: '/api/v1/people/leave-requests/:requestId',
		response: LeaveRequestDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/people/leave-requests/:requestId/approve',
		response: LeaveRequestDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/people/leave-requests/:requestId/cancel',
		response: LeaveRequestDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/people/leave-requests/:requestId/reject',
		response: LeaveRequestDetailDto
	},
	{ method: 'get', path: '/api/v1/people/leave-types', response: ListLeaveTypesResponse },
	{ method: 'post', path: '/api/v1/people/leave-types', response: CreatedLeaveTypeResponse },
	{
		method: 'patch',
		path: '/api/v1/people/leave-types/:leaveTypeId',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/people/leave-types/:leaveTypeId/deactivate',
		response: /*#__PURE__*/ z.void()
	},
	{
		method: 'post',
		path: '/api/v1/people/leave-types/:leaveTypeId/reactivate',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'get', path: '/api/v1/people/month-summary', response: ReviewMonthSummaryDto },
	{ method: 'get', path: '/api/v1/people/reviews', response: ListReviewsResponse },
	{ method: 'post', path: '/api/v1/people/reviews', response: CreatedReviewResponse },
	{ method: 'get', path: '/api/v1/people/reviews/:reviewId', response: ReviewDto },
	{ method: 'patch', path: '/api/v1/people/reviews/:reviewId', response: ReviewDto },
	{ method: 'post', path: '/api/v1/people/reviews/:reviewId/acknowledge', response: ReviewDto },
	{ method: 'post', path: '/api/v1/people/reviews/:reviewId/share', response: ReviewDto },
	{ method: 'get', path: '/api/v1/people/reviews/board', response: ReviewBoardResponse },
	{ method: 'get', path: '/api/v1/people/sign-ins', response: ListSignInsResponse },
	{ method: 'get', path: '/api/v1/people/team-today', response: TeamTodayResponse },
	{ method: 'get', path: '/api/v1/people/workday-rules', response: WorkdayPolicyDto },
	{ method: 'patch', path: '/api/v1/people/workday-rules', response: WorkdayPolicyDto },
	{
		method: 'post',
		path: '/api/v1/permission-requests',
		response: CreatePermissionRequestResponse
	},
	{ method: 'get', path: '/api/v1/permission-requests', response: ListPermissionRequestsResponse },
	{ method: 'get', path: '/api/v1/permission-requests/:requestId', response: PermissionRequestDto },
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/approve',
		response: PermissionRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/cancel',
		response: PermissionRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/permission-requests/:requestId/deny',
		response: PermissionRequestDto
	},
	{ method: 'get', path: '/api/v1/platform/audit/access', response: ListPlatformAccessResponse },
	{ method: 'get', path: '/api/v1/platform/catalogue/discount-rules', response: DiscountRuleDto },
	{ method: 'put', path: '/api/v1/platform/catalogue/discount-rules', response: DiscountRuleDto },
	{ method: 'get', path: '/api/v1/platform/catalogue/leads', response: ListCatalogueResponse },
	{ method: 'get', path: '/api/v1/platform/catalogue/leads/:id', response: CatalogueLeadDetailDto },
	{
		method: 'patch',
		path: '/api/v1/platform/catalogue/leads/:id',
		response: CatalogueLeadDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/catalogue/leads/:id/relist',
		response: CatalogueLeadDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/catalogue/leads/:id/reverifications',
		response: CatalogueLeadDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/catalogue/leads/:id/unlist',
		response: CatalogueLeadDetailDto
	},
	{
		method: 'get',
		path: '/api/v1/platform/catalogue/tiers',
		response: /*#__PURE__*/ z.array(TierDto)
	},
	{ method: 'put', path: '/api/v1/platform/catalogue/tiers/:tierId', response: TierDto },
	{ method: 'get', path: '/api/v1/platform/contact-uploads', response: ListContactUploadsResponse },
	{ method: 'get', path: '/api/v1/platform/contact-uploads/:id', response: ContactUploadDto },
	{
		method: 'post',
		path: '/api/v1/platform/contact-uploads/:id/approvals',
		response: ContactUploadDto
	},
	{
		method: 'get',
		path: '/api/v1/platform/email-change-requests',
		response: ListEmailChangeRequestsResponse
	},
	{
		method: 'get',
		path: '/api/v1/platform/email-change-requests/:requestId',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/email-change-requests/:requestId/approve',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/email-change-requests/:requestId/deny',
		response: EmailChangeRequestDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/impersonation/sessions',
		response: /*#__PURE__*/ z.union([
			CreateImpersonationSessionResponse,
			ReplayedImpersonationSessionResponse
		])
	},
	{
		method: 'get',
		path: '/api/v1/platform/impersonation/sessions',
		response: ListImpersonationSessionsResponse
	},
	{
		method: 'delete',
		path: '/api/v1/platform/impersonation/sessions/:sessionId',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'get', path: '/api/v1/platform/lead-entitlements', response: ListEntitlementsResponse },
	{ method: 'get', path: '/api/v1/platform/lead-entitlements/:tenantId', response: EntitlementDto },
	{ method: 'put', path: '/api/v1/platform/lead-entitlements/:tenantId', response: EntitlementDto },
	{ method: 'get', path: '/api/v1/platform/persons', response: PersonDto },
	{ method: 'get', path: '/api/v1/platform/persons/:personId', response: PersonDto },
	{ method: 'put', path: '/api/v1/platform/persons/:personId/email', response: PersonDto },
	{
		method: 'post',
		path: '/api/v1/platform/persons/:personId/global-suspend',
		response: PersonDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/persons/:personId/lift-global-suspension',
		response: PersonDto
	},
	{
		method: 'get',
		path: '/api/v1/platform/persons/:personId/memberships',
		response: ListPersonMembershipsResponse
	},
	{ method: 'post', path: '/api/v1/platform/persons/:personId/mfa-resets', response: PersonDto },
	{
		method: 'post',
		path: '/api/v1/platform/persons/:personId/password-resets',
		response: TemporaryPasswordResponse
	},
	{ method: 'patch', path: '/api/v1/platform/persons/:personId/profile', response: PersonDto },
	{ method: 'get', path: '/api/v1/platform/stats', response: PlatformStatsResponse },
	{ method: 'get', path: '/api/v1/platform/tenants', response: ListAllTenantsResponse },
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts',
		response: CreateUnverifiedContactResponse
	},
	{
		method: 'get',
		path: '/api/v1/platform/unverified-contacts',
		response: ListUnverifiedContactsResponse
	},
	{ method: 'get', path: '/api/v1/platform/unverified-contacts/:id', response: ContactDetailDto },
	{ method: 'patch', path: '/api/v1/platform/unverified-contacts/:id', response: ContactDetailDto },
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/calls',
		response: LogVerificationCallResponse
	},
	{
		method: 'get',
		path: '/api/v1/platform/unverified-contacts/:id/calls',
		response: ListContactCallsResponse
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/do-not-contact',
		response: ContactDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/do-not-contact/lift',
		response: ContactDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/reject',
		response: ContactDetailDto
	},
	{
		method: 'post',
		path: '/api/v1/platform/unverified-contacts/:id/verify',
		response: ContactDetailDto
	},
	{ method: 'post', path: '/api/v1/platform/unverified-contacts/bulk', response: BulkImportAnswer },
	{ method: 'post', path: '/api/v1/purchase/bill-previews', response: PurchaseBillPreview },
	{ method: 'post', path: '/api/v1/purchase/bills', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/bills', response: PurchaseBillPage },
	{ method: 'get', path: '/api/v1/purchase/bills/:billId', response: PurchaseBill },
	{ method: 'put', path: '/api/v1/purchase/bills/:billId', response: PurchaseBill },
	{ method: 'post', path: '/api/v1/purchase/bills/:billId/cancellations', response: PurchaseBill },
	{
		method: 'post',
		path: '/api/v1/purchase/bills/:billId/variance-acceptances',
		response: PurchaseBill
	},
	{
		method: 'post',
		path: '/api/v1/purchase/bills/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'post',
		path: '/api/v1/purchase/credit-applications',
		response: /*#__PURE__*/ z.union([PurchasePayment, OpeningPayableDto, PurchaseDebitNote])
	},
	{
		method: 'get',
		path: '/api/v1/purchase/credit-applications',
		response: PurchaseCreditApplicationPage
	},
	{
		method: 'post',
		path: '/api/v1/purchase/credit-applications/:applicationId/reversals',
		response: /*#__PURE__*/ z.union([PurchasePayment, OpeningPayableDto, PurchaseDebitNote])
	},
	{ method: 'post', path: '/api/v1/purchase/debit-notes', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/debit-notes', response: PurchaseDebitNotePage },
	{ method: 'get', path: '/api/v1/purchase/debit-notes/:noteId', response: PurchaseDebitNote },
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/:noteId/abandonments',
		response: PurchaseDebitNote
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/:noteId/cancellations',
		response: PurchaseDebitNote
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/:noteId/credit-notes',
		response: PurchaseDebitNote
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/:noteId/retry',
		response: PurchaseDebitNote
	},
	{
		method: 'post',
		path: '/api/v1/purchase/debit-notes/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'post', path: '/api/v1/purchase/goods-receipts', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/goods-receipts', response: PurchaseGoodsReceiptPage },
	{
		method: 'get',
		path: '/api/v1/purchase/goods-receipts/:receiptId',
		response: PurchaseGoodsReceipt
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts/:receiptId/abandonments',
		response: PurchaseGoodsReceipt
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts/:receiptId/cancellations',
		response: PurchaseGoodsReceipt
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts/:receiptId/cancellations/retry',
		response: PurchaseGoodsReceipt
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts/:receiptId/retry',
		response: PurchaseGoodsReceipt
	},
	{
		method: 'post',
		path: '/api/v1/purchase/goods-receipts/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/purchase/imports/:importId/credit-application-proposals',
		response: ImportCreditPreviewDto
	},
	{
		method: 'post',
		path: '/api/v1/purchase/imports/:importId/credit-applications',
		response: ApplyImportCreditsResponse
	},
	{ method: 'get', path: '/api/v1/purchase/job-work-balances', response: PurchaseBalances },
	{ method: 'post', path: '/api/v1/purchase/job-work-challans', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/job-work-challans', response: PurchaseChallanPage },
	{
		method: 'get',
		path: '/api/v1/purchase/job-work-challans/:challanId',
		response: PurchaseChallan
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans/:challanId/cancellations',
		response: PurchaseChallan
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans/:challanId/receipts',
		response: PurchaseChallan
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans/:challanId/receipts/:receiptId/cancellations',
		response: PurchaseChallan
	},
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-challans/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/purchase/job-work-returns', response: PurchaseItc04 },
	{
		method: 'post',
		path: '/api/v1/purchase/job-work-returns/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'post', path: '/api/v1/purchase/materials', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/materials', response: PurchaseMaterialPage },
	{ method: 'get', path: '/api/v1/purchase/materials/:materialId', response: PurchaseMaterial },
	{ method: 'patch', path: '/api/v1/purchase/materials/:materialId', response: PurchaseMaterial },
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/adjustments',
		response: PurchaseMaterial
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/deactivate',
		response: PurchaseMaterial
	},
	{
		method: 'get',
		path: '/api/v1/purchase/materials/:materialId/movements',
		response: PurchaseMovementPage
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/:materialId/reactivate',
		response: PurchaseMaterial
	},
	{
		method: 'post',
		path: '/api/v1/purchase/materials/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/purchase/materials/options', response: PurchaseMaterialOptions },
	{
		method: 'get',
		path: '/api/v1/purchase/opening-payables/:openingPayableId',
		response: OpeningPayableDto
	},
	{
		method: 'patch',
		path: '/api/v1/purchase/opening-payables/:openingPayableId',
		response: OpeningPayableDto
	},
	{
		method: 'post',
		path: '/api/v1/purchase/opening-payables/:openingPayableId/cancellations',
		response: OpeningPayableDto
	},
	{ method: 'post', path: '/api/v1/purchase/opening-payables/bulk', response: BulkLandingAnswer },
	{
		method: 'post',
		path: '/api/v1/purchase/opening-payables/bulk/retry',
		response: BulkRetryAnswer
	},
	{ method: 'post', path: '/api/v1/purchase/orders', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/orders', response: PurchaseOrderPage },
	{ method: 'get', path: '/api/v1/purchase/orders/:orderId', response: PurchaseOrder },
	{ method: 'patch', path: '/api/v1/purchase/orders/:orderId', response: PurchaseOrder },
	{ method: 'post', path: '/api/v1/purchase/orders/:orderId/cancel', response: PurchaseOrder },
	{ method: 'post', path: '/api/v1/purchase/orders/:orderId/placements', response: PurchaseOrder },
	{
		method: 'post',
		path: '/api/v1/purchase/orders/:orderId/short-closures',
		response: PurchaseOrder
	},
	{
		method: 'post',
		path: '/api/v1/purchase/orders/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/purchase/payables', response: PurchasePayablePage },
	{ method: 'get', path: '/api/v1/purchase/payables/ageing-buckets', response: PurchaseAgeing },
	{
		method: 'post',
		path: '/api/v1/purchase/payables/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'post', path: '/api/v1/purchase/payments', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/payments', response: PurchasePaymentPage },
	{ method: 'get', path: '/api/v1/purchase/payments/:paymentId', response: PurchasePayment },
	{
		method: 'post',
		path: '/api/v1/purchase/payments/:paymentId/cancellations',
		response: PurchasePayment
	},
	{
		method: 'post',
		path: '/api/v1/purchase/payments/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'get',
		path: '/api/v1/purchase/reorder-suggestions',
		response: /*#__PURE__*/ z
			.object({
				truncated: /*#__PURE__*/ z.boolean(),
				items: /*#__PURE__*/ z.array(
					/*#__PURE__*/ z
						.object({
							kind: /*#__PURE__*/ z.enum(['product', 'material']),
							item_id: /*#__PURE__*/ z.string().uuid(),
							name: /*#__PURE__*/ z.string(),
							on_hand: /*#__PURE__*/ z.number().int(),
							reorder_level: /*#__PURE__*/ z.number().int(),
							on_order: /*#__PURE__*/ z.number().int(),
							suggested_qty: /*#__PURE__*/ z.number().int(),
							last_supplier_id: /*#__PURE__*/ z.string().uuid().optional(),
							last_supplier_name: /*#__PURE__*/ z.string().optional(),
							last_rate_paise: /*#__PURE__*/ z.number().int().optional(),
							last_received_on: /*#__PURE__*/ z.string().optional()
						})
						.passthrough()
				)
			})
			.passthrough()
	},
	{ method: 'get', path: '/api/v1/purchase/reports/itc-summaries', response: Report },
	{ method: 'post', path: '/api/v1/purchase/reports/itc-summaries/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/purchase/reports/msme-outstandings', response: Report },
	{
		method: 'post',
		path: '/api/v1/purchase/reports/msme-outstandings/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/purchase/reports/purchase-lines', response: Report },
	{ method: 'post', path: '/api/v1/purchase/reports/purchase-lines/export', response: FileCreated },
	{ method: 'get', path: '/api/v1/purchase/reports/purchase-registers', response: Report },
	{
		method: 'post',
		path: '/api/v1/purchase/reports/purchase-registers/export',
		response: FileCreated
	},
	{ method: 'get', path: '/api/v1/purchase/summary', response: PurchaseSummary },
	{ method: 'post', path: '/api/v1/purchase/suppliers', response: PurchaseCreatedResponse },
	{ method: 'get', path: '/api/v1/purchase/suppliers', response: PurchaseSupplierPage },
	{ method: 'get', path: '/api/v1/purchase/suppliers/:supplierId', response: PurchaseSupplier },
	{ method: 'patch', path: '/api/v1/purchase/suppliers/:supplierId', response: PurchaseSupplier },
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers/:supplierId/credits',
		response: PurchaseSupplierCredits
	},
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers/:supplierId/deactivate',
		response: PurchaseSupplier
	},
	{
		method: 'get',
		path: '/api/v1/purchase/suppliers/:supplierId/ledger-entries',
		response: PurchaseLedgerPage
	},
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers/:supplierId/reactivate',
		response: PurchaseSupplier
	},
	{ method: 'post', path: '/api/v1/purchase/suppliers/bulk', response: BulkLandingAnswer },
	{ method: 'post', path: '/api/v1/purchase/suppliers/bulk/retry', response: BulkRetryAnswer },
	{
		method: 'post',
		path: '/api/v1/purchase/suppliers/export',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{ method: 'get', path: '/api/v1/purchase/suppliers/options', response: PurchaseSupplierOptions },
	{ method: 'get', path: '/api/v1/roles', response: ListRolesResponse },
	{ method: 'post', path: '/api/v1/roles', response: RoleDto },
	{ method: 'get', path: '/api/v1/roles/:roleId', response: RoleDto },
	{ method: 'patch', path: '/api/v1/roles/:roleId', response: RoleDto },
	{ method: 'post', path: '/api/v1/roles/:roleId/deactivate', response: RoleDto },
	{ method: 'patch', path: '/api/v1/roles/:roleId/parent', response: RoleDto },
	{ method: 'put', path: '/api/v1/roles/:roleId/permissions', response: RoleDto },
	{ method: 'post', path: '/api/v1/roles/:roleId/permissions/grant', response: RoleDto },
	{ method: 'post', path: '/api/v1/roles/:roleId/permissions/revoke', response: RoleDto },
	{ method: 'post', path: '/api/v1/roles/:roleId/reactivate', response: RoleDto },
	{ method: 'get', path: '/api/v1/sales-targets', response: SalesTargetsResponse },
	{ method: 'put', path: '/api/v1/sales-targets', response: SalesTargetsResponse },
	{
		method: 'get',
		path: '/api/v1/sales-targets/:membershipId/:periodId/history',
		response: SalesTargetHistoryResponse
	},
	{ method: 'put', path: '/api/v1/sales-targets/:periodId', response: SalesTargetsResponse },
	{ method: 'put', path: '/api/v1/saved-view-defaults', response: SavedViewListDto },
	{ method: 'get', path: '/api/v1/saved-views', response: SavedViewListDto },
	{ method: 'post', path: '/api/v1/saved-views', response: SavedViewCreatedDto },
	{ method: 'patch', path: '/api/v1/saved-views/:viewId', response: /*#__PURE__*/ z.void() },
	{
		method: 'post',
		path: '/api/v1/saved-views/:viewId/archivals',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'get', path: '/api/v1/search', response: SearchResponse },
	{ method: 'get', path: '/api/v1/search/records', response: RecordSearchResponse },
	{ method: 'get', path: '/api/v1/shared-documents/:shareTokenId', response: PrintDocument },
	{ method: 'post', path: '/api/v1/tasks/series', response: CreateTaskSeriesResponse },
	{ method: 'get', path: '/api/v1/tasks/series', response: ListTaskSeriesResponse },
	{ method: 'get', path: '/api/v1/tasks/series/:seriesId', response: TaskSeriesDto },
	{ method: 'patch', path: '/api/v1/tasks/series/:seriesId', response: TaskSeriesDto },
	{ method: 'post', path: '/api/v1/tasks/series/:seriesId/pause', response: TaskSeriesDto },
	{ method: 'post', path: '/api/v1/tasks/series/:seriesId/resume', response: TaskSeriesDto },
	{ method: 'post', path: '/api/v1/tasks/work-items', response: CreateWorkItemResponse },
	{ method: 'get', path: '/api/v1/tasks/work-items', response: ListWorkItemsResponse },
	{ method: 'get', path: '/api/v1/tasks/work-items/:workItemId', response: WorkItemDto },
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/approve', response: WorkItemDto },
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/:workItemId/assignments',
		response: ListWorkItemAssignmentsResponse
	},
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/cancel', response: WorkItemDto },
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/complete', response: WorkItemDto },
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/reassign', response: WorkItemDto },
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/return', response: WorkItemDto },
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/:workItemId/reviews',
		response: ListWorkItemReviewsResponse
	},
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/start', response: WorkItemDto },
	{ method: 'post', path: '/api/v1/tasks/work-items/:workItemId/submit', response: WorkItemDto },
	{
		method: 'post',
		path: '/api/v1/tasks/work-items/bulk-reassign',
		response: BulkReassignWorkItemsResponse
	},
	{ method: 'get', path: '/api/v1/tasks/work-items/dashboard', response: DashboardResponse },
	{
		method: 'get',
		path: '/api/v1/tasks/work-items/handover-summary',
		response: TasksHandoverSummaryResponse
	},
	{ method: 'get', path: '/api/v1/tenants', response: ListTenantsResponse },
	{ method: 'post', path: '/api/v1/tenants', response: RegisterTenantResponse },
	{ method: 'get', path: '/api/v1/tenants/:tenantId', response: TenantDto },
	{ method: 'post', path: '/api/v1/tenants/:tenantId/activate', response: TenantDto },
	{ method: 'patch', path: '/api/v1/tenants/:tenantId/admin-contact', response: TenantDto },
	{
		method: 'get',
		path: '/api/v1/tenants/:tenantId/audit/events',
		response: ListAuditEventsResponse
	},
	{ method: 'patch', path: '/api/v1/tenants/:tenantId/display-preferences', response: TenantDto },
	{
		method: 'get',
		path: '/api/v1/tenants/:tenantId/drug-licences',
		response: DrugLicenceListResponse
	},
	{
		method: 'post',
		path: '/api/v1/tenants/:tenantId/drug-licences',
		response: CreatedDrugLicenceResponse
	},
	{
		method: 'put',
		path: '/api/v1/tenants/:tenantId/drug-licences/:licenceId',
		response: DrugLicenceDto
	},
	{
		method: 'post',
		path: '/api/v1/tenants/:tenantId/drug-licences/:licenceId/activations',
		response: DrugLicenceDto
	},
	{
		method: 'post',
		path: '/api/v1/tenants/:tenantId/drug-licences/:licenceId/deactivations',
		response: DrugLicenceDto
	},
	{ method: 'patch', path: '/api/v1/tenants/:tenantId/profile', response: TenantDto },
	{ method: 'patch', path: '/api/v1/tenants/:tenantId/settings', response: TenantDto },
	{ method: 'patch', path: '/api/v1/tenants/:tenantId/statutory', response: TenantDto },
	{ method: 'post', path: '/api/v1/tenants/:tenantId/suspend', response: TenantDto },
	{ method: 'get', path: '/api/v1/users', response: ListUsersResponse },
	{ method: 'post', path: '/api/v1/users', response: CreateUserResponse },
	{ method: 'get', path: '/api/v1/users/:userId', response: UserDto },
	{ method: 'post', path: '/api/v1/users/:userId/departures', response: UserDto },
	{
		method: 'get',
		path: '/api/v1/users/:userId/documents',
		response: /*#__PURE__*/ z
			.object({
				items: /*#__PURE__*/ z.array(EmployeeDocument),
				has_more: /*#__PURE__*/ z.boolean()
			})
			.passthrough()
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/documents',
		response: /*#__PURE__*/ z.object({ id: /*#__PURE__*/ z.string().uuid() }).passthrough()
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/documents/:documentId/archivals',
		response: EmployeeDocument
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/documents/:documentId/export',
		response: /*#__PURE__*/ z.void()
	},
	{ method: 'put', path: '/api/v1/users/:userId/email', response: UserDto },
	{ method: 'put', path: '/api/v1/users/:userId/employment-details', response: UserDto },
	{ method: 'get', path: '/api/v1/users/:userId/handover-previews', response: HandoverPreviewDto },
	{ method: 'post', path: '/api/v1/users/:userId/handover-retries', response: UserDto },
	{ method: 'put', path: '/api/v1/users/:userId/manager', response: UserDto },
	{ method: 'delete', path: '/api/v1/users/:userId/manager', response: UserDto },
	{
		method: 'post',
		path: '/api/v1/users/:userId/password-resets',
		response: TemporaryPasswordResponse
	},
	{ method: 'patch', path: '/api/v1/users/:userId/permission-overrides', response: UserDto },
	{ method: 'patch', path: '/api/v1/users/:userId/profile', response: UserDto },
	{ method: 'post', path: '/api/v1/users/:userId/reactivate', response: ReactivateUserResponse },
	{
		method: 'get',
		path: '/api/v1/users/:userId/reporting-history',
		response: ListReportingHistoryResponse
	},
	{
		method: 'post',
		path: '/api/v1/users/:userId/reports/transfer',
		response: TransferReportsResponse
	},
	{ method: 'post', path: '/api/v1/users/:userId/roles', response: UserDto },
	{ method: 'delete', path: '/api/v1/users/:userId/roles/:roleId', response: UserDto },
	{ method: 'post', path: '/api/v1/users/:userId/switch-offs', response: UserDto },
	{ method: 'post', path: '/api/v1/users/activations', response: ActivateUsersResponse },
	{ method: 'post', path: '/api/v1/users/bulk', response: BulkImportAnswer },
	{ method: 'get', path: '/api/v1/users/names', response: MemberNamesResponse },
	{ method: 'get', path: '/api/v1/users/search', response: SearchMembersResponse }
];
