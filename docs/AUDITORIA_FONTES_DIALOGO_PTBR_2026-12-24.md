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

A página comercial oficial informa explicitamente que não mantém um dataset PT-BR em estoque: conversas espontâneas entre duas pessoas são gravadas sob encomenda, a partir de **US$ 65 por hora de áudio**, com piloto inicial. A ficha do Hugging Face confirma que é somente um cartão e declara que não há dataset brasileiro disponível para baixar hoje. A página comercial descreve canais separados, transcrição humana quando contratada e consentimento comercial assinado pelos participantes; os usos publicados incluem ASR, TTS, voice AI e speech-LLM/audio-understanding. Isso não equivale automaticamente a licença para usar somente as transcrições em SFT de um LLM textual geral ou distribuir seus checkpoints. A oferta/volume efetivo e as condições precisam constar em cotação e contrato assinados.

**Correção de proveniência:** não considerar alegações antigas de volume, como 2.000 horas/200 falantes, como estoque comprovado: as páginas oficiais atualmente consultadas dizem que o material PT-BR é gravado sob encomenda e que a ficha não hospeda dados.

Nenhuma amostra foi solicitada e nada foi comprado. Não solicitar, reservar ou adquirir sem autorização expressa do proprietário. Antes de qualquer contratação, exigir cotação, piloto e contrato que cubram transcrições para pré-treinamento/SFT de LLM textual conversacional, uso comercial, adaptação, retenção, privacidade/LGPD, distribuição de checkpoints, consentimento individual, direitos do fornecedor, revisão independente e hashes do lote final.

Fontes:
- https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
- https://www.speechdata.ai/datasets/portuguese-brazil

### NCSpeech — Portuguese (pt-BR) Everyday Dialogues (em coleta)

A página oficial descreve conversas espontâneas entre duas pessoas brasileiras sobre temas cotidianos, com cada participante gravado em canal separado. Na consulta de 24/12/2026, o painel informa **0,8 hora gravada**, **7 sessões**, **8 falantes únicos**, **14 gravações/canais individuais** e **0 datasets disponíveis para download agora**; a meta anunciada é 50 horas até setembro de 2026, mas a coleta continua marcada como em andamento. Ponto decisivo para a BACH: as transcrições entregues são **ASR automático, sem correção manual**. Transcrição manual ou verificação humana de um subconjunto pode ser solicitada à parte, não está confirmada como incluída. O fornecedor declara consentimento dos participantes e licença comercial ou de pesquisa, mas escopo, prazo e preço dependem do uso e do formato contratado; nada na página concede, por si só, autorização específica para treinar LLM textual ou distribuir checkpoints.

**Decisão:** candidato futuro de aquisição, não corpus disponível. Não baixar, requisitar amostra, reservar ou comprar sem autorização expressa do proprietário. Para qualquer uso textual da BACH, exigir transcrições humanas entregues e contrato assinado que cubra expressamente pré-treinamento/SFT de LLM textual, uso comercial do modelo, adaptação, retenção e distribuição de checkpoints; também verificar consentimento individual, direitos dos participantes, privacidade/LGPD, remoção de PII, autoria por turno, qualidade e hashes exatos. A licença comercial genérica de fala não substitui a permissão textual/LLM/checkpoint. Não converter automaticamente conversa pessoa-pessoa nos papéis user/assistant.

Fontes:
- https://ncspeech.org/pt/speech-data/portuguese
- https://ncspeech.org/datasets/pt-dialogues

### Brazilian Portuguese Movie Dialog Corpus — origem Cornell

O repositório `lucsantana/movieDlgPT-BR` declara CC BY 4.0 para os arquivos processados, mas informa que a origem é o Cornell Movie-Dialogs Corpus. A documentação oficial de Cornell descreve esse corpus como diálogos ficcionais extraídos de roteiros de filmes. O repositório derivado também contém um arquivo `LICENSE` com texto GNU GPL-3.0, que não esclarece, por si só, os direitos do conteúdo textual.

