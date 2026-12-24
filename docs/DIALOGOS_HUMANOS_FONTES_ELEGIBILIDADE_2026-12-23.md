# BACH — triagem de fontes para diálogos humanos PT-BR
**Data:** 2026-12-23  
**Escopo:** localizar conversas originalmente produzidas por pessoas e verificar se a licença permite treinamento comercial do modelo e distribuição do checkpoint.  
**Resultado:** nenhuma fonte nova foi promovida. O conjunto OASST já auditado permanece a única base conversacional elegível nesta revisão.

## Fonte já auditada

### OpenAssistant Conversations (OASST1/OASST2)
Os cartões das revisões imutáveis OASST1/OASST2 declaram Apache-2.0; as revisões e a autorização interna do responsável estão registradas no manifesto da BACH. A importação mais recente (run `51280749502`) preservou 411 caminhos de conversa PT-BR e 724 pares de preferência humana com rank explícito. Após deduplicação contra as conversas existentes, 105 respostas `chosen` foram acrescentadas ao conjunto candidato; 609 pares foram deduplicados e 10 rejeitados. Total para a divisão: 516 registros (411 conversas + 105 respostas humanas escolhidas). Os textos `rejected` não entram no SFT.

**O conjunto continua bloqueado para SFT.** O diagnóstico encontrou 408 árvores elegíveis, 10 componentes de autoria e 55 autores de respostas assistant. O maior componente concentra 386/408 árvores (94,61%) e 400/411 caminhos (97,32%); um autor de respostas aparece em 239 árvores. A divisão externa produziu 513 treino, 2 validação e 1 teste; o mínimo operacional atual é 26 em cada holdout. O preflight retornou `blocked_insufficient_author_holdouts`, `training_started=false`, `checkpoint_modified=false` e `no_sft_or_holdout_files_written=true`. Nenhum SFT novo foi iniciado.

Fontes:
- Cartão OASST1: https://huggingface.co/datasets/OpenAssistant/oasst1
- Cartão OASST2: https://huggingface.co/datasets/OpenAssistant/oasst2
- Execução real de importação/preflight: https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51280749502
- Relatório técnico atualizado: `docs/BACH_SFT_PREFLIGHT_REAL_BLOCKERS_2026-12-23.md`.

## Novas fontes examinadas

| Fonte | Conteúdo e licença observados | Decisão BACH |
|---|---|---|
| C-ORAL-BRASIL II / TalkBank | Conversas espontâneas PT-BR. As regras gerais TalkBank indicam CC BY-NC-SA 4.0 salvo indicação específica e dizem expressamente que os dados não podem ser incorporados em produtos comerciais, incluindo LLMs. A página do corpus diz que, entre 101 gravações de mídia, 51 da Rede Globo tiveram autorização de publicação e 50 não têm essa permissão. | **Excluir do treino comercial/LLM.** A autorização de publicação das 51 gravações não substitui uma licença de treinamento comercial. |
| ASR-BPCSC | 10 horas de conversas PT-BR transcritas, 30 conversas, cinco pares de falantes; licença CC BY-NC-ND 4.0. | **Excluir.** Não comercial e sem derivações; incompatível com a finalidade do modelo. |
| Certas Palavras | Diálogos espontâneos de rádio em PT-BR; licença CC BY-NC 4.0. | **Excluir.** A restrição NC impede o uso comercial pretendido. |
| DEBISS | 16 debates, 67 participantes, transcrições manuais. Os ficheiros estão restritos; acesso exige acordo de uso/confidencialidade. A página descreve uso não comercial e orientado à pesquisa. | **Excluir do treino comercial.** Não importar sem licença escrita compatível com treino generativo comercial e distribuição de checkpoints; os termos publicados não atendem. |
| VisDial-PT-Brazilian | Perguntas/respostas visuais em português produzidas por tradução sistemática de outro conjunto e validadas por avaliação humana. | **Excluir desta trilha.** Não são diálogos originalmente escritos em PT-BR por participantes; não contam como nova conversa humana original. |
| SpeechDataAI — Brazilian Portuguese Conversational Speech | Cartão declara 2.000 horas de conversas espontâneas com 200 falantes, transcrições verificadas e consentimento comercial assinado. Licença `speechdata-commercial`; preço publicado de US$ 65/hora. O cartão fala em ASR, TTS e voice AI, mas isso não demonstra por si só direito para SFT textual genérico nem para distribuir checkpoints derivados. | **Candidata comercial pendente, não aprovada.** Exigir proposta e contrato assinados que cubram expressamente transcrições, treino de LLM textual/generativo, adaptação, avaliação, uso comercial e distribuição de pesos/checkpoints; examinar consentimentos, PII e metadados por falante antes de adquirir ou importar. |
| Pirá 2.0 | Perguntas originais PT e respostas validadas por humanos; licença geral do pacote indicada como CC BY 4.0. Não fornece identificador estável por colaborador; fonte de apoio inclui abstracts Scopus e relatórios ONU. O pipeline guarda apenas campos de QA, mas não comprova que direitos da licença cobrem cada texto e cada contribuição individual. Também não é conversa multi-turn de usuário/assistente. | **Quarentena.** Não contar como diálogo SFT. Requer confirmação documental de direitos das perguntas/respostas, autoria individual e divisão por família; mesmo depois disso seria QA de leitura, não conversa multi-turn. |
| Common Voice PT-BR | Sentenças lidas/validadas por votos, não diálogos espontâneos. A release candidata é texto de fala roteirizada CC0, sujeita a verificação humana de PII/qualidade. | **Não contar como conversa.** Pode ser suplemento linguístico separado somente após revisão de texto e aprovação da fonte; não usar para SFT conversacional. |

