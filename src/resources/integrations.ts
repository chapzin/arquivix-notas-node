import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type {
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
	IntegrationProvider,
	IntegrationResolveParams,
	IntegrationRule,
	IntegrationRuleInput,
	IntegrationUnmatchedPayment,
} from "../types/integration";

const connectionPath = (id: string): string =>
	`/integrations/connections/${encodeURIComponent(id)}`;

/** Payment-platform connections (`/integrations/connections`). */
class ConnectionsResource {
	constructor(private readonly http: HttpTransport) {}

	list(): Promise<Result<IntegrationConnection[]>> {
		return this.http.request<IntegrationConnection[]>({
			method: "GET",
			path: "/integrations/connections",
		});
	}

	/** `secrets` come back only here, once. */
	create(params: IntegrationConnectionCreateParams): Promise<Result<IntegrationConnectionCreated>> {
		return this.http.request<IntegrationConnectionCreated>({
			method: "POST",
			path: "/integrations/connections",
			body: params,
		});
	}

	get(id: string): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({ method: "GET", path: connectionPath(id) });
	}

	/**
	 * `issueOnPayment` false: a payment marks as paid the invoice already issued (never issues).
	 * true: each paid sale issues an invoice; in live it answers 409 `ERROR_INTEGRATION_ISSUE_ON_PAYMENT_LOCKED` (coming soon).
	 */
	update(
		id: string,
		params: IntegrationConnectionUpdateParams,
	): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "PATCH",
			path: connectionPath(id),
			body: params,
		});
	}

	/** Check the credentials and identify the external account. */
	validate(id: string): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/validate`,
		});
	}

	/** Replace credentials (for example a rotated API key). */
	updateCredentials(
		id: string,
		credentials: Record<string, string>,
	): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "PUT",
			path: `${connectionPath(id)}/credentials`,
			body: { credentials },
		});
	}

	/** Start issuing invoices automatically. */
	activate(id: string): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/activate`,
		});
	}

	/** Stop issuing; events are still recorded. */
	pause(id: string): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/pause`,
		});
	}

	/** Disconnect for good. */
	disconnect(id: string): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/disconnect`,
		});
	}

	listRules(id: string): Promise<Result<IntegrationRule[]>> {
		return this.http.request<IntegrationRule[]>({
			method: "GET",
			path: `${connectionPath(id)}/rules`,
		});
	}

	replaceRules(id: string, rules: IntegrationRuleInput[]): Promise<Result<IntegrationRule[]>> {
		return this.http.request<IntegrationRule[]>({
			method: "PUT",
			path: `${connectionPath(id)}/rules`,
			body: { rules },
		});
	}

	/** Recent events received for the connection. */
	listEvents(id: string, params: { limit?: number } = {}): Promise<Result<IntegrationEvent[]>> {
		return this.http.request<IntegrationEvent[]>({
			method: "GET",
			path: `${connectionPath(id)}/events`,
			query: { limit: params.limit },
		});
	}

	/** Recent operations (sales) and their invoice status. */
	listOperations(
		id: string,
		params: { limit?: number } = {},
	): Promise<Result<IntegrationOperation[]>> {
		return this.http.request<IntegrationOperation[]>({
			method: "GET",
			path: `${connectionPath(id)}/operations`,
			query: { limit: params.limit },
		});
	}
}

/** Operations of a connection (`/integrations/operations`). */
class OperationsResource {
	constructor(private readonly http: HttpTransport) {}

	/** Fill in the customer of an operation waiting for it. */
	completeCustomer(
		id: string,
		params: IntegrationCompleteCustomerParams,
	): Promise<Result<IntegrationOperation>> {
		return this.http.request<IntegrationOperation>({
			method: "PATCH",
			path: `/integrations/operations/${encodeURIComponent(id)}/customer`,
			body: params,
		});
	}

	/** Sales of every connection waiting for you (`fiscalStatus` `needs_attention`), newest first. */
	listPending(
		params: { environment?: "test" | "live"; limit?: number } = {},
	): Promise<Result<IntegrationOperation[]>> {
		return this.http.request<IntegrationOperation[]>({
			method: "GET",
			path: "/integrations/operations",
			query: { environment: params.environment, limit: params.limit },
		});
	}

	get(id: string): Promise<Result<IntegrationOperationDetail>> {
		return this.http.request<IntegrationOperationDetail>({
			method: "GET",
			path: `/integrations/operations/${encodeURIComponent(id)}`,
		});
	}

	/** Complete what the sale lacks (customer, service) and issue its invoice. Safe to repeat. */
	resolve(
		id: string,
		params: IntegrationResolveParams = {},
	): Promise<Result<IntegrationOperationResolved>> {
		return this.http.request<IntegrationOperationResolved>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/resolve`,
			body: params,
		});
	}

	/** Leave the sale without an invoice, with the reason. */
	ignore(id: string, params: IntegrationIgnoreParams): Promise<Result<IntegrationOperation>> {
		return this.http.request<IntegrationOperation>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/ignore`,
			body: params,
		});
	}

	/** Say which invoice an `ambiguous` or `unmatched` payment is for and mark it as paid. */
	matchPayment(
		id: string,
		params: IntegrationMatchPaymentParams,
	): Promise<Result<IntegrationOperation>> {
		return this.http.request<IntegrationOperation>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/match`,
			body: params,
		});
	}

	/** Try to issue the invoice of an operation again (a payment looks again for its invoice). */
	retry(id: string): Promise<Result<IntegrationOperationRetry>> {
		return this.http.request<IntegrationOperationRetry>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/retry`,
		});
	}
}

/** Payments that marked no invoice as paid (`/integrations/payments`). */
class PaymentsResource {
	constructor(private readonly http: HttpTransport) {}

	/** `paymentMatch` `ambiguous` (see `candidates`) or `unmatched`, newest first. */
	listUnmatched(
		params: { environment?: "test" | "live"; limit?: number } = {},
	): Promise<Result<IntegrationUnmatchedPayment[]>> {
		return this.http.request<IntegrationUnmatchedPayment[]>({
			method: "GET",
			path: "/integrations/payments/unmatched",
			query: { environment: params.environment, limit: params.limit },
		});
	}
}

export class IntegrationsResource {
	readonly connections: ConnectionsResource;
	readonly operations: OperationsResource;
	readonly payments: PaymentsResource;

	constructor(private readonly http: HttpTransport) {
		this.connections = new ConnectionsResource(http);
		this.operations = new OperationsResource(http);
		this.payments = new PaymentsResource(http);
	}

	/** The payment platforms Arquivix can connect to. */
	listProviders(): Promise<Result<IntegrationProvider[]>> {
		return this.http.request<IntegrationProvider[]>({
			method: "GET",
			path: "/integrations/providers",
		});
	}
}
