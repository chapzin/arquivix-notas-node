import { BillingResource } from "./resources/billing";
import { CertificatesResource } from "./resources/certificates";
import { CnpjResource } from "./resources/cnpj";
import { CompaniesResource } from "./resources/companies";
import { CreditsResource } from "./resources/credits";
import { CteResource } from "./resources/cte";
import { CustomersResource } from "./resources/customers";
import { DevicesResource } from "./resources/devices";
import { EmailPreferencesResource } from "./resources/email-preferences";
import { ExternalInvoicesResource } from "./resources/external-invoices";
import { FiscalPortalResource } from "./resources/fiscal-portal";
import { HealthResource } from "./resources/health";
import { ImportsResource } from "./resources/imports";
import { IntegrationsResource } from "./resources/integrations";
import { InvoicesResource } from "./resources/invoices";
import { NotificationPreferencesResource } from "./resources/notification-preferences";
import { PlansResource } from "./resources/plans";
import { SchedulesResource } from "./resources/schedules";
import { ServiceCodesResource } from "./resources/service-codes";
import { WebhooksResource } from "./resources/webhooks";
import { type FetchLike, HttpTransport } from "./transport";

export interface ArquivixOptions {
	apiKey?: string;
	baseUrl?: string;
	prefix?: string;
	timeoutMs?: number;
	fetch?: FetchLike;
	allowInsecureHttp?: boolean;
}

const DEFAULT_BASE_URL = "https://api-notas.arquivix.com";

export class Arquivix {
	readonly billing: BillingResource;
	readonly certificates: CertificatesResource;
	readonly companies: CompaniesResource;
	readonly cnpj: CnpjResource;
	readonly credits: CreditsResource;
	readonly cte: CteResource;
	readonly customers: CustomersResource;
	/** Signed-in person only: an API key gets `403 ERROR_USER_REQUIRED`. */
	readonly devices: DevicesResource;
	readonly emailPreferences: EmailPreferencesResource;
	readonly externalInvoices: ExternalInvoicesResource;
	readonly fiscalPortal: FiscalPortalResource;
	readonly health: HealthResource;
	readonly imports: ImportsResource;
	readonly integrations: IntegrationsResource;
	readonly invoices: InvoicesResource;
	/** Signed-in person only: an API key gets `403 ERROR_USER_REQUIRED`. */
	readonly notificationPreferences: NotificationPreferencesResource;
	readonly plans: PlansResource;
	readonly schedules: SchedulesResource;
	/** Preview: the route is not in the published contract yet. */
	readonly serviceCodes: ServiceCodesResource;
	readonly webhooks: WebhooksResource;

	constructor(options: ArquivixOptions = {}) {
		const apiKey = options.apiKey || process.env.ARQUIVIX_API_KEY;
		if (!apiKey) {
			throw new Error("Arquivix: apiKey is required — pass apiKey or set ARQUIVIX_API_KEY");
		}
		if (typeof globalThis.fetch !== "function" && options.fetch === undefined) {
			throw new Error("Arquivix: Node.js 18+ is required (global fetch missing)");
		}
		const baseUrl = options.baseUrl || process.env.ARQUIVIX_BASE_URL || DEFAULT_BASE_URL;
		const http = new HttpTransport({
			apiKey,
			baseUrl,
			prefix: options.prefix,
			timeoutMs: options.timeoutMs,
			fetch: options.fetch,
			allowInsecureHttp: options.allowInsecureHttp,
		});
		this.billing = new BillingResource(http);
		this.certificates = new CertificatesResource(http);
		this.cnpj = new CnpjResource(http);
		this.credits = new CreditsResource(http);
		this.cte = new CteResource(http);
		this.customers = new CustomersResource(http);
		this.devices = new DevicesResource(http);
		this.emailPreferences = new EmailPreferencesResource(http);
		this.externalInvoices = new ExternalInvoicesResource(http);
		this.fiscalPortal = new FiscalPortalResource(http);
		this.imports = new ImportsResource(http);
		this.integrations = new IntegrationsResource(http);
		this.schedules = new SchedulesResource(http);
		this.serviceCodes = new ServiceCodesResource(http);
		this.companies = new CompaniesResource(http);
		this.health = new HealthResource(http);
		this.webhooks = new WebhooksResource(http);
		this.invoices = new InvoicesResource(http);
		this.notificationPreferences = new NotificationPreferencesResource(http);
		this.plans = new PlansResource(http);
	}
}
