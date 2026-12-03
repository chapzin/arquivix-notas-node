export interface ArquivixErrorDetail {
	field: string;
	code: string;
	message: string;
}

export interface ArquivixApiErrorInit {
	message: string;
	status: number;
	code: string;
	details?: ArquivixErrorDetail[];
	requestId?: string;
	retryAfter?: number;
	cause?: unknown;
}

export class ArquivixApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly details?: ArquivixErrorDetail[];
	readonly requestId?: string;
	readonly retryAfter?: number;

	constructor(init: ArquivixApiErrorInit) {
		super(init.message, init.cause !== undefined ? { cause: init.cause } : undefined);
		this.name = "ArquivixApiError";
		this.status = init.status;
		this.code = init.code;
		this.details = init.details;
		this.requestId = init.requestId;
		this.retryAfter = init.retryAfter;
	}
}

export type Result<T> =
	| { data: T; error?: undefined }
	| { data?: undefined; error: ArquivixApiError };
