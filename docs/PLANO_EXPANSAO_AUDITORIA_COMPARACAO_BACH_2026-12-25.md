# Plano de expansão licenciada, auditoria de conversa e comparação BACH — 25/12/2026

## Escopo e isolamento

Esta branch contém somente plano, ferramentas de auditoria e testes. Não altera o notebook do PR #351, pesos, tokenizer, checkpoint, configuração nem a sessão de treino pequeno que já está em andamento no Kaggle/Tesla T4. Não inicia treino, não solicita acesso a fornecedor, não baixa fontes candidatas e não altera manifests operacionais.

O PR #351 continua independente. Os 31 casos congelados ficam permanentemente fora de treino, SFT, RAG, embeddings, exemplos sintéticos e ajuste. A avaliação de 200 é exclusivamente holdout de medição; nenhum prompt, resposta, rótulo ou exemplo dela pode entrar em treino. Nenhuma API externa será cérebro da BACH.

## 1. Plano de ampliação de dados licenciados

### Regra de entrada

**Regra do caminho solo:** revisão independente não é bloqueio automático para uma fonte cuja licença comercial e permissão de adaptação/treino estejam claras, verificáveis e vinculadas ao item exato. Para conteúdo original do proprietário, a confirmação expressa do proprietário e o manifesto com hash formam a decisão de licença do caminho solo. Isso não deve ser descrito como parecer jurídico nem como revisão independente.

Antes de qualquer uso operacional, ainda é obrigatório registrar licença/titular, atribuição e avisos, origem/autoria, versão, hash SHA-256 do arquivo exato, ausência de material de terceiros não autorizado, privacidade/PII, integridade e segregação dos splits. Revisões independentes permanecem registradas como pendentes quando não realizadas; não podem ser inventadas nem usadas para reescrever o histórico.

Para downloads futuros, baixar para quarentena, calcular SHA-256 dos bytes recebidos, comparar com o hash esperado quando publicado, registrar URL/versão/data/tamanho/hash e interromper se houver divergência. Licença do agregador não substitui a licença da obra ou registro subjacente.

### Fila prioritária de candidatos

Estimativas abaixo são de planejamento, não contagens BPE medidas. Para estimar tokens de texto bruto, usar o fator publicado nos cartões Dataseek de 4,5 caracteres/token apenas para reproduzir as estimativas do fornecedor; isso não é contagem BPE. A contagem real só vale depois de baixar um snapshot aprovado, filtrar, deduplicar e tokenizar com o tokenizer BACH da rodada.

| Fonte candidata | Licença / estado atual | Volume declarado | Estimativa central | Decisão |
|---|---|---:|---:|---|
| Dataseek PT-BR Public-Domain Books | CC0-1.0 declarado; direitos/proveniência e PII ainda exigem revisão humana por obra | 355.905.094 caracteres | 79,09 M tokens | Prioridade de triagem; não autorizado ainda |
| Dataseek DOU DO1/DO1E | CC0-1.0 declarado; PII e proveniência itemizada pendentes | 75.633.413 caracteres | 16,81 M tokens | Prioridade complementar; não autorizado ainda |
| SciELO PT-BR | CC BY 4.0 apenas quando confirmado no artigo; há artigos NC e itens sem licença | cartão reporta ~1,18 B tokens agregados | Não estimável antes do filtro por artigo | Triagem artigo a artigo; rejeitar NC/ND/ausente |
| eduCAPES | Licença varia por recurso; aceitar CC0/CC BY comercial somente | Sem total elegível auditado | A medir | Verificar registro de cada recurso |
| SciELO direto | CC BY declarado como padrão em parte dos periódicos, não garantia por artigo | A medir | A medir | DOI, XML de licença, autoria e hash por artigo |
| Tatoeba sentences_CC0 | CC0 só para frases originais do próprio contribuinte; excluir traduções | A medir | A medir | Texto lexical; não é diálogo |
| Wikidata dados estruturados | CC0-1.0 nos namespaces elegíveis | A medir | A medir | Léxico/relações; não é diálogo |
| Unicode CLDR pt/pt_BR | Unicode License V3 para arquivos de dados elegíveis, com aviso obrigatório | Pequeno | Não material para escala | Referência de localização, não corpus narrativo |

