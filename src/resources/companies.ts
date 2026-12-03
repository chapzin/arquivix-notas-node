import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	Company,
	CompanyCreateParams,
	CompanyUpdateParams,
	RevenueSummary,
} from "../types/company";
import type { NfeSettings, NfeSettingsUpdateParams } from "../types/nfe";
import type {
	PaymentReminder,
	PaymentReminderSetParams,
	PixKey,
	PixKeySetParams,
} from "../types/receivables";
import { AccountantPackageResource } from "./accountant-package";
import { DpsSequenceResource } from "./dps-sequence";
import { FiscalProfilesResource } from "./fiscal-profiles";
import { InvoicePackageResource } from "./invoice-package";
import { ServiceFavoritesResource } from "./service-favorites";
import { ServiceTaxProfilesResource } from "./service-tax-profiles";

export interface CompanyListParams {
	limit?: number;
	cursor?: string;
}

function listQuery(params: CompanyListParams): Query {
	return { limit: params.limit, cursor: params.cursor };
}

export class CompaniesResource {
	readonly accountantPackage: AccountantPackageResource;
	readonly dpsSequence: DpsSequenceResource;
	readonly fiscalProfiles: FiscalProfilesResource;
	readonly invoicePackage: InvoicePackageResource;
	readonly serviceFavorites: ServiceFavoritesResource;
	readonly serviceTaxProfiles: ServiceTaxProfilesResource;

	constructor(private readonly http: HttpTransport) {
		this.accountantPackage = new AccountantPackageResource(http);
		this.dpsSequence = new DpsSequenceResource(http);
		this.fiscalProfiles = new FiscalProfilesResource(http);
		this.invoicePackage = new InvoicePackageResource(http);
		this.serviceFavorites = new ServiceFavoritesResource(http);
		this.serviceTaxProfiles = new ServiceTaxProfilesResource(http);
	}

	create(params: CompanyCreateParams): Promise<Result<Company>> {
		return this.http.request<Company>({ method: "POST", path: "/companies", body: params });
	}

	list(params: CompanyListParams = {}): Promise<Result<Paginated<Company>>> {
		return this.http.list<Company>("/companies", listQuery(params), mapPlain);
	}

	iterate(params: CompanyListParams = {}): AsyncGenerator<Company, void, undefined> {
		return this.http.iterate<Company>("/companies", listQuery(params), mapPlain);
	}

	get(id: string): Promise<Result<Company>> {
		return this.http.request<Company>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}`,
		});
	}

	update(id: string, params: CompanyUpdateParams): Promise<Result<Company>> {
		return this.http.request<Company>({
			method: "PATCH",
			path: `/companies/${encodeURIComponent(id)}`,
			body: params,
		});
	}

	remove(id: string): Promise<Result<Record<string, unknown> | null>> {
		return this.http.request<Record<string, unknown> | null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(id)}`,
		});
	}

	/**
	 * Revenue of the year against the limit of the regime (`GET /companies/{id}/revenue-summary`):
	 * authorized NFS-e by competence date, month by month, with the top customers and services.
	 * Without `year`, the current year in São Paulo. `origem` (`todas` by default, `arquivix`,
	 * `externa`) filters the totals by origin; `faturado_por_origem` and the limit fields always add both.
	 */
	revenueSummary(
		id: string,
		params: { year?: number; origem?: "todas" | "arquivix" | "externa" } = {},
	): Promise<Result<RevenueSummary>> {
		return this.http.request<RevenueSummary>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}/revenue-summary`,
			query: { year: params.year, origem: params.origem },
		});
	}

	/** Payment reminder to the customers of the company (off by default). */
	getPaymentReminder(id: string): Promise<Result<PaymentReminder>> {
		return this.http.request<PaymentReminder>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}/payment-reminder`,
		});
	}

	/**
	 * Turns the payment reminder on or off: at most 2 e-mails with the Pix of the note, `daysAfterIssue`
	 * (1 to 30, default 3) apart. `replyTo: null` uses the e-mail of the account owner.
	 */
	setPaymentReminder(
		id: string,
		params: PaymentReminderSetParams,
	): Promise<Result<PaymentReminder>> {
		return this.http.request<PaymentReminder>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(id)}/payment-reminder`,
			body: params,
		});
	}

	/** Pix key of the company, or `null` when it has none. */
	getPixKey(id: string): Promise<Result<PixKey | null>> {
		return this.http.request<PixKey | null>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}/pix-key`,
		});
	}

	/**
	 * Saves the Pix key printed on the notes as a static Pix (no automatic reconciliation). A key that is
	 * not the CNPJ of the company needs `declaredByOwner: true`.
	 */
	setPixKey(id: string, params: PixKeySetParams): Promise<Result<PixKey>> {
		return this.http.request<PixKey>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(id)}/pix-key`,
			body: params,
		});
	}

	/** Removes the Pix key; the notes stop carrying the Pix code. */
	deletePixKey(id: string): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(id)}/pix-key`,
		});
	}

	/** NF-e/NFC-e settings of the company; `check: "sefaz"` also asks the SEFAZ about the IE. */
	getNfeSettings(id: string, params: { check?: "sefaz" } = {}): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}/nfe-settings`,
			query: { check: params.check },
		});
	}

	updateNfeSettings(id: string, params: NfeSettingsUpdateParams): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(id)}/nfe-settings`,
			body: params,
		});
	}
}
