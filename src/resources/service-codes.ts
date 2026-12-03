import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { ServiceCodeSuggestParams, ServiceCodeSuggestion } from "../types/service-code";

/**
 * Preview: `GET /service-codes/suggest` is not in the published contract yet; until it is, the API
 * may answer 404.
 */
export class ServiceCodesResource {
	constructor(private readonly http: HttpTransport) {}

	/** Up to 5 national service codes (cTribNac) for a description in everyday words (1 to 200 characters). */
	suggest(
		q: string,
		params: ServiceCodeSuggestParams = {},
	): Promise<Result<ServiceCodeSuggestion>> {
		return this.http.request<ServiceCodeSuggestion>({
			method: "GET",
			path: "/service-codes/suggest",
			query: { q, company_id: params.companyId },
		});
	}
}