Fontes que exigem condições adicionais permanecem fora da primeira onda:
- Corpus Carolina: 823M tokens declarados e mais de 2M textos; licenças variam por documento e a licença do cabeçalho do corpus é não comercial. Só reavaliar itens com CC0/CC BY explícito no metadado; demais ficam excluídos/quarentena. https://corpuscarolina.ime.usp.br/pt-br/docs
- Common Voice: termos efetivos em 31/10/2025 declaram CC0, acesso via Mozilla Data Collective e proíbem espelhar/republicar o dataset fora do MDC; considerar apenas texto pt-BR da versão confirmada e sem identificação de falantes. Não é diálogo multi-turn. https://commonvoice.mozilla.org/mcx/terms
- OPUS/CAPES: bloqueado até comprovar direitos do resumo subjacente, não apenas licença do agregador.
- C-ORAL-BRASIL/TalkBank: bloquear até obter a licença oficial exata e provar uso comercial/treino; nesta auditoria não foi localizada evidência oficial suficiente.
- FutureBeeAI e fornecedores de gravação: sem compra, amostra ou contato sem aprovação expressa de orçamento; contrato deve cobrir transcrição textual, LLM, uso comercial e distribuição de checkpoints.
- MovieDlgPT-BR/Cornell: reprovar na forma atual por direitos dos roteiros subjacentes não demonstrados. Pirá: CC BY 4.0 declarado para o dataset, mas manter textos de apoio Scopus/terceiros em quarentena até licença individual. BRATAO: quarentena por mistura de fontes web e saídas sintéticas com termos heterogêneos.
- Não usar OASST enquanto as revisões independentes e os gates documentais estiverem pendentes.

### Alvo de escala

A soma dos dois cartões Dataseek é ~95,90 M tokens brutos estimados (79,09 M + 16,81 M), usando 4,5 caracteres/token; não é contagem BPE e antecede exclusões, PII, deduplicação e split, antes de exclusões, duplicatas, PII e split. Não somar esse valor ao corpus aprovado. É um teto de planejamento, não promessa de tokens utilizáveis.

Depois de triagem e revisão, recalcular:
1. caracteres/bytes por fonte e por split;
2. duplicatas exatas e quase duplicatas;
3. tokens BPE reais por fonte e por split;
4. tokens efetivamente utilizáveis depois das exclusões;
5. proporção por domínio, autor, origem e estrutura.

O piso de 20 tokens/parâmetro continua sendo aplicado ao modelo que for treinado. A expansão para o perfil de 23M só deve ser considerada quando o volume elegível real superar o piso, com margem operacional e validação/teste preservados. Não usar estimativas para liberar treino.

### Particionamento sem vazamento

- Reservar famílias antes de tokenizar: origin, authorship, task e structure.
- Uma família não pode cruzar train/validation/test.
- Para fontes com splits oficiais, preservar os splits e rejeitar duplicatas cruzadas.
- Para artigos/obras, agrupar por obra, edição, tradução, autor e família documental.
- Para diálogos, agrupar por coorte, autor assistant, autores user, conversa e tarefa.
- O conjunto de avaliação 200 e os 31 casos congelados não podem aparecer em nenhum split de treino, validação de treino, RAG, embeddings, síntese ou tuning.
- Lei 11.340/2006 continua excluída até revisão humana específica.

## 2. Auditoria de qualidade conversacional PT-BR

### Auditoria medida do pacote de 500 pares do PR #345

O pacote é conteúdo original gerado por IA a pedido do proprietário, não conversa humana. A licença Apache-2.0 foi expressamente confirmada pelo proprietário no PR #345 e vinculada no manifesto ao SHA-256 `fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24`. No caminho solo, a ausência de pareceres independentes não invalida essa licença confirmada. O inventário histórico de revisão continua inalterado: 44 documentos, 132 slots de parecer e 0 pareceres independentes registrados. Essa contagem não deve ser atribuída como revisão dos 500 diálogos. O lote permanece em quarentena nesta etapa por conferência de qualidade conversacional e repetição, não por falta de licença nem por ausência de parecer independente.

