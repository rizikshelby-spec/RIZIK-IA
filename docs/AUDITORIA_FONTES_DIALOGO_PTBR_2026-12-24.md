# Auditoria de fontes de diálogo PT-BR e bloqueios de treinamento — 24/12/2026

## Decisão

Nenhum dos candidatos avaliados nesta atualização foi aprovado ou importado para treino. A pesquisa separou três classes: diálogos espontâneos com direitos ainda incompletos; corpora de voz com licença não comercial/sem derivações; e aquisição sob encomenda que exige autorização de compra e contrato. A licença de publicação, acesso público ou consentimento genérico não foi tratada como permissão automática para SFT de LLM, uso comercial do modelo ou distribuição de checkpoint.

## 1. Estado atualizado do OASST

Execução da preparação OASST da PR #181, commit `0a021bf51f1864ea11c043a4c4335769ca60ae27`:

- 411 caminhos de conversa e 1.038 mensagens elegíveis na importação.
- 779 pares de preferência humana, todos com sinal rank humano; o arquivo de preferência continua separado até a preparação.
- 665 mensagens-alvo assistant selecionadas, atribuídas a 63 autores de resposta em 277 árvores.
- Os 63 autores formam somente **5 componentes independentes**; o maior componente conecta **273 árvores**. O gate exige pelo menos 9 componentes (3 para cada uma das três partições).
- A preparação resultou em 552 registros candidatos: 411 conversas base e 141 exemplos únicos de preferência adicionados; 626 pares foram deduplicados e 12 rejeitados.
- Estado real: `blocked_insufficient_author_clusters`; não há diretório SFT nem holdouts publicados, `sft_started=false` e `training_started=false`.

O relatório inclui análise de sensibilidade, sem aplicar filtros. Excluir autores com mais de 10 árvores deixaria 323 mensagens-alvo e 40 componentes, mas descarta uma parcela grande do material e não resolve os mínimos de 500 conversas e 500.000 tokens-alvo assistant. Um teto de duas árvores por autor manteria apenas 57 mensagens-alvo (8,57%) em 20 componentes. Ambos os resultados são `diagnostic_only_requires_human_review`; nenhum corte foi aplicado. Não quebrar árvores nem dividir o mesmo autor entre partições para forçar aprovação.

## 2. Candidatos de diálogo e voz

### C-ORAL-BRASIL II / TalkBank

A página específica do C-ORAL-BRASIL II descreve interações espontâneas naturais, gravações de mídia e conversas telefônicas. No subcorpus de mídia, há 101 gravações: 51 da Rede Globo com autorização de publicação e 50 sem autorização. **Isso não supera a regra geral do TalkBank:** salvo indicação expressa em contrário, os dados são CC BY-NC-SA 4.0; as regras vedam sua incorporação em produtos comerciais, inclusive LLMs. A própria política diz que empresas registradas podem receber acesso para desenvolver algoritmos, mas os dados não podem ser incluídos nos modelos. Além disso, a mídia não pode ser redistribuída na web sem permissão caso a caso.

Portanto, as 51 autorizações de publicação não equivalem a exceção para treinamento comercial, e as outras 50 gravações permanecem excluídas. O C-ORAL-BRASIL II fica **bloqueado para a BACH comercial** até existir exceção escrita do responsável e dos titulares competentes, aplicável a cada gravação/subcorpus, cobrindo expressamente treinamento de LLM, uso comercial, transcrições e checkpoint derivado. Sem essa exceção, não baixar nem importar qualquer item para treino.

Fontes:
- https://talkbank.org/ca/access/C-ORAL-BRASIL-II.html
- https://talkbank.org/0share/rules.html

### SpeechData.ai — aquisição sob encomenda

A ficha do Hugging Face descreve 2.000 horas de conversas espontâneas de duas pessoas, 200 falantes, transcrições verificadas por humanos e consentimento comercial assinado, sob o rótulo `speechdata-commercial`; ela própria é apenas uma ficha e não hospeda os áudios. A página comercial atual informa que PT-BR é gravado sob encomenda, sem estoque pronto, com piloto inicial e preço publicado a partir de **US$ 65 por hora de áudio**. O fornecedor anuncia licença comercial para treinamento/avaliação de ASR, TTS e voice AI, e inclui speech-LLM/audio-understanding fine-tuning entre os usos. Isso ainda não prova, por si só, autorização para usar texto transcrito em SFT de um LLM conversacional somente textual nem para distribuir seus checkpoints; esses usos precisam constar expressamente no contrato.

Nenhuma amostra foi solicitada e nada foi comprado. Não solicitar, reservar ou adquirir sem autorização expressa do proprietário. Antes de qualquer contratação, exigir piloto, cotação e contrato que cubram transcrições para pré-treinamento/SFT de LLM textual, uso comercial, adaptação, retenção, privacidade/LGPD e distribuição de checkpoints, além de consentimento individual dos participantes, direitos do fornecedor, revisão independente e hashes do lote final.

