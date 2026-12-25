# Protocolo de manifestos e privacidade — BACH — 25/12/2026

## Objetivo e limites

Este protocolo prepara fontes com licença comercial compatível para triagem controlada. Não baixa fontes, não autoriza ingestão automática, não libera treinamento e não altera pesos/checkpoints. O manifesto mantém `automatic_download_authorized=false`, `training_authorized=false` e todos os `training_gate=blocked`.

Fontes com versão ou hash ausentes continuam bloqueadas para ingestão. A palavra “condicional” significa que a licença geral é compatível, mas o snapshot específico ainda precisa ser fixado e verificado.

## Fontes no manifesto

| ID | Fonte | Situação | Escopo estrito |
|---|---|---|---|
| `wikidata_structured_cc0` | Wikidata | Ingestão condicional | Dados estruturados dos namespaces CC0; excluir humanos e propriedades pessoais; não coletar texto de namespaces CC BY-SA. |
| `unicode_cldr_pt_br` | Unicode CLDR | Ingestão condicional | Apenas `common/main/pt_BR.xml` do release-49, com aviso Unicode License v3. Não incluir especificação, charts, documentação ou ferramentas. |
| `mozilla_common_voice_pt_br_text` | Common Voice | Ingestão condicional via MDC | Apenas texto pt-BR, campo sentence; nunca tentar identificar falantes; não espelhar, republicar ou redistribuir o dataset fora do MDC. |
| `dataseek_dou_do1_do1e` | Dataseek DOU | Quarentena | Cartão declara CC0, mas evidência oficial do snapshot exato não foi confirmada. Não ingerir até resolver licença/escopo e privacidade. |

A política CC0 do Wikidata cobre dados estruturados de itens, propriedades, lexemas e esquemas de entidade; texto em outros namespaces está sob CC BY-SA 4.0. O dump JSONL usado no perfil implementado só permite tipos item/property/lexeme; EntitySchema não é presumido nem coletado sem adaptador próprio. Evidência: https://www.wikidata.org/wiki/Wikidata:Licensing

A licença Unicode License v3 aplica-se aos arquivos de dados elegíveis, não automaticamente à especificação/documentação CLDR. Usar somente o arquivo de dados indicado e preservar o aviso exato do release. Evidência: https://unicode.org/policies/licensing_policy.html e https://github.com/unicode-org/cldr/blob/release-49/LICENSE

Common Voice é CC0, mas a Mozilla exige acesso via Mozilla Data Collective e pede que datasets não sejam espelhados/republicados fora da plataforma. Não tentar inferir ou identificar locutores. Evidência: https://commonvoice.mozilla.org/mcx/terms e https://common-voice.github.io/common-voice-docs/en/datasets/

A página oficial da Imprensa Nacional descreve dados abertos e crédito à fonte, mas não prova sozinha CC0-1.0 para o snapshot Dataseek. Evidência: https://www.gov.br/imprensanacional/pt-br/acesso-a-informacao/dados-abertos

## Regras antes de executar o filtro

1. O operador fixa a versão/snapshot e registra a URL oficial, data de obtenção, tamanho em bytes e SHA-256 dos bytes recebidos.
2. Confirma que o snapshot corresponde à licença e ao escopo declarados no manifesto.
3. Mantém a entrada bruta em armazenamento privado; não publica amostras, dumps, áudio, linhas suspeitas ou saídas de quarentena.
4. Executa o filtro apenas em JSONL local, sem rede.
5. Faz revisão manual dos registros aceitos e dos índices suspeitos consultando a cópia bruta privada. O relatório não contém texto ou valores detectados.
6. Executa deduplicação por hash exato e quase duplicata; agrupa famílias de origem/autoria antes dos splits.
7. Verifica que nenhum dos 31 casos congelados, nem a avaliação de 200 perguntas, aparece nos dados, embeddings, RAG, síntese ou splits.
8. Só uma decisão separada pode alterar o gate de ingestão. Este protocolo não altera `training_gate=blocked`.

## Filtro local

O script `scripts/filtrar_privacidade_fontes_bach.py` aceita três perfis:

- `common_voice_text_only`: retém somente `sentence`, descarta metadados de identificação e exige frase não vazia.
- `wikidata_non_person_entities`: rejeita entidades com `P31=Q5` e remove propriedades pessoais explicitamente listadas.
- `generic_text_scan`: aplica detecção de candidatos a e-mail, telefone BR, CPF, CNPJ e IPv4.

Exemplo Common Voice:

```bash
python scripts/filtrar_privacidade_fontes_bach.py snapshot_ptbr.jsonl \
  --profile common_voice_text_only \
  --source-id mozilla_common_voice_pt_br_text \
  --output accepted_preflight.jsonl \
  --report privacy_report.json
```

Exemplo Wikidata:

```bash
python scripts/filtrar_privacidade_fontes_bach.py wikidata_ptbr.jsonl \
  --profile wikidata_non_person_entities \
  --source-id wikidata_structured_cc0 \
  --output accepted_preflight.jsonl \
  --report privacy_report.json
```

Exemplo CLDR:

```bash
python scripts/filtrar_privacidade_fontes_bach.py cldr_ptbr.jsonl \
  --profile generic_text_scan \
  --source-id unicode_cldr_pt_br \
  --output accepted_preflight.jsonl \
  --report privacy_report.json
```

O script define permissões locais 0600 para saída e relatório. A quarentena é representada no relatório por índice, SHA-256 do registro e códigos de detecção; o conteúdo original não é copiado para o relatório nem impresso no terminal.

## Limitações importantes

- Regex não identifica todos os dados pessoais e pode gerar falsos positivos.
- Nomes, endereços implícitos, contexto de identificação, dados sensíveis e conteúdo de terceiros exigem avaliação humana; a ausência de detecção não comprova anonimização.
- O filtro de Wikidata elimina pessoas diretamente marcadas como instância de Q5, mas não prova que toda entidade restante esteja livre de dados pessoais indiretos.
- O filtro de Common Voice reduz o registro ao campo sentence, mas não prova que a própria frase não contenha nome, telefone, endereço ou informação sensível.
- Nenhum detector autoriza treinamento, e nenhum resultado de CI substitui verificação de licença, privacidade ou qualidade semântica.

## Testes

Executar:

```bash
python -m unittest scripts.testar_filtrar_privacidade_fontes_bach -v
```

Os testes usam apenas dados sintéticos locais. Não acessam os datasets, não fazem download e não iniciam treino.
