import type { Result } from "../error";
import { type DownloadedFile, type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	Invoice,
	InvoiceBatchItem,
	InvoiceBatchSummary,
	InvoiceCalculation,
	InvoiceCancelParams,
	InvoiceCreateParams,
	InvoiceDownloadUrl,
	InvoiceEmailResult,
	InvoiceEvent,
	InvoiceImmediateCreateParams,
	InvoiceListParams,
	InvoiceOverview,
	InvoiceReviewParams,
	InvoiceReviewResult,
	InvoiceScheduleCreateParams,
	InvoiceSubstituteParams,
} from "../types/invoice";
import type {
	NfceOfflineAccepted,
	Nfe,
	NfeAccepted,
	NfeCancelParams,
	NfeCorrectParams,
	NfeCreateParams,
	NfeEvent,
	NfeLastNumber,
	NfeNumberGap,
	NfeNumberingParams,
	NfeResubmitParams,
	NfeValidation,
} from "../types/nfe";
import type { ProductCalculateRequest, ProductCalculation } from "../types/openapi";
import type { InvoicePix, PaymentTermsParams } from "../types/receivables";
import type { Schedule } from "../types/schedule";
import { InvoiceInutilizationsResource } from "./invoice-inutilizations";

export interface InvoiceIdempotencyOptions {
	idempotencyKey?: string;
}

export interface InvoiceEmailOptions extends InvoiceIdempotencyOptions {
	/** Send to this address instead of the customer's. */
	email?: string;
}

export class InvoicesResource {
	/** Voiding of NF-e/NFC-e number ranges. */
	readonly inutilizations: InvoiceInutilizationsResource;

	constructor(private readonly http: HttpTransport) {
		this.inutilizations = new InvoiceInutilizationsResource(http);
	}

	/**
	 * Issue an invoice, or schedule one (`POST /invoices`). With `options.type` `IMMEDIATE` (the
	 * default) the answer is the queued `Invoice`; with `SCHEDULE` or `RECURRING` it is the
	 * `Schedule` (snake_case fields), and the note only exists when the schedule runs. Use
	 * `isSchedule` to tell the two apart when the type is not known at compile time.
	 */
	create(
		params: InvoiceScheduleCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Schedule>>;
	create(
		params: InvoiceImmediateCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Invoice>>;
	create(
		params: InvoiceCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Invoice | Schedule>>;
	/** NF-e or NFC-e (`type` `nfe`/`nfce`), in homologação (test) only for now. */
	create(
		params: NfeCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<NfeAccepted | NfceOfflineAccepted | Schedule>>;
	create(
		params: InvoiceCreateParams | NfeCreateParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<Invoice | Schedule | NfeAccepted | NfceOfflineAccepted>> {
		return this.http.request<Invoice | Schedule | NfeAccepted | NfceOfflineAccepted>({
			method: "POST",
			path: "/invoices",
			body: params,
			idempotencyKey: options.idempotencyKey,
		});
	}

	/**
	 * Request the issuance of 1 to 50 invoices in one call (`POST /invoices/batches`), for one
	 * company or several. Items are checked one by one: valid ones are saved together, invalid ones
	 * come back `rejected` with the reason and are not saved. Match `results[].index` to the item
	 * you sent, fix only the rejected ones and send them again. Send an `idempotencyKey` per item: the
	 * `Idempotency-Key` header is not used by this route.
	 */
	createBatch(invoices: InvoiceBatchItem[]): Promise<Result<InvoiceBatchSummary>> {
		return this.http.request<InvoiceBatchSummary>({
			method: "POST",
			path: "/invoices/batches",
			body: { invoices },
		});
	}

	/**
	 * Pre-emission tax estimate (`POST /invoices/calculate`): nothing is issued, stored or charged.
	 * A fiscal problem is not an error: it comes back with `status: "blocked"`.
	 */
	calculate(params: InvoiceCreateParams): Promise<Result<InvoiceCalculation>>;
	/** Estimate of an NF-e or NFC-e (`type` `nfe`/`nfce`): Simples credit and approximate taxes. */
	calculate(params: ProductCalculateRequest): Promise<Result<ProductCalculation>>;
	calculate(
		params: InvoiceCreateParams | ProductCalculateRequest,
	): Promise<Result<InvoiceCalculation | ProductCalculation>> {
		return this.http.request<InvoiceCalculation | ProductCalculation>({
			method: "POST",
			path: "/invoices/calculate",
			body: params,
		});
	}

	get(id: string): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}`,
		});
	}

	list(params: InvoiceListParams = {}): Promise<Result<Paginated<Invoice>>> {
		return this.http.list<Invoice>("/invoices", this.listQuery(params), mapPlain);
	}

	iterate(params: InvoiceListParams = {}): AsyncGenerator<Invoice, void, undefined> {
		return this.http.iterate<Invoice>("/invoices", this.listQuery(params), mapPlain);
	}

	events(
		id: string,
		params: { limit?: number; cursor?: string } = {},
	): Promise<Result<Paginated<InvoiceEvent>>> {
		return this.http.list<InvoiceEvent>(
			`/invoices/${encodeURIComponent(id)}/events`,
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
		);
	}

	/** `layout` is the paper of the NFC-e cupom (`80mm` default, or `a4`); NFS-e and NF-e ignore it. */
	pdf(id: string, params: { layout?: "80mm" | "a4" } = {}): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/pdf`,
			query: { layout: params.layout },
		});
	}

	xml(id: string): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({ method: "GET", path: `/invoices/${encodeURIComponent(id)}/xml` });
	}

