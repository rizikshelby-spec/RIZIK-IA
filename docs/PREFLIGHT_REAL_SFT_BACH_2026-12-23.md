# BACH — préflight real de SFT e vinculação ao checkpoint-base
**Data:** 23/12/2026  
**Estado:** `BLOCKED`; relatório somente de auditoria. Nenhum SFT iniciado e nenhum checkpoint alterado.

## 1. Conjunto conversacional OASST fixado

Foi baixado e recontado o artefato imutável `bach-openassistant-ptbr-candidate`:

- Workflow de origem: `50837345500`.
- Artifact ID: `17454505434`.
- SHA-256 do ZIP: `ebff93c186ecef100c8f5f9f6d7caf9a413d3cc39962a836f5638f4900565d0d`.
- SHA-256 de `conversas.jsonl`: `c351be8fd921be17f21a9b5a7fd972176b9cb3126ed7288ce26f416687a921de`.
- Fontes: OASST1 e OASST2, revisões imutáveis registradas no manifesto, ambas declaradas Apache-2.0.
- Manifesto registra permissão de treinamento/uso comercial e revisão pelo proprietário para essas duas revisões exatas. Não declara parecer jurídico independente.

Contagens reproduzidas:
- 411 caminhos/conversas no conjunto bruto elegível;
- 520 mensagens assistant e 520 mensagens user;
- 595.581 caracteres de respostas assistant;
- 102 conversas com mais de dois turnos;
- duas fontes.

## 2. Separação e tokens BPE reais

A separação foi reproduzida com seed `20261221`, agrupamento por pergunta e todas as famílias de proveniência, usando o tokenizer exato `byte-bpe-v2`, vocabulário 2.048, EOS 2.047, do artefato-base existente. A contagem segue a mesma codificação de janelas/máscaras de `treinar_conversas.py`.

| Partição | Conversas | Tokens assistant com loss |
|---|---:|---:|
| Treino externo OASST | 329 | — |
| Validação externa OASST | 37 | — |
| Teste externo OASST | 45 | — |
| Treino interno do SFT | **263** | **141.237** |
| Validação interna do SFT | 31 | 23.092 |
| Teste interno do SFT | 35 | 19.951 |

Categorias no treino interno: diálogo geral 109, programação 45, escrita 38, matemática 26, ciências 20, jogos 14 e tecnologia 11. As duas fontes estão representadas no treino (OASST1: 133; OASST2: 130).

### Gates de SFT

| Gate documentado | Resultado medido | Decisão |
|---|---:|---|
| Pelo menos 500 conversas no treino interno | 263 (faltam 237) | **FAIL** |
| Pelo menos 500.000 tokens assistant no treino interno | 141.237 (faltam 358.763) | **FAIL** |
| Pelo menos cinco categorias | 7 | PASS |
| Pelo menos duas fontes aprovadas | 2 | PASS |
| Holdout externo de validação >=25 | 37 | PASS |
| Holdout externo de teste >=25 | 45 | PASS |
| Holdout interno de validação >=25 | 31 | PASS |
| Holdout interno de teste >=25 | 35 | PASS |

A separação e a diversidade temática passam nos limites medidos, mas o volume de treino falha. Não se pode compensar essa falta duplicando conversas, quebrando famílias ou usando os 31 casos congelados.

## 3. Checkpoint-base e auditoria de escala/diversidade

O SFT workflow histórico aponta para o artifact `bachgpt-v2-gutenberg-base-candidate`, produzido no run `50875349309` (artifact `17471332421`). O manifesto desse checkpoint informa:

- arquitetura BACHGPT decoder v2, 2.215.296 parâmetros;
- 12 documentos, sendo 10 treino, 1 validação e 1 teste;
- vocabulário 2.048 e contexto 220;
- apenas duas autorias literárias no treino: Machado de Assis e Lima Barreto.

Esse checkpoint-base histórico não deve ser tratado como substituto da nova base aprovada.

A auditoria real posterior do corpus combinado (`bach-real-corpus-scale-diversity-audit`, run `51268357913`, artifact `17635328199`) examinou 23 documentos (19/2/2; 12 Gutenberg e 11 atos oficiais) e terminou `completed_with_blockers`:
- modelo grande: 1.676.586 tokens BPE de treino para 2.215.296 parâmetros (0,757 token/parâmetro; referência interna: 20);
- apenas dois autores literários no treino;
- Machado de Assis representa 88,26% do texto literário;
- nenhum autor literário inédito em validation ou test;
- modelo compacto supera o piso de tokens/parâmetro, mas continua bloqueado por diversidade e holdouts.

Essa auditoria de 23 documentos não aprova o checkpoint-base histórico de 12 documentos. Nenhum dos dois está liberado para iniciar o novo SFT.

## 4. Direitos, dados humanos e próximos gates

OASST é o único conjunto conversacional candidato já preparado com autorização do proprietário documentada e filtros técnicos. O manifesto registra revisão de licença Apache-2.0 e autorização para as revisões exatas; isso não é uma opinião jurídica independente. Novos conteúdos não devem herdar essa autorização.

Pirá continua bloqueado para SFT por dúvidas sobre cobertura da licença, fontes de apoio e autoria individual. Common Voice contém sentenças lidas, não diálogos multi-turn. As fontes com licença não comercial, acesso restrito ou proibição de incorporação em LLMs continuam excluídas. Novas conversas próprias exigem consentimento individual verificável, escopo comercial e de distribuição de checkpoint, revisão de privacidade e divisão por famílias.

Antes de qualquer SFT:
1. resolver os direitos e a proveniência, obra/edição ou conversa por conversa;
2. coletar e revisar conversas humanas adicionais até atingir os mínimos reais;
3. ampliar e validar a base de pré-treino, com autores inéditos nos holdouts;
4. gerar um novo checkpoint-base a partir desse corpus aprovado e ligá-lo por hashes à auditoria aprovada;
5. executar o preflight novamente e somente prosseguir quando todos os gates falharem zero;
6. treinar em diretório/checkpoint novo, sem sobrescrever artefatos anteriores.

Os 31 casos congelados permanecem exclusivamente no avaliador independente, fora do treino, da criação de exemplos e do RAG.

## 5. Estado de execução

- SFT novo: não iniciado.
- Checkpoint novo: não criado.
- Checkpoints históricos: preservados.
- Benchmark de 31 casos: não utilizado nem alterado.
- Publicação: não aprovada.

**Decisão final:** o preflight de SFT falha por volume conversacional e pela falta de um checkpoint-base novo respaldado por auditoria de diversidade aprovada. Nenhum treinamento deve ser iniciado neste estado.
