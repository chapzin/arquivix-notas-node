export { VERSION } from "./version";

export { Arquivix, type ArquivixOptions } from "./client";
export {
	ArquivixApiError,
	type ArquivixApiErrorInit,
	type ArquivixErrorDetail,
	type Result,
} from "./error";
export { ArquivixWebhooks, type VerifySignatureV1Options } from "./webhooks";
export type { DownloadedFile, Query, TransportOptions, Unwrap } from "./transport";

export type { Paginated, Pagination } from "./types/common";
export type {
	AccountantSendOutcome,
	AccountantSendParams,
	AccountantSendRecord,
	AccountantSettingsResult,
	AccountantSettingsUpdateResult,
	AccountantUpdateParams,
	Company,
	CompanyAddressInput,
	CompanyCreateParams,
	CompanyUpdateParams,
	DpsNumberingCheck,
	DpsSequence,
	DpsSequenceConfirmParams,
	DpsSequenceSetParams,
	FiscalProfile,
	FiscalProfileUpsertParams,
	RevenueSummary,
	ServiceFavorite,
	ServiceFavoriteCreateParams,
	ServiceTaxProfile,
	ServiceTaxProfileCreateParams,
	ServiceTaxProfileUpdateParams,
	TaxRegime,
} from "./types/company";
export type {
	Certificate,
	CertificateProcurador,
	CertificateUploadParams,
} from "./types/certificate";
export type {
	Cte,
	CteAccepted,
	CteCancelParams,
	CteCorrectParams,
	CteCreateParams,
	CteEvent,
	CteListParams,
	CteReadiness,
} from "./types/cte";
export type {
	Nfe,
	NfeAccepted,
	NfeCancelParams,
	NfeCorrectParams,
	NfeCreateParams,
	NfeEvent,
	NfeInutilization,
	NfeInutilizationCreateParams,
	NfeInutilizationListParams,
	NfeLastNumber,
	NfeNumberGap,
	NfeNumberingParams,
	NfeResubmitParams,
	NfeSettings,
	NfeSettingsUpdateParams,
	NfeType,
	NfeValidation,
	NfceOfflineAccepted,
} from "./types/nfe";
export type {
	ServiceCodeCandidate,
	ServiceCodeSuggestion,
	ServiceCodeSuggestParams,
} from "./types/service-code";
export type {
	CnpjProfile,
	Customer,
	CustomerSearchParams,
	CustomerUpdateParams,
} from "./types/customer";
export type { FiscalPortalStatus } from "./types/portal";
export type {
	Device,
	DeviceRegisterParams,
	EmailPreferences,
	EmailPreferencesUpdateParams,
	ExternalInvoice,
	ExternalInvoiceListParams,
	InvoicePix,
	InvoicePixUnavailable,
	NotificationPreferences,
	NotificationPreferencesUpdateParams,
	PaymentReminder,
	PaymentReminderSetParams,
	PaymentTermsParams,
	PixKey,
	PixKeySetParams,
} from "./types/receivables";
export type { ExplainedError, Pendency } from "./types/openapi";
export {
	INVOICE_CANCELLATION_REASONS,
	INVOICE_PAYMENT_FILTERS,
	type CalculatedTax,
	type CalculatedTaxAmount,
	type Invoice,
	type InvoiceBatchError,
	type InvoiceBatchItem,
	type InvoiceBatchParams,
	type InvoiceBatchResult,
	type InvoiceBatchSummary,
	type InvoiceCalculation,
	type InvoiceCancellationReason,
	type InvoiceCancelParams,
	type InvoiceCreateParams,
	type InvoiceCustomerAddress,
	type InvoiceCustomerInput,
	type InvoiceDownloadUrl,
	type InvoiceEmailResult,
	type InvoiceEvent,
	type InvoiceForeignCustomer,
	type InvoiceImmediateCreateParams,
	type InvoiceListParams,
	type InvoicePaymentFilter,
	type InvoiceOptionsInput,
	type InvoiceOverview,
	type InvoicePackageSummary,
	type InvoiceRecurrence,
	type InvoiceReviewParams,
	type InvoiceReviewResult,
	type InvoiceScheduleCreateParams,
	type InvoiceServiceFiscal,
	type InvoiceServiceInput,
	type InvoiceServiceSnapshot,
	type InvoiceStage,
	type InvoiceStatus,
	type InvoiceSubstituteParams,
	type InvoiceSubstituteService,
} from "./types/invoice";
export {
	isSchedule,
	type Schedule,
	type ScheduleListParams,
	type ScheduleRun,
	type ScheduleRunListParams,
	type ScheduleStatus,
	type ScheduleUpdateParams,
} from "./types/schedule";
export type {
	ImportEmitParams,
	ImportJob,
	ImportRow,
	ImportRowListParams,
	ImportRowUpdateParams,
	ImportStartParams,
	ImportStarted,
} from "./types/import";
export type {
	IntegrationCompleteCustomerParams,
	IntegrationConnection,
	IntegrationConnectionCreateParams,
	IntegrationConnectionCreated,
	IntegrationConnectionUpdateParams,
	IntegrationEvent,
	IntegrationIgnoreParams,
	IntegrationMatchPaymentParams,
	IntegrationOperation,
	IntegrationOperationDetail,
	IntegrationOperationResolved,
	IntegrationOperationRetry,
	IntegrationPaymentCandidate,
	IntegrationPaymentMatch,
	IntegrationResolveParams,
	IntegrationProvider,
	IntegrationRule,
	IntegrationRuleInput,
	IntegrationUnmatchedPayment,
} from "./types/integration";
export {
	WEBHOOK_EVENTS,
	type Webhook,
	type WebhookCreateParams,
	type WebhookDelivery,
	type WebhookDeliveryListParams,
	type WebhookDeliveryStats,
	type WebhookEvent,
	type WebhookListParams,
	type WebhookTestResult,
	type WebhookWithSecret,
} from "./types/webhook";
export type {
	CreditBalance,
	CreditHistoryParams,
	CreditPlan,
	CreditPurchasePreview,
	CreditTransaction,
	PlanQuote,
	PlanRecommendation,
} from "./types/credits";
export type { BillingPlanResponse, QuotaStatus } from "./types/billing";
export type * as Schemas from "./types/openapi";
export type { CompanyListParams } from "./resources/companies";
export type { CertificateListParams } from "./resources/certificates";
export type { InvoiceEmailOptions, InvoiceIdempotencyOptions } from "./resources/invoices";
export type { InvoicePackageDownloadParams } from "./resources/invoice-package";
