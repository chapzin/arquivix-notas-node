import type {
	CompleteCustomer,
	CreateConnection,
	IgnoreOperation,
	IntegrationConnectionCreated as IntegrationConnectionCreatedSchema,
	IntegrationConnection as IntegrationConnectionSchema,
	IntegrationEvent as IntegrationEventSchema,
	IntegrationOperationDetail as IntegrationOperationDetailSchema,
	IntegrationOperationResolved as IntegrationOperationResolvedSchema,
	IntegrationOperationRetry as IntegrationOperationRetrySchema,
	IntegrationOperation as IntegrationOperationSchema,
	IntegrationProvider as IntegrationProviderSchema,
	IntegrationRuleInput as IntegrationRuleInputSchema,
	IntegrationRule as IntegrationRuleSchema,
	ResolveOperation,
} from "./openapi";

export type IntegrationProvider = IntegrationProviderSchema;
export type IntegrationConnection = IntegrationConnectionSchema;
/** Returned once, when the connection is created: `secrets` is never shown again. */
export type IntegrationConnectionCreated = IntegrationConnectionCreatedSchema;
export type IntegrationConnectionCreateParams = CreateConnection;
export type IntegrationRule = IntegrationRuleSchema;
export type IntegrationRuleInput = IntegrationRuleInputSchema;
export type IntegrationEvent = IntegrationEventSchema;
export type IntegrationOperation = IntegrationOperationSchema;
export type IntegrationOperationRetry = IntegrationOperationRetrySchema;
export type IntegrationCompleteCustomerParams = CompleteCustomer;
export type IntegrationOperationDetail = IntegrationOperationDetailSchema;
export type IntegrationOperationResolved = IntegrationOperationResolvedSchema;
export type IntegrationResolveParams = ResolveOperation;
export type IntegrationIgnoreParams = IgnoreOperation;
