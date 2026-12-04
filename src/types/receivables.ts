import type {
	Device as DeviceSchema,
	EmailPreferences as EmailPreferencesSchema,
	ExternalInvoice as ExternalInvoiceSchema,
	InvoicePix as InvoicePixSchema,
	NotificationPreferences as NotificationPreferencesSchema,
	PaymentReminder as PaymentReminderSchema,
	PixKey as PixKeySchema,
	RegisterDevice,
	SetPaymentReminder,
	SetPaymentTerms,
	SetPixKey,
	UpdateEmailPreferences,
	UpdateNotificationPreferences,
} from "./openapi";

/**
 * Pix key of the company. The Pix is static (the key of the company plus the amount of the note):
 * there is no automatic reconciliation, the issuer marks the note paid by hand.
 */
export type PixKey = PixKeySchema;
export type PixKeySetParams = SetPixKey;
/**
 * Static Pix BR Code of an authorized note, with what the customer pays according to the authorized
 * NFS-e. `copiaECola` is null when there is nothing to pay, or when `unavailable` says why the note
 * goes without a Pix (the amount is in doubt).
 */
export type InvoicePix = InvoicePixSchema;
/** Why a note goes without a Pix: `code` (open string) and `message` in Portuguese, for the issuer. */
export type InvoicePixUnavailable = NonNullable<InvoicePixSchema["unavailable"]>;
/** Due date (YYYY-MM-DD) and payment reminder of a note; send both, null clears. */
export type PaymentTermsParams = SetPaymentTerms;
export type EmailPreferences = EmailPreferencesSchema;
export type EmailPreferencesUpdateParams = UpdateEmailPreferences;

/**
 * Payment reminder of a company: off by default. When on, the customer of each NFS-e issued after
 * `enabledAt` gets at most 2 e-mails with the Pix of the note while it is authorized and not paid.
 */
export type PaymentReminder = PaymentReminderSchema;
export type PaymentReminderSetParams = SetPaymentReminder;
/** A phone registered for push notices; the token is never shown back. */
export type Device = DeviceSchema;
export type DeviceRegisterParams = RegisterDevice;
export type NotificationPreferences = NotificationPreferencesSchema;
export type NotificationPreferencesUpdateParams = UpdateNotificationPreferences;
/** NFS-e imported read only from the national portal: issued outside Arquivix Notas or received as taker. */
export type ExternalInvoice = ExternalInvoiceSchema;

export interface ExternalInvoiceListParams {
	companyId?: string;
	direction?: "issued" | "received";
	year?: number;
	limit?: number;
	cursor?: string;
}
