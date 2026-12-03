import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type { ExternalInvoice, ExternalInvoiceListParams } from "../types/receivables";

function listQuery(params: ExternalInvoiceListParams): Query {
	return {
		company_id: params.companyId,
		direction: params.direction,
		year: params.year,
		limit: params.limit,
		cursor: params.cursor,
	};
}

/**
 * NFS-e imported read only from the national portal (`/external-invoices`), newest first. They never
 * use credits; cancelling or replacing one answers `409 ERROR_EXTERNAL_INVOICE_READ_ONLY`.
 */
export class ExternalInvoicesResource {
	constructor(private readonly http: HttpTransport) {}

	list(params: ExternalInvoiceListParams = {}): Promise<Result<Paginated<ExternalInvoice>>> {
		return this.http.list<ExternalInvoice>("/external-invoices", listQuery(params), mapPlain);
	}

	iterate(
		params: ExternalInvoiceListParams = {},
	): AsyncGenerator<ExternalInvoice, void, undefined> {
		return this.http.iterate<ExternalInvoice>("/external-invoices", listQuery(params), mapPlain);
	}

	get(id: string): Promise<Result<ExternalInvoice>> {
		return this.http.request<ExternalInvoice>({
			method: "GET",
			path: `/external-invoices/${encodeURIComponent(id)}`,
		});
	}
}
