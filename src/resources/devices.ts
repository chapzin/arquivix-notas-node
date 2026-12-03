import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { Device, DeviceRegisterParams } from "../types/receivables";

/**
 * Phones that get push notices (`/devices`). They belong to a signed-in person: called with an API key
 * the API answers `403 ERROR_USER_REQUIRED`.
 */
export class DevicesResource {
	constructor(private readonly http: HttpTransport) {}

	/** Registers the FCM token of the app; registering the same token again only refreshes it. */
	register(params: DeviceRegisterParams): Promise<Result<Device>> {
		return this.http.request<Device>({ method: "POST", path: "/devices", body: params });
	}

	remove(id: string): Promise<Result<{ deleted: true }>> {
		return this.http.request<{ deleted: true }>({
			method: "DELETE",
			path: `/devices/${encodeURIComponent(id)}`,
		});
	}
}