## Regras para nova coleta humana

A coleta original de conversas continua sendo o caminho mais direto para adicionar SFT PT-BR. O intake deve exigir, antes de receber conteúdo:

1. Dois participantes adultos por conversa; consentimento individual e verificável de cada um, associado a um identificador pseudônimo estável.
2. Autorização explícita para transcrição, armazenamento, edição, treinamento de modelos generativos, uso comercial e distribuição de checkpoints derivados. A autorização deve ser separada de autorização para publicar nomes ou vozes.
3. Revisor independente para direitos, privacidade, qualidade linguística e anonimização; não permitir que o próprio coletor aprove o próprio conteúdo.
4. Remoção de identificadores pessoais e dados sensíveis, incluindo menções incidentais, antes de persistir o texto de treinamento.
5. Hash do original e da versão tratada, proveniência, data, licença, versão do termo de consentimento e registro de eventual revogação.
6. Separação de famílias por pseudônimo de participante, origem, tarefa e estrutura antes de dividir treino/validação/teste. Pessoas/famílias nunca atravessam partições.
7. Bloqueio de conversas sintéticas, traduções automáticas, conteúdo gerado por IA, diálogos copiados de redes sociais e quaisquer referências aos 31 casos congelados.

Não foram criadas conversas artificiais, não foram inventados consentimentos e nenhuma nova conversa foi adicionada ao corpus nesta revisão.

## Critério para reabrir o preflight de SFT

- Manter o conjunto OASST já auditado com seus hashes e splits imutáveis.
- Somar novas conversas apenas após os consentimentos e direitos serem verificados individualmente.
- Atingir a meta documentada no plano de expansão (500 conversas e 500.000 tokens de respostas de assistente no split interno), sem contar Common Voice, Pirá ou material sintético como conversa multi-turn.
- Auditoria real de duplicatas, famílias, autoria, PII, diversidade de tarefas e disjunção entre splits deve passar sem exceções.
- Os 31 casos congelados ficam fora de treino, geração de exemplos, RAG e desenvolvimento; serão usados exclusivamente no avaliador independente depois do novo checkpoint.

**Estado:** fonte conversacional nova aprovada = 0; conversas humanas novas coletadas = 0; OASST já auditado = 411 conversas (329/37/45); SFT e alterações de checkpoint = não iniciados.


## Novos candidatos conversacionais e limites de variedade

