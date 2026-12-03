import type {
	EmailPreferences as EmailPreferencesSchema,
	InvoicePix as InvoicePixSchema,
	PixKey as PixKeySchema,
	SetPixKey,
	UpdateEmailPreferences,
} from "./openapi";

/**
 * Pix key of the company. The Pix is static (the key of the company plus the amount of the note):
 * there is no automatic reconciliation, the issuer marks the note paid by hand.
 */
export type PixKey = PixKeySchema;
export type PixKeySetParams = SetPixKey;
/** Static Pix BR Code of the net amount of an authorized note; `copiaECola` is null when there is nothing to pay. */
export type InvoicePix = InvoicePixSchema;
export type EmailPreferences = EmailPreferencesSchema;
export type EmailPreferencesUpdateParams = UpdateEmailPreferences;
