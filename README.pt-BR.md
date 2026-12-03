# arquivix-notas-node

**SDK e CLI em Node.js para a API do [Arquivix Notas](https://notas.arquivix.com).** Cadastre empresas, calcule impostos, emita notas, acompanhe por webhook e baixe PDF e XML, no Node 18+, com resultados tipados. English: [README.md](README.md).

Situação: a NFS-e está em produção. NF-e, NFC-e e CT-e funcionam por enquanto só em homologação (teste); a produção vem em breve. Regimes: MEI e Simples Nacional.

Contrato: OpenAPI 0.4.0, 129 operações, cópia em [`spec/openapi.json`](spec/openapi.json). Toda operação tem método (`test/contract/coverage.test.ts` confere). A lista completa de recursos e métodos está no [README.md](README.md#resources).

## Instalação

```bash
npm install arquivix-notas-node
```

## Primeiros passos

Comece com uma chave `arquivix_test_...`: as notas emitidas com ela não têm valor fiscal.

```ts
import { Arquivix } from "arquivix-notas-node";

const arquivix = new Arquivix({ apiKey: process.env.ARQUIVIX_API_KEY });

const { data, error } = await arquivix.companies.list({ limit: 10 });
if (error) console.error(error.code, error.status, error.requestId);
```

Todo método devolve `{ data }` ou `{ error }`; erro de API, rede ou tempo esgotado nunca lança exceção.

## Faturamento do ano e limite do MEI

```ts
const { data: resumo } = await arquivix.companies.revenueSummary(empresaId, { year: 2026 });
// resumo.faturado_ano, resumo.limite_vigente, resumo.percentual_usado,
// resumo.faixa ("ok" | "atencao" | "passou" | null), resumo.por_mes (12 meses)
```

Soma as NFS-e autorizadas do ano pela data de competência. Sem `year`, usa o ano corrente.

No CLI: `arquivix companies revenue-summary <id> --year 2026`.

## NF-e, NFC-e e CT-e (homologação)

```ts
await arquivix.companies.getNfeSettings(empresaId, { check: "sefaz" });
const { data: validacao } = await arquivix.invoices.validate(corpoNfe); // simulação, nada é emitido
const { data: aceita } = await arquivix.invoices.create(corpoNfe, { idempotencyKey: "pedido-1" });
const { data: pronto } = await arquivix.cte.readiness(empresaId);
```

Uma chave de produção recebe `NFE_PRODUCTION_DISABLED` enquanto a produção não for liberada.

## Sugestão de código de serviço (prévia)

`serviceCodes.suggest` segue a rota `GET /service-codes/suggest`, que ainda não está no contrato publicado; até entrar, a API pode responder `404`.

```ts
const { data } = await arquivix.serviceCodes.suggest("criação de sites", { companyId: empresaId });
// data.candidatos[0].cTribNac, .descricao, .confianca; data.aviso_mei para empresa MEI
```