### CORP-ORAL — diálogos espontâneos em português europeu
A página CLARIN declara 60 horas, diálogos presenciais espontâneos, transcrição ortográfica/prosódica e licença CC BY. O artigo associado identifica explicitamente português europeu (EP).
Decisão: não integrar ao SFT PT-BR nem misturar sem rótulo ao corpus brasileiro. Pode ser avaliado para uma trilha separada de português europeu/geral somente após conferir a versão exata e os metadados de cada gravação.

### C-ORAL-ROM_EXM — fala formal e informal
A página CLARIN declara cerca de 300.000 palavras, fala formal/informal, alinhamento ortográfico/fonêmico, POS e licença MIT, com acesso via PORTULAN. A página resumida não esclarece a variedade nem o detalhamento de diálogos por arquivo.
Decisão: candidato em quarentena para confirmação de variedade, autoria, estrutura por falante e escopo da licença nos arquivos baixados. Não considerar PT-BR até prova específica.

### C-ORAL-BRASIL I — TalkBank
A página CABank descreve conversas brasileiras, incluindo diálogo familiar e público. As regras gerais do TalkBank aplicam CC BY-NC-SA 4.0 salvo indicação expressa e proíbem incorporar dados em produtos comerciais, incluindo LLMs.
Decisão: excluir de treinamento comercial/LLM, salvo futura autorização individual e documentada que substitua expressamente a regra geral; a simples publicação de transcrições não autoriza treino nem checkpoint.

### SpeechDataAI — corpus comercial PT-BR
O cartão declara 2.000 horas de conversas espontâneas de duas pessoas, 200 falantes, transcrições verificadas por humanos, consentimento comercial assinado e preço publicado de US$ 65/hora. O material não está hospedado no Hugging Face; é necessário solicitar amostras e proposta.
Decisão: opção paga, não adquirida. Não comprar ou importar sem aprovação orçamentária e contrato que cubra explicitamente transcrições textuais, SFT de LLM generativo, avaliação, uso comercial e distribuição dos pesos/checkpoints.

Essas fontes não foram importadas, não têm permissão de treino no manifesto da BACH e não alteram o bloqueio do SFT nesta rodada.

## Fontes

- OASST1: https://huggingface.co/datasets/OpenAssistant/oasst1
- TalkBank — regras de uso e proibição de incorporação em LLMs/produtos comerciais: https://talkbank.org/0share/rules.html
- C-ORAL-BRASIL II: https://talkbank.org/ca/access/C-ORAL-BRASIL-II.html
- ASR-BPCSC — licença CC BY-NC-ND 4.0: https://magichub.com/datasets/brazilian-portuguese-conversational-speech-corpus/
- Certas Palavras — licença CC BY-NC 4.0: https://github.com/GustavoEvangelistaAraujo/CertasPalavras
- DEBISS — restrição de acesso e acordo não comercial/pesquisa: https://zenodo.org/records/20029425 ; código/transcrições: https://github.com/AINDA-Project-UFCG/DEBISS
- VisDial-PT — tradução automática do VisDial: https://github.com/IMScience-PPGINF-PucMinas/visdial-pt-brazilian
- SpeechDataAI — cartão comercial do dataset: https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
- Pirá: https://huggingface.co/datasets/paulopirozelli/pira
- Common Voice: https://commonvoice.mozilla.org/
- CORP-ORAL / CLARIN (CC BY, 60 horas): https://www.clarin.eu/resource-families/corp-oral
- CORP-ORAL / artigo ACL que identifica português europeu: https://aclanthology.org/L08-1513/
- C-ORAL-ROM_EXM / CLARIN (MIT, 300.000 palavras): https://www.clarin.eu/resource-families/c-oral-rom-exm
- C-ORAL-BRASIL I / CABank: https://talkbank.org/ca/access/C-ORAL-BRASIL.html
- TalkBank — regra CC BY-NC-SA 4.0 e proibição de incorporação em LLMs comerciais: https://talkbank.org/0share/rules.html
- SpeechDataAI — dataset card, consentimento, volume e preço: https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech

## Triagem adicional de fontes localizadas em 23/12/2026

A busca de fontes em português encontrou mais candidatos, mas nenhum deles substitui o OASST como diálogo humano PT-BR autorizado para SFT.

