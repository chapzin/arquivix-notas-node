export interface ServiceCodeCandidate {
	/** National service code, 6 digits. */
	cTribNac: string;
	/** Subitem of the LC 116/2003 list. */
	item_lc116: string;
	descricao: string;
	motivo: string;
	confianca: "alta" | "media" | "baixa";
}

export interface ServiceCodeSuggestion {
	/** Up to 5 candidates, best first. */
	candidatos: ServiceCodeCandidate[];
	/** For a MEI company, set when the service is not an occupation allowed to the MEI. Never blocks. */
	aviso_mei: { ocupacao: string; mensagem: string; fonte: string } | null;
}

export interface ServiceCodeSuggestParams {
	/** Company whose authorized notes help the ranking. */
	companyId?: string;
}
