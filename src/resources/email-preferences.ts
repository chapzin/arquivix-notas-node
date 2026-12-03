import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { EmailPreferences, EmailPreferencesUpdateParams } from "../types/receivables";

/** E-mail preferences of the account (today, the monthly DAS-MEI reminder). */
export class EmailPreferencesResource {
	constructor(private readonly http: HttpTransport) {}

	get(): Promise<Result<EmailPreferences>> {
		return this.http.request<EmailPreferences>({ method: "GET", path: "/email-preferences" });
	}

	update(params: EmailPreferencesUpdateParams): Promise<Result<EmailPreferences>> {
		return this.http.request<EmailPreferences>({
			method: "PUT",
			path: "/email-preferences",
			body: params,
		});
	}
}