Métricas calculadas sobre os 500 registros exatos:
- 500 pares; 500 perguntas únicas; 500 respostas únicas; zero grupos de respostas exatamente duplicadas.
- 10 categorias, 50 registros em cada.
- 216 aberturas únicas de 3 palavras; as duas mais frequentes aparecem 70 vezes cada: “uma forma simples” e “vamos por partes”. Juntas, cobrem 140/500 respostas (28%).
- 292 aberturas únicas de 5 palavras; “uma forma simples de entender” aparece 70 vezes (14%).
- 1.197 trigramas distintos aparecem em pelo menos três respostas; os mais frequentes incluem “vamos por partes”, “se quiser posso” e “quiser posso detalhar”, cada um em 70 respostas.
- 1.129 sequências de 4 palavras e 1.054 sequências de 5 palavras aparecem em pelo menos três respostas.
- Resposta assistant: mediana 23 palavras, P90 29, mínimo 4, máximo 37.

Interpretação: não há duplicação integral de respostas, mas há concentração forte em moldes de abertura e encerramento. Isso é um sinal objetivo de padronização, não prova de qualidade semântica. Não foi atribuído score de naturalidade, correção, utilidade ou fidelidade sem revisão humana. O pacote permanece inelegível para treino pelas permissões operacionais falsas e pela ausência de revisões independentes.

### Métricas obrigatórias para novos lotes

Medir por fonte, categoria, autor/coorte e split:
- duplicatas exatas e quase duplicatas (normalização Unicode, pontuação e MinHash/SimHash);
- frequência de aberturas de 3/5 palavras e de encerramentos de 3/5 palavras;
- frases repetidas com document frequency em 3-, 4- e 5-gramas;
- proporção coberta pelos 1, 5 e 10 moldes mais frequentes;
- comprimento em palavras e tokens BPE: mediana, P10, P90, extremos;
- diversidade lexical (TTR e MATTR), distribuição de tamanho e diversidade sintática;
- alternância de ritmo, perguntas de esclarecimento, respostas diretas e continuidade multi-turn;
- fidelidade, correção/grounding, naturalidade PT-BR, coerência, utilidade, segurança e privacidade, avaliadas por humanos em rubrica documentada.

Não impor uma meta artificial de variação que produza frases estranhas. A normalização candidata desta branch remove apenas aberturas/fechamentos genéricos identificados, preservando o conteúdo substantivo, a pergunta, os IDs, as categorias e a proveniência; não inventa novos fatos nem acrescenta texto de preenchimento. A saída tem novo SHA-256 e permanece separada do original em quarentena. A auditoria antes/depois deve ser executada em CI, com o candidato e os relatórios publicados como artefato temporário para conferência. Não é aprovação semântica. O lote de 2.000 pares reprovado não é fonte, benchmark nem material de correção.

## 3. Comparação do modelo pequeno do Kaggle com a rodada anterior

### Condição de início

Esperar a sessão atual do Kaggle terminar e confirmar que existe checkpoint final válido e manifesto de configuração. Não interromper, retomar, sobrescrever ou alterar o treino pequeno em execução. A comparação é posterior e somente leitura.

### Execução pareada

1. Preservar hashes SHA-256 do checkpoint pequeno, tokenizer, configuração, tokenizer da rodada anterior e checkpoint anterior.
2. Fixar a mesma versão do avaliador e a mesma configuração de decodificação para os dois modelos, respeitando os contextos próprios sem truncar silenciosamente.
3. Executar os mesmos 200 IDs de avaliação em ambos. Confirmar 200/200 IDs idênticos e hash de prompt idêntico em cada par.
4. A avaliação 200 é somente medição. Não exportar prompts/respostas para treino, RAG, embeddings, exemplos sintéticos ou tuning.
5. Guardar gerações e resultados em artefato privado de avaliação, não no corpus.
6. Fazer revisão humana cega e pareada. Cada exemplo recebe good/bad/uncertain, nota e justificativa; não inventar rótulos nem atribuir nota automática como verdade.
7. Mostrar exemplos reais bons e ruins somente depois da geração dos dois modelos e da revisão humana, preservando ID e hashes. Não fabricar exemplos ilustrativos.

