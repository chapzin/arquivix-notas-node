import type { Result } from "../error";
import { type DownloadedFile, type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	Cte,
	CteAccepted,
	CteCancelParams,
	CteCorrectParams,
	CteCreateParams,
	CteEvent,
	CteListParams,
	CteReadiness,
} from "../types/cte";

const ctePath = (id: string): string => `/cte/${encodeURIComponent(id)}`;

function listQuery(params: CteListParams): Query {
	return {
		companyId: params.companyId,
		status: params.status,
		limit: params.limit,
		cursor: params.cursor,
	};
}

/** CT-e, road freight (model 57), under `/cte`. Available in homologação (test) only for now. */
export class CteResource {
	constructor(private readonly http: HttpTransport) {}

	/** Issue a CT-e. The answer is the accepted request; follow it with `get` until it is final. */
	create(
		params: CteCreateParams,
		options: { idempotencyKey?: string } = {},
	): Promise<Result<CteAccepted>> {
		return this.http.request<CteAccepted>({
			method: "POST",
			path: "/cte",
			body: params,
			idempotencyKey: options.idempotencyKey,
		});
	}

	list(params: CteListParams = {}): Promise<Result<Paginated<Cte>>> {
		return this.http.list<Cte>("/cte", listQuery(params), mapPlain);
	}

	iterate(params: CteListParams = {}): AsyncGenerator<Cte, void, undefined> {
		return this.http.iterate<Cte>("/cte", listQuery(params), mapPlain);
	}

	get(id: string): Promise<Result<Cte>> {
		return this.http.request<Cte>({ method: "GET", path: ctePath(id) });
	}

	events(id: string): Promise<Result<CteEvent[]>> {
		return this.http.request<CteEvent[]>({ method: "GET", path: `${ctePath(id)}/events` });
	}

	/** Whether the carrier can issue CT-e (credentialed at the SVRS, IE enabled, certificate). */
	readiness(companyId: string): Promise<Result<CteReadiness>> {
		return this.http.request<CteReadiness>({
			method: "GET",
			path: "/cte/readiness",
			query: { companyId },
		});
	}

	/** Send a rejected CT-e again with corrected data. */
	resubmit(id: string, params: CteCreateParams): Promise<Result<CteAccepted>> {
		return this.http.request<CteAccepted>({ method: "PUT", path: ctePath(id), body: params });
	}

	/** Ask the SVRS again for a CT-e without a final answer. */
	sync(id: string): Promise<Result<Cte>> {
		return this.http.request<Cte>({ method: "POST", path: `${ctePath(id)}/sync` });
	}

	cancel(id: string, params: CteCancelParams): Promise<Result<CteEvent>> {
		return this.http.request<CteEvent>({
			method: "POST",
			path: `${ctePath(id)}/cancel`,
			body: params,
		});
	}

	/** Correction letter (CC-e) of an authorized CT-e. */
	correct(id: string, params: CteCorrectParams): Promise<Result<CteEvent>> {
		return this.http.request<CteEvent>({
			method: "POST",
			path: `${ctePath(id)}/correction`,
			body: params,
		});
	}

	/** Give up a rejected CT-e. */
	discard(id: string): Promise<Result<Cte>> {
		return this.http.request<Cte>({ method: "POST", path: `${ctePath(id)}/discard` });
	}

	pdf(id: string): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({ method: "GET", path: `${ctePath(id)}/pdf` });
	}

	xml(id: string): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({ method: "GET", path: `${ctePath(id)}/xml` });
	}

	eventXml(id: string, eventId: string): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `${ctePath(id)}/events/${encodeURIComponent(eventId)}/xml`,
		});
	}
}
