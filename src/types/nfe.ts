import type {
	CancelNfe,
	CorrectNfe,
	InutilizeNfe,
	NfceInvoiceRequest,
	NfceOfflineAccepted as NfceOfflineAcceptedSchema,
	NfeAccepted as NfeAcceptedSchema,
	NfeEvent as NfeEventSchema,
	NfeInutilization as NfeInutilizationSchema,
	NfeInvoiceRequest,
	NfeLastNumber as NfeLastNumberSchema,
	NfeNumberGap as NfeNumberGapSchema,
	NfeRequest,
	Nfe as NfeSchema,
	NfeSettings as NfeSettingsSchema,
	NfeValidation as NfeValidationSchema,
	UpdateCompanyNfeSettings,
} from "./openapi";

/** NF-e (model 55) or NFC-e (model 65). Available in homologação (test) only for now. */
export type NfeType = "nfe" | "nfce";

export type Nfe = NfeSchema;
export type NfeAccepted = NfeAcceptedSchema;
export type NfceOfflineAccepted = NfceOfflineAcceptedSchema;
export type NfeEvent = NfeEventSchema;
export type NfeInutilization = NfeInutilizationSchema;
export type NfeLastNumber = NfeLastNumberSchema;
export type NfeNumberGap = NfeNumberGapSchema;
export type NfeSettings = NfeSettingsSchema;
export type NfeValidation = NfeValidationSchema;

/** Body of `invoices.create` and `invoices.validate` for an NF-e or a NFC-e (`type` says which). */
export type NfeCreateParams = NfeInvoiceRequest | NfceInvoiceRequest;
/** Body of `invoices.resubmit`: the corrected NF-e or NFC-e of a rejected note. */
export type NfeResubmitParams = NfeRequest;
export type NfeCancelParams = CancelNfe;
export type NfeCorrectParams = CorrectNfe;
export type NfeSettingsUpdateParams = UpdateCompanyNfeSettings;
export type NfeInutilizationCreateParams = InutilizeNfe & { type: NfeType };

export interface NfeInutilizationListParams {
	type: NfeType;
	companyId?: string;
	status?: NfeInutilization["status"];
	limit?: number;
	cursor?: string;
}

export interface NfeNumberingParams {
	type: NfeType;
	companyId?: string;
}