| Fonte | Evidência pública | Decisão |
|---|---|---|
| rishiraj/portuguesechat | 10.000 linhas em português; licença CC BY-NC 4.0; o README declara que deriva de tradução do no_robots. | **Excluir.** A restrição NC conflita com o uso comercial pretendido e a tradução não é diálogo originalmente escrito em PT-BR. |
| amalia-llm/SAUDADE-SFT | 292.338 diálogos multi-turn, Apache-2.0, mas o cartão descreve o conjunto como sintético, baseado em fatos extraídos de Wikipedia, em português europeu. | **Excluir do corpus humano.** Não deve entrar no treino sob a regra de dados humanos originais. |
| lucianfialho/atos-de-fala-ptbr-dataset | 5.086 exemplos, CC BY 4.0, 13 categorias de atos de fala. A descrição pública afirma que a v1 foi gerada e anotada por pipeline com LLM e adjudicação automática. | **Excluir do treino humano.** É explicitamente sintético; uma futura versão gold humana exigirá auditoria separada. |
| jjuliar/plndataset (LARI) | 464 trios QA, CC BY 4.0. O cartão informa que perguntas/respostas foram geradas por Sabiá-7B e depois avaliadas por especialistas, usando parágrafos extraídos de livro de PLN. | **Não usar como diálogo SFT humano.** Revisão humana de respostas geradas não transforma sua autoria em humana; direitos do livro-fonte também exigem análise. |
| semfence/ptbr-sentences | 10.675 sentenças, CC BY 4.0, mas a tabela individual mistura linhas de Common Voice CC0, Qwen3-8B e templates. | **Não importar o pacote completo.** Somente linhas com origem e licença CC0 confirmadas poderiam ser avaliadas como texto linguístico de pré-treino, após deduplicação com Common Voice e revisão de privacidade; não são diálogos. |
| SpeechDataAI — Brazilian Portuguese Conversational Speech | Cartão declara conversas espontâneas PT-BR, transcrições verificadas por humanos, 200 falantes e licença comercial voltada a ASR/TTS/voice AI; os arquivos não estão no Hugging Face e o acesso depende de proposta/contrato. | **Manter como candidata comercial.** Antes de adquirir/importar, obter confirmação contratual de que a licença cobre transcrições em texto, SFT de LLM generativo, uso comercial e distribuição de checkpoints derivados. Nenhum arquivo foi adquirido. |

### Efeito no pipeline atual

A última importação OASST (run `51280749502`) identificou 55 autores de respostas assistant e 10 componentes conectados; o maior contém 386 das 408 árvores elegíveis e 400 das 411 conversas. O split conservador produziu apenas 2 exemplos de validação e 1 de teste. O workflow bloqueia explicitamente essa divisão, exigindo no mínimo 26 exemplos em cada holdout. Nenhum arquivo SFT ou holdout foi escrito.

Uma preparação anterior, ainda sem o novo bloqueio de tamanho de holdout, contabilizou 516 exemplos de entrada e 105 respostas chosen novas provenientes de preferência humana. Esse número não demonstra suficiência: as famílias independentes são muito desbalanceadas e os holdouts são pequenos. A meta do preflight permanece 500 conversas de treino, 500.000 tokens-alvo assistant, cinco categorias, duas fontes permitidas e holdouts independentes com volume mínimo.

O próximo aumento precisa vir de novos autores humanos independentes — contribuições originais com consentimento dos participantes ou aquisição contratual de um corpus cuja autorização cubra expressamente o uso pretendido — e não de dividir artificialmente as árvores existentes.

## Referências desta triagem

- PortugueseChat: https://huggingface.co/datasets/rishiraj/portuguesechat
- SAUDADE-SFT: https://huggingface.co/datasets/amalia-llm/SAUDADE-SFT
- Atos de Fala PT-BR: https://huggingface.co/datasets/lucianfialho/atos-de-fala-ptbr-dataset
- LARI: https://huggingface.co/datasets/jjuliar/plndataset
- SemFence PT-BR Sentences: https://huggingface.co/datasets/semfence/ptbr-sentences
- SpeechDataAI: https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