Fontes:
- https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
- https://www.speechdata.ai/datasets/portuguese-brazil

### COERLL — Conversa Brasileira

Candidata somente a pré-treinamento monolingue, após revisão individual dos 35 PDFs, confirmação da versão exata CC-BY, atribuição e hashes. Os PDFs amostrados incluem tradução inglesa, comentários/notas e, em itens musicais, letras de terceiros. Excluir inicialmente `cob_32.pdf` e `cob_33.pdf`; nunca converter os diálogos pessoa-pessoa para pares `user/assistant`. Nenhuma permissão foi concedida.

Fontes:
- https://coerll.utexas.edu/coerll/oer/conversa-brasileira/
- https://coerll.utexas.edu/coerll/materials/license/cc-by/
- https://cob.coerll.utexas.edu/brazilpod/cob/instr/

### Fontes excluídas por licença

- **Minicorpus C-ORAL-BRASIL 2012:** CC BY-NC-SA 4.0; incompatível com treinamento/operação comercial sob a política atual. https://c-oral-brasil.org/english-site/brazilian_portuguese_minicorpus_2012.php
- **ASR-BPCSC:** 10 horas de conversas espontâneas transcritas, mas CC BY-NC-ND 4.0; incompatível com uso comercial e derivações. https://magichub.com/datasets/brazilian-portuguese-conversational-speech/
- **Certas Palavras:** diálogos de rádio espontâneos multi-speaker, mas CC BY-NC 4.0; não elegível para SFT comercial. https://huggingface.co/datasets/nilc-nlp/certas_palavras/
- **CORAA:** permanece excluído pelo CC BY-NC-ND 4.0 já registrado no catálogo.
- **SpeechData de atendimento sintético** e outros diálogos gerados por IA continuam excluídos de SFT humano.

## 3. Carolina — auditoria local itemizada

A auditoria local da PR #185 foi executada sobre a revisão imutável `55e63a519393c70a48dcfa14a558499c6bb0583b`:

- Taxonomia `public_domain_works`: 26 registros lidos, 15 documentos candidatos, 7 sinalizados por possível e-mail/PII e 4 rejeitados por excederem o limite de tamanho.
- Os 15 documentos aceitos pela triagem ainda estão rotulados `Public-Domain-Candidate`, não como domínio público juridicamente confirmado. Permissão de treino permanece false.
- Taxonomias de datasets, legislação, domínios universitários e wikis tiveram 0 aceitos por ausência de licença de origem registrada nos itens examinados: 2.341, 13, 4.107 e 1.088 rejeições por `missing_source_license`, respectivamente.
- O cabeçalho do Carolina está sob CC BY-NC-SA 4.0 e as licenças dos documentos são múltiplas; a licença do cabeçalho não substitui a licença de cada documento. Nenhum item foi promovido.

Fontes oficiais:
- https://corpuscarolina.ime.usp.br/pt-br/docs
- https://corpuscarolina.ime.usp.br/pt-br/home
- https://corpuscarolina.ime.usp.br/pt-br/corpus/1_2_Ada/collection

## 4. Próximas condições de dados

1. Obter novos grupos humanos de autoria das respostas assistant, com consentimento e revisão independentes; não aproveitar o diagnóstico de cap como split aprovado.
2. Para C-ORAL-BRASIL II, manter exclusão do treino comercial sob a regra padrão CC BY-NC-SA 4.0 do TalkBank; só reavaliar após exceção escrita específica para LLM comercial/checkpoint e matriz de direitos por gravação.
3. Para SpeechData.ai, só avançar após autorização de aquisição, piloto e contrato que cubra explicitamente SFT textual de LLM e distribuição de checkpoints.
4. Para COERLL, completar a auditoria dos 35 PDFs e remover traduções, notas e conteúdo de terceiros; usar somente texto português de diálogo no pré-treinamento, nunca SFT.
5. Para Carolina, revisar cada um dos 15 candidatos de domínio público, resolver os sete possíveis e-mails/PII e provar status de direitos brasileiro da edição antes de promover qualquer item.
6. Reexecutar preflight integral depois da entrada de novos dados. Os requisitos atuais de 500 conversas, 500.000 tokens-alvo assistant, três componentes de autoria por partição, revisões independentes e hashes exatos permanecem inalterados.

## 5. Integridade

- Nenhuma fonte citada nesta triagem foi importada.
- Nenhuma compra, solicitação de amostra ou contato com fornecedores foi feito.
- Nenhuma autorização foi inferida a partir de acesso público ou licença de publicação.
- Nenhum SFT foi iniciado e nenhum checkpoint foi modificado.
- Os 31 casos congelados não foram consultados, usados em treinamento, RAG, embeddings ou criação de exemplos.
