import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type {
	NotificationPreferences,
	NotificationPreferencesUpdateParams,
} from "../types/receivables";

/**
 * Push notices a person wants (`/notification-preferences`). Signed-in person only: an API key gets
 * `403 ERROR_USER_REQUIRED`.
 */
export class NotificationPreferencesResource {
	constructor(private readonly http: HttpTransport) {}

	get(): Promise<Result<NotificationPreferences>> {
		return this.http.request<NotificationPreferences>({
			method: "GET",
			path: "/notification-preferences",
		});
	}

	/** Only the notices sent change; the others stay as they are. */
	update(params: NotificationPreferencesUpdateParams): Promise<Result<NotificationPreferences>> {
		return this.http.request<NotificationPreferences>({
			method: "PUT",
			path: "/notification-preferences",
			body: params,
		});
	}
}