A licença CC BY 4.0 declarada pelo processador não prova que ele tinha autorização dos titulares dos roteiros originais para traduzir, redistribuir ou relicenciar esses diálogos. O candidato fica em **quarentena**, sem download/importação e sem pré-treinamento/SFT, até que haja cadeia de direitos verificável para os textos originais, tradução, uso comercial em LLM e distribuição de checkpoints.

Fontes:
- https://github.com/lucsantana/movieDlgPT-BR
- https://www.cs.cornell.edu/~cristian/Cornell_Movie-Dialogs_Corpus.html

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
2. Para C-ORAL-BRASIL II, manter bloqueio pela licença padrão TalkBank CC BY-NC-SA 4.0, salvo exceção escrita específica e itemizada para LLM comercial/checkpoint; para NCSpeech, aguardar disponibilidade real, autorização de aquisição e contrato textual/LLM/checkpoint antes de qualquer pedido ou importação.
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


## Atualização de pesquisa externa — FutureBeeAI (24/12/2026)

Foi identificado um candidato adicional de diálogo humano em texto: [Portuguese General Conversational Text Dataset](https://www.futurebeeai.com/dataset/text-dataset/portuguese-general-domain-conversation-text-dataset). A página do fornecedor descreve 15K+ chats entre duas pessoas nativas em português, 200 participantes, até 50 turnos e 300–700 palavras por conversa; declara consentimento informado por escrito e PII anonimizada ou simulada. O fornecedor diz que os participantes vêm de múltiplos países lusófonos e oferece metadados de país/região e dialeto, mas **não publica a quantidade de conversas ou autores exclusivamente do Brasil**. A página de dados indica última atualização em julho de 2025 e informa que amostras devem ser solicitadas.

A política padrão de licenciamento do fornecedor (atualizada em fevereiro de 2025) descreve licença comercial não exclusiva, intransferível e não sublicenciável. Ela permite treinamento/teste de modelos e desenvolvimento de produtos, proíbe compartilhar/revender/redistribuir o dataset e afirma que modelos/produtos derivados pertencem ao comprador desde que não exponham o conjunto original. Isso **não é suficiente para presumir** que a BACH possa distribuir seus checkpoints: esse escopo precisa constar expressamente em contrato escrito, junto com texto-only LLM/SFT, uso comercial, retenção, adaptação e privacidade/LGPD.

**Decisão:** manter `FUTUREBEEAI-PORTUGUESE-HUMAN-CHAT` em quarentena. Antes de qualquer importação, exigir prova do recorte pt-BR, autoria por mensagem, revisão de amostra redigida para PII/conteúdo sensível, termos de consentimento, contrato específico e hashes do lote final. O proprietário ainda precisa aprovar expressamente qualquer orçamento ou pedido de amostras. Nenhum contato, pedido, compra, download ou importação foi feito; todas as permissões permanecem `false`.

Fontes consultadas:
- https://www.futurebeeai.com/dataset/text-dataset/portuguese-general-domain-conversation-text-dataset
- https://www.futurebeeai.com/policies/ai-data-license-agreement


## Nova candidata de transcrições espontâneas pt-BR — FutureBeeAI (24/12/2026)

Foi encontrada uma oferta distinta do dataset geral em português: [Portuguese (Brazil) General Conversation Speech Dataset](https://www.futurebeeai.com/dataset/speech-dataset/general-conversation-portuguese-brazil). A página específica (atualizada em junho de 2025) declara 50 horas, 70 falantes nativos brasileiros, conversas espontâneas em pares, canais de áudio separados e transcrições JSON literais segmentadas por falante e timestamps, com revisão humana em duas etapas e WER médio abaixo de 5%. A página anuncia licença comercial e declara consentimento e ausência de PII, mas a amostra não está publicamente disponível e precisa ser solicitada ao fornecedor.

O fato de a oferta ser explicitamente pt-BR a torna um candidato mais aderente à cobertura regional do que o dataset de texto geral em português, que não publica a quantidade exclusiva do Brasil. Ainda assim, a fonte contém áudio; esta triagem considera apenas as transcrições textuais como possível entrada para o Transformer textual da BACH. Não usar áudio sem autorização/modalidade específica. A licença padrão FutureBeeAI continua não exclusiva, intransferível e não sublicenciável; permite treinamento/teste de modelos e desenvolvimento de produtos, mas proíbe compartilhar ou redistribuir o dataset. A autorização para pré-treinamento/SFT de LLM textual e distribuição de pesos/checkpoints BACH deve constar de contrato assinado específico. A página também não autoriza converter automaticamente os falantes de conversa espontânea nos papéis user/assistant.

**Decisão:** adicionar como candidata separada em quarentena. Não foi pedido sample, cotação ou compra; o proprietário precisa autorizar expressamente orçamento e contato. Todas as permissões permanecem `false`. Nenhum áudio ou transcrição foi baixado, importado ou usado em treinamento. Antes de qualquer uso, revisar consentimentos, escopo dos direitos das transcrições, privacidade, conteúdo sensível, autoria por segmento, release exato, hashes e quatro revisões independentes.

Fontes consultadas:
- https://www.futurebeeai.com/dataset/speech-dataset/general-conversation-portuguese-brazil
- https://www.futurebeeai.com/policies/ai-data-license-agreement


## Atualização de triagem — TalkBank e datasets auxiliares (24/12/2026)

- **TalkBank / C-ORAL-BRASIL I e II:** as regras gerais atuais do TalkBank declaram que os dados são compartilhados sob CC BY-NC-SA 4.0, proíbem sua incorporação em produtos comerciais e em LLMs. O C-ORAL-BRASIL II é um corpus de conversas espontâneas, mas isso não supera a restrição da plataforma; a autorização de publicação de 51 gravações da mídia não equivale a permissão para treinamento generativo. Classificado como excluído para pré-treinamento/SFT comercial, salvo autorização escrita específica e válida.
- **Atos de Fala PT-BR:** o cartão declara que a v1 é sintética, gerada/anotada por pipeline de modelo professor e não constitui gold humano. A licença CC BY 4.0 não transforma o conteúdo em diálogos humanos. Excluído da contagem de dados humanos e do SFT conversacional humano.
- **SemFence PT-BR Sentences:** permanece excluído como pacote completo porque mistura frases CC0 do Common Voice com frases geradas por Qwen e templates; o próprio cartão alerta que as frases geradas não foram revisadas por humanos. Não contar como diálogos humanos nem importar o conjunto completo.

**Resultado da triagem:** nenhuma dessas três fontes satisfaz os requisitos de diálogos humanos PT-BR autorizados para SFT comercial. Nenhum arquivo foi baixado ou importado e nenhuma permissão foi alterada.

Fontes consultadas:
- https://talkbank.org/0share/rules.html
- https://talkbank.org/ca/access/C-ORAL-BRASIL-II.html
- https://huggingface.co/datasets/lucianfialho/atos-de-fala-ptbr-dataset
- https://huggingface.co/datasets/semfence/ptbr-sentences


## Pirá 2.0 — divergência de licença e autoria não identificada (24/12/2026)

O candidato Pirá foi revisado sem baixar ou importar arquivos para a BACH. O cartão do Hugging Face e o README do projeto declaram **CC BY 4.0** para o dataset; entretanto, o arquivo `LICENSE` na raiz do repositório upstream contém o texto **CC0 1.0**. Essas declarações podem ter escopos diferentes, mas a documentação consultada não reconcilia quais arquivos/campos cada uma cobre. A BACH não escolhe uma delas por inferência.

A metodologia publicada informa 3.891 abstracts científicos da Scopus e 189 excertos de relatórios da ONU como textos-base; voluntários criaram perguntas em português e inglês e avaliaram conjuntos de QA. A política de text-mining da Scopus mencionada pelo projeto limita o uso indicado a pesquisa não comercial. Acesso gratuito aos relatórios da ONU tampouco comprova, isoladamente, permissão para copiar seus excertos para treino comercial. O pacote contém ainda traduções e paráfrases automáticas.

O schema público não oferece IDs estáveis de cada colaborador. Portanto, não é possível demonstrar diversidade independente de autoria nem fazer um split SFT confiável por autor com os campos publicados. A natureza de pergunta/resposta científica também não transforma o conteúdo em diálogo espontâneo pessoa-pessoa.

**Decisão:** manter Pirá em quarentena, fora do pré-treino/SFT comercial e fora dos 31 casos. Qualquer reavaliação depende de esclarecimento escrito do titular sobre CC BY 4.0 versus CC0 1.0, escopo por arquivo/campo, direitos das contribuições humanas, relação com os textos Scopus/ONU e permissão explícita para treinamento comercial e distribuição de checkpoints. Não exportar abstracts, excertos, traduções ou paráfrases. Não declarar IDs/autores inexistentes.

Fontes:
- https://huggingface.co/datasets/paulopirozelli/pira (cartão CC BY 4.0; revisão imutável `756f73c8a52e2b0fbdc8f42569e1e8c6f3865a49`)
- https://github.com/C4AI/Pira (README declara CC BY 4.0; metodologia e proveniência dos textos-base)
- https://github.com/C4AI/Pira/blob/main/LICENSE (arquivo LICENSE contém CC0 1.0)


## SemFence PT-BR Sentences e DEBISS — separação por origem e bloqueio comercial (24/12/2026)

### SemFence

O cartão do SemFence declara 10.675 frases no total e discrimina a origem por registro: 5.355 frases atribuídas a Qwen3-8B, 1.120 frases construídas por templates e 4.200 frases atribuídas ao coletor Common Voice. Também informa que os registros carregam origin, source_license e source_url, e mostra frases com origin=common_voice e source_license=CC0-1.0, separadas das linhas Qwen/template.

**Decisão:** o pacote misto permanece excluído por inteiro. A única fatia que pode ser examinada futuramente é a de linhas com origin=common_voice E source_license=CC0-1.0, sempre com versão, snapshot, SHA-256, vínculo de text_id à fonte original, revisão humana de variante pt-BR e análise de privacidade. A documentação pública não mostra IDs estáveis dos autores dessas frases; elas não contam para diversidade de autoria e não entram em pré-treino até essa lacuna ser resolvida. Nenhuma linha llm ou template será usada. O material não é conversa pessoa-pessoa nem SFT.

Fonte:
- https://huggingface.co/datasets/semfence/ptbr-sentences — proveniência, contagens, licenças por origem e limitações.

### DEBISS

O DEBISS contém debates em português brasileiro com 67 participantes, 16 grupos, aproximadamente 9h37 de gravação e 130.697 tokens em transcrições. O registro Zenodo declara uso não comercial e focado em pesquisa; o acesso aos arquivos de áudio é restrito e depende de solicitação aos autores e assinatura de acordo. O repositório GitHub disponibiliza arquivos de transcrição, mas a documentação consultada não concede licença comercial explícita para treinamento de LLM.

**Decisão:** excluído do uso comercial pela BACH sob as condições observadas. Não baixar, importar ou usar transcrições, áudio, RAG, embeddings, SFT ou pré-treino sem autorização escrita separada e licença que abranja explicitamente treinamento comercial de modelos, adaptações e distribuição de checkpoints.

Fontes:
- https://zenodo.org/records/20029425 — termos de uso, status de acesso e estatísticas.
- https://github.com/AINDA-Project-UFCG/DEBISS — descrição das transcrições, 16 debates e acordo de acesso ao áudio.
