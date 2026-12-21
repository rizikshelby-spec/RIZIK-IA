# Triagem da taxonomia Carolina public_domain_works — 21/12/2026

## Execução

- Workflow: Importar Corpus Carolina PT-BR por licença de documento
- Run: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/50886198269
- Dataset: `carolina-c4ai/corpus-carolina`, versão declarada `2.0.1 (Bea)`
- Revisão resolvida do dataset: `55e63a519393c70a48dcfa14a558499c6bb0583b`
- Taxonomia: `pub` (`corpus/public_domain_works/`)
- Documentos analisados: 26
- Candidatos extraídos: 15
- Classificação de licença: 15 `Public-Domain-Candidate`
- Permissão de treinamento/comercial: 0 aprovados
- Revisão jurídica individual: 0 concluídas

## Resultado da amostra de metadados

| Obra | Autor informado |
|---|---|
| 6 rocks matutos & 1 romance rasgado / Sambarrancho do Bar Jangadeiro | Salomão Rovedo |
| 7 Canções (poesia) | Salomão Rovedo |
| A história de Seny — A caminhada | Sylvia Senny |
| Amaricanto | Salomão Rovedo |
| Apaixonada por Beethoven (contos) | Salomão Rovedo |
| Cervantes, Dom Quixote e outras e-crônicas do nosso tempo | Salomão Rovedo |
| Gardenia | Salomão Rovedo |
| Ilha. Retratos encontrados num álbum esquecido... | Salomão Rovedo |
| Sentimental demais | Salomão Rovedo |
| Senhora em cordel | Isabel Lima |
| Quatro Quartetos da Amada Cidade de São Luis | Salomão Rovedo |
| A epifania em Clarice Lispector | Achilles Cleto Cabral da Luz |
| Acordar e despertar: pequenos toques para acordar ao lado da felicidade | Priscila Lima Rovedo |
| Origem e características da literatura de cordel | Angela Maciel Nogueira |
| Erótica | Alberte Momán |

## Decisão desta triagem

**Não usar estes 15 documentos em pré-treinamento, SFT, RAG ou publicação de pesos.**

O importador não encontrou licença individual dentro de `biblFull`; classificou os registros apenas pela taxonomia `public_domain_works`. Essa classificação é uma pista de origem, não comprovação jurídica de domínio público. Título, autor e URL foram preservados para investigação posterior, mas faltam elementos como data de publicação, situação dos direitos patrimoniais, eventuais traduções/edições e direitos de terceiros.

Amostra contém várias obras de autores sem metadados de falecimento ou licença individual. Não se deve deduzir domínio público brasileiro apenas pelo caminho do dataset ou pela presença no acervo Domínio Público.

Os registros permanecem com:
- `training_permission=false`
- `commercial_use_allowed=false`
- `legal_reviewed=false`
- `license=Public-Domain-Candidate`

## Próximo passo seguro

A taxonomia `wik` será avaliada separadamente, usando somente metadados de licença do documento original. A próxima triagem deve manter os textos fora do artefato público, preservar URL/autor/licença/hash, bloquear CC BY-SA até revisão explícita das obrigações ShareAlike e não iniciar treinamento automaticamente.