### Métricas da comparação

- respostas não vazias, EOS, comprimento e truncamentos;
- taxa de saídas distintas e repetição de aberturas/fechamentos;
- loss/perplexidade apenas se a implementação de avaliação for equivalente e o tokenizer/contexto forem corretamente alinhados;
- nota humana de naturalidade PT-BR, coerência, utilidade, correção, fidelidade, continuidade e formato;
- diferença pareada por tarefa/categoria, com contagem de vitórias, derrotas e empates;
- hashes e configuração exata de ambos os modelos.

Não considerar queda de loss, EOS ou variedade superficial como prova de qualidade semântica. Não declarar aprovação neural por CI verde. A avaliação 200 continua holdout intocado.

## 4. Ferramentas e testes desta branch

- `scripts/auditar_qualidade_dialogos_ptbr.py`: mede repetições, comprimentos, categorias e hashes sem alegar qualidade semântica ou liberar treino.
- `scripts/normalizar_dialogos_ptbr_quarentena.py`: remove apenas frases genéricas de abertura/fechamento repetidas, preserva os campos e conteúdo substantivo, gera um candidato separado e registra os hashes original/derivado; não autoriza treino.
- O workflow busca o JSONL e o manifesto da branch do PR #345, mede antes/depois, valida a cadeia de hashes e publica original, candidato e relatórios em artefato temporário de 14 dias para conferência.
- `scripts/comparar_modelo_pequeno_rodada_anterior.py`: compara dois arquivos de gerações já produzidas, exige os mesmos 200 IDs e hashes de prompt e aceita rótulos humanos explícitos para extrair exemplos bons/ruins. Não executa treinamento nem abre os 31 casos congelados.
- Testes usam apenas fixtures artificiais locais e não contêm os prompts da avaliação 200.

## Estado desta entrega

- Planejamento e scripts; nenhuma fonte externa candidata baixada. O JSONL dos 500 diálogos já licenciado é lido diretamente da branch de origem apenas para auditoria de qualidade, sem incorporar o arquivo original ou o candidato ao corpus de treino.
- Nenhuma permissão de treino/comercial/checkpoint alterada.
- Nenhuma revisão independente declarada ou preenchida. O inventário histórico permanece em 44 documentos, 132 slots e 0 pareceres independentes; a licença Apache-2.0 dos 500 diálogos é decisão expressa do proprietário no caminho solo, não parecer independente.
- Nenhum modelo/checkpoint/tokenizer alterado.
- Nenhum treino iniciado ou interrompido.
- Nenhum dado da avaliação 200 ou dos 31 casos congelados incorporado.
- PR #351 e sessão de treino Kaggle não modificados.


### Resultado medido antes/depois — CI run 51809731225

- Registros: 500 → 500; perguntas únicas: 500 → 500; respostas únicas: 500 → 500.
- Aberturas únicas de 3 palavras: 216 → 202.
- Maior frequência de uma abertura de 3 palavras: 70 → 28 ocorrências (14,0% → 5,6% do lote).
- Abertura original de 5 palavras mais frequente: 70 ocorrências; depois, a mais frequente: 28 ocorrências.
- Comprimento das respostas (palavras): mediana 23 → 23; P90 29 → 28; mínimo 3 e máximo 37, sem alteração.
- 211 respostas tiveram apenas o molde de abertura substituído por uma entre dez estruturas neutras; texto substantivo e fechamentos foram preservados.
- SHA-256 original: `fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24`.
- SHA-256 do candidato: `9f4793c40fc29ee3446a3215435aec03ec730c53b7285169f805bd74ec9b4295`.

