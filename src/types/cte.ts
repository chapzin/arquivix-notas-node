import type {
	CancelCte,
	CorrectCte,
	CteAccepted as CteAcceptedSchema,
	CteEvent as CteEventSchema,
	CteReadiness as CteReadinessSchema,
	CteRequest,
	Cte as CteSchema,
} from "./openapi";

/** CT-e (road freight, model 57). Available in homologação (test) only for now. */
export type Cte = CteSchema;
export type CteAccepted = CteAcceptedSchema;
export type CteEvent = CteEventSchema;
export type CteReadiness = CteReadinessSchema;
export type CteCreateParams = CteRequest;
export type CteCancelParams = CancelCte;
export type CteCorrectParams = CorrectCte;

export interface CteListParams {
	companyId?: string;
	status?: Cte["status"];
	limit?: number;
	cursor?: string;
}