	downloadUrl(id: string, format: "pdf" | "xml"): Promise<Result<InvoiceDownloadUrl>> {
		return this.http.request<InvoiceDownloadUrl>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/download-url`,
			body: { format },
		});
	}

	/** Request the invoice e-mail (`POST /invoices/{id}/email`), to the customer or to `options.email`. */
	sendEmail(id: string, options: InvoiceEmailOptions = {}): Promise<Result<InvoiceEmailResult>> {
		return this.http.request<InvoiceEmailResult>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/email`,
			body: options.email !== undefined ? { email: options.email } : undefined,
			idempotencyKey: options.idempotencyKey,
		});
	}

	/**
	 * Replace an authorized invoice with a corrected one (`POST /invoices/{id}/substitute`): only
	 * `description` (why), `service.description`, `purchaseOrder` and `notes` can change.
	 */
	substitute(
		id: string,
		params: InvoiceSubstituteParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/substitute`,
			body: params,
			idempotencyKey: options.idempotencyKey,
		});
	}

	/**
	 * Counts and daily activity of the key's environment (`GET /invoices/overview`). `source: "all"` or
	 * `"external"` also brings the NFS-e imported from the national portal (`source: "external"` lines).
	 */
	overview(
		params: { period?: "7d" | "30d"; source?: "arquivix" | "all" | "external" } = {},
	): Promise<Result<InvoiceOverview>> {
		return this.http.request<InvoiceOverview>({
			method: "GET",
			path: "/invoices/overview",
			query: { period: params.period, source: params.source },
		});
	}

	/**
	 * Resolve invoices in `manual_review` (up to 100): `retry` sends the same DPS again, `discard`
	 * rejects it once the portal confirms the DPS was never registered.
	 */
	review(params: InvoiceReviewParams): Promise<Result<InvoiceReviewResult>> {
		return this.http.request<InvoiceReviewResult>({
			method: "POST",
			path: "/invoices/review",
			body: params,
		});
	}

	/**
	 * Cancel an invoice (`POST /invoices/{id}/cancel`). A queued invoice is cancelled at once
	 * (`status: "cancelled"`); an authorized one moves to `cancelling` while the cancellation is
	 * processed, and a processing one keeps `processing` with `cancellationRequestedAt` set.
	 * Call `get` later to see the outcome: `cancelled` when done, or back to `authorized` with
	 * `lastErrorCode` when the cancellation was rejected.
	 */
	cancel(id: string, params: InvoiceCancelParams): Promise<Result<Invoice>>;
	/** NF-e or NFC-e: `type` and the justification (15 to 255 characters). */
	cancel(id: string, params: NfeCancelParams): Promise<Result<Nfe>>;
	cancel(
		id: string,
		params: InvoiceCancelParams | NfeCancelParams,
	): Promise<Result<Invoice | Nfe>> {
		return this.http.request<Invoice | Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/cancel`,
			body: params,
		});
	}

	/** Find a note by the `externalId` you sent when issuing it: an NFS-e (`Invoice`) or an NF-e/NFC-e (`Nfe`). */
	getByExternalId(externalId: string): Promise<Result<Invoice | Nfe>> {
		return this.http.request<Invoice | Nfe>({
			method: "GET",
			path: `/invoices/external/${encodeURIComponent(externalId)}`,
		});
	}

	/**
	 * Dry-run of an NF-e or NFC-e: nothing is saved, no credit is used and the SEFAZ is not called.
	 * `includeXml` returns the preview XML (without a real signature).
	 */
	validate(
		params: NfeCreateParams,
		options: { includeXml?: boolean } = {},
	): Promise<Result<NfeValidation>> {
		return this.http.request<NfeValidation>({
			method: "POST",
			path: "/invoices/validate",
			query: {
				includeXml: options.includeXml === undefined ? undefined : String(options.includeXml),
			},
			body: params,
		});
	}

	/** Send a rejected NF-e or NFC-e again with corrected data (`PUT /invoices/{id}`). */
	resubmit(id: string, params: NfeResubmitParams): Promise<Result<NfeAccepted>> {
		return this.http.request<NfeAccepted>({
			method: "PUT",
			path: `/invoices/${encodeURIComponent(id)}`,
			body: params,
		});
	}

	/** Correction letter (CC-e) of an authorized NF-e. The NFC-e has none. */
	correct(id: string, params: NfeCorrectParams): Promise<Result<NfeEvent>> {
		return this.http.request<NfeEvent>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/corrections`,
			body: params,
		});
	}

	/**
	 * Static Pix of an authorized note (key of the company, no reconciliation): the amount the customer
	 * pays by the authorized NFS-e, or `unavailable` when it is in doubt.
	 */
	pix(id: string): Promise<Result<InvoicePix>> {
		return this.http.request<InvoicePix>({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/pix`,
		});
	}

	/** Marks the note paid by hand (`paidAt`); nothing is reconciled automatically. */
	markPaid(id: string): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/paid`,
		});
	}

	/**
	 * Due date (`dueDate`, YYYY-MM-DD) and payment reminder (`reminder`) of an authorized NFS-e; send
	 * both, null clears. `409 ERROR_INVOICE_NOT_PAYABLE` when not authorized;
	 * `422 ERROR_PAYMENT_DUE_DATE_INVALID` for a date before the issue or more than a year ahead.
	 */
	setPaymentTerms(id: string, params: PaymentTermsParams): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "PUT",
			path: `/invoices/${encodeURIComponent(id)}/payment-terms`,
			body: params,
		});
	}

	/** Undoes `markPaid` (`paidAt` back to null). */
	unmarkPaid(id: string): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "DELETE",
			path: `/invoices/${encodeURIComponent(id)}/paid`,
		});
	}

	/** Give up a rejected NF-e or NFC-e. */
	discard(id: string): Promise<Result<Nfe>> {
		return this.http.request<Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/discard`,
		});
	}

	/** Ask the SEFAZ again for an NF-e or NFC-e without a final answer. */
	sync(id: string): Promise<Result<Nfe>> {
		return this.http.request<Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/sync`,
		});
	}

	eventXml(id: string, eventId: string): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/xml`,
		});
	}

	/** Last NF-e/NFC-e number used per company and series. */
	numbering(params: NfeNumberingParams): Promise<Result<NfeLastNumber[]>> {
		return this.http.request<NfeLastNumber[]>({
			method: "GET",
			path: "/invoices/numbering",
			query: { type: params.type, companyId: params.companyId },
		});
	}

	/** Skipped NF-e/NFC-e numbers per company and series, to void with `inutilizations.create`. */
	numberGaps(params: NfeNumberingParams): Promise<Result<NfeNumberGap[]>> {
		return this.http.request<NfeNumberGap[]>({
			method: "GET",
			path: "/invoices/number-gaps",
			query: { type: params.type, companyId: params.companyId },
		});
	}

	private listQuery(params: InvoiceListParams): Query {
		return {
			type: params.type,
			origin: params.origin,
			companyId: params.companyId,
			status: params.status,
			from: params.from,
			to: params.to,
			externalId: params.externalId,
			customerTaxId: params.customerTaxId,
			payment: params.payment,
			limit: params.limit,
			cursor: params.cursor,
		};
	}
}