A melhora medida é estrutural: concentração de aberturas menor, unicidade integral preservada. Não há avaliação humana de naturalidade/semântica; portanto, o candidato continua em quarentena e não está liberado para treino.


## 5. Auditoria documental fonte a fonte — 25/12/2026

A matriz individual, evidências, obrigações, riscos e decisões está em [AUDITORIA_FONTE_A_FONTE_EXPANSAO_BACH_2026-12-25.md](AUDITORIA_FONTE_A_FONTE_EXPANSAO_BACH_2026-12-25.md).

Resumo da auditoria documental: 16 fontes candidatas avaliadas; 3 liberadas somente para ingestão condicional/recurso auxiliar (Wikidata nos namespaces CC0, CLDR e Common Voice condicionado ao MDC); 12 em quarentena (Dataseek livros, DOU, SciELO, eduCAPES, Tatoeba, Carolina, OPUS/CAPES, Pirá por componentes, BRATAO, C-ORAL-BRASIL/TalkBank, OASST e FutureBeeAI); 1 reprovada na forma atual (MovieDlgPT-BR/Cornell). Nenhuma fonte foi baixada; tokens BPE medidos = 0; hashes de amostras = 0; nenhum treino iniciado.

A estimativa combinada dos dois cartões Dataseek foi corrigida de 107,9M para ~95,90M tokens, conforme fator 4,5 caracteres/token informado pelos próprios cartões. Os cartões informam ausência de limpeza de PII; nenhum dos dois volumes brutos é automaticamente volume liberado para treino.


## 6. Manifestos e filtros de privacidade — sem download ou treino

Arquivos adicionados:
- `manifestos/fontes_expansao_bach.json`: catálogo de fontes e permissões; mantém `automatic_download_authorized=false`, `training_authorized=false) e `training_gate=blocked` para todas as fontes.
- `manifestos/esquema_fontes_bach.schema.json`: esquema de validação do manifesto.
- `scripts/filtrar_privacidade_fontes_bach.py`: preflight local para JSONL já disponível.
- `scripts/testar_filtrar_privacidade_fontes_bach.py`: testes com fixtures sintéticas.

A classificação foi conservadoramente corrigida: DOU voltou para quarentena porque a página oficial da Imprensa Nacional descreve dados abertos com crédito à fonte, mas não confirma a licença CC0 exata do snapshot Dataseek. O total agora é 3 fontes condicionalmente liberadas e 12 em quarentena, mais 1 reprovada.

O filtro:
1. Calcula SHA-256 da entrada e da saída aceita.
2. Detecta candidatos a e-mail, telefone brasileiro, CPF, CNPJ e IPv4, sem imprimir valores.
3. Para Common Voice, conserva apenas o campo `sentence`, descarta metadados de identidade e exige texto não vazio.
4. Para Wikidata, exclui entidades com `P31=Q5` e remove propriedades pessoais listadas no manifesto.
5. Coloca registros suspeitos em quarentena lógica, registrando apenas índice, hash e códigos de detector; não escreve o conteúdo suspeito no relatório.
6. Marca revisão manual obrigatória e nunca autoriza treinamento.

Exemplo de execução somente depois de o operador obter um snapshot aprovado e verificar sua versão/licença/hash:

```bash
python scripts/filtrar_privacidade_fontes_bach.py entrada.jsonl \
  --profile common_voice_text_only \
  --source-id mozilla_common_voice_pt_br_text \
  --output saida_preflight.jsonl \
  --report relatorio_privacidade.json
```

Para Wikidata, usar `--profile wikidata_non_person_entities`; para CLDR e outros textos, usar `--profile generic_text_scan`. O script não baixa arquivos. O operador deve manter a entrada bruta em armazenamento privado; não publicar entrada, saída, registros suspeitos ou amostras. A saída aceita ainda requer revisão manual, deduplicação, verificação de proveniência, splits e gate de licença. O DOU não deve ser ingerido até resolução documental da licença. Nenhuma fonte está liberada para treino nesta etapa.
