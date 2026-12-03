import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type {
	DpsNumberingCheck,
	DpsSequence,
	DpsSequenceConfirmParams,
	DpsSequenceSetParams,
} from "../types/company";

/** DPS numbering of a company (`/companies/{id}/dps-sequence`). */
export class DpsSequenceResource {
	constructor(private readonly http: HttpTransport) {}

	get(companyId: string): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence`,
		});
	}

	/**
	 * Continue the numbering from the last note issued elsewhere. A number below the current one is
	 * refused with `ERROR_DPS_NUMBER_BELOW_CURRENT`.
	 */
	set(companyId: string, params: DpsSequenceSetParams): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence`,
			body: params,
		});
	}

	/** Ask the government whether the next DPS numbers (up to 20) were already used. Read only. */
	check(companyId: string): Promise<Result<DpsNumberingCheck>> {
		return this.http.request<DpsNumberingCheck>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence/check`,
		});
	}

	/** Confirm the numbering found by `check`, optionally with the last number used elsewhere. */
	confirm(companyId: string, params: DpsSequenceConfirmParams = {}): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence/confirm`,
			body: params,
		});
	}
}
