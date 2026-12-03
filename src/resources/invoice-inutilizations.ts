import type { Result } from "../error";
import { type DownloadedFile, type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	NfeInutilization,
	NfeInutilizationCreateParams,
	NfeInutilizationListParams,
	NfeType,
} from "../types/nfe";

function listQuery(params: NfeInutilizationListParams): Query {
	return {
		type: params.type,
		companyId: params.companyId,
		status: params.status,
		limit: params.limit,
		cursor: params.cursor,
	};
}

/** Voiding of NF-e/NFC-e number ranges (`/invoices/inutilizations`). */
export class InvoiceInutilizationsResource {
	constructor(private readonly http: HttpTransport) {}

	create(
		params: NfeInutilizationCreateParams,
		options: { idempotencyKey?: string } = {},
	): Promise<Result<NfeInutilization>> {
		return this.http.request<NfeInutilization>({
			method: "POST",
			path: "/invoices/inutilizations",
			body: params,
			idempotencyKey: options.idempotencyKey,
		});
	}

	list(params: NfeInutilizationListParams): Promise<Result<Paginated<NfeInutilization>>> {
		return this.http.list<NfeInutilization>(
			"/invoices/inutilizations",
			listQuery(params),
			mapPlain,
		);
	}

	iterate(params: NfeInutilizationListParams): AsyncGenerator<NfeInutilization, void, undefined> {
		return this.http.iterate<NfeInutilization>(
			"/invoices/inutilizations",
			listQuery(params),
			mapPlain,
		);
	}

	xml(id: string, type: NfeType): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/invoices/inutilizations/${encodeURIComponent(id)}/xml`,
			query: { type },
		});
	}
}
