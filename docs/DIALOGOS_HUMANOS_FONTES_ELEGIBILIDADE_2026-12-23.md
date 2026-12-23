# BACH — triagem de fontes para diálogos humanos PT-BR
**Data:** 2026-12-23  
**Escopo:** localizar conversas originalmente produzidas por pessoas e verificar se a licença permite treinamento comercial do modelo e distribuição do checkpoint.  
**Resultado:** nenhuma fonte nova foi promovida. O conjunto OASST já auditado permanece a única base conversacional elegível nesta revisão.

## Fonte já auditada

### OpenAssistant Conversations (OASST1/OASST2)
O cartão do conjunto descreve conversas human-generated e human-annotated e declara Apache-2.0. A extração PT-BR fixada e auditada no repositório da BACH gerou 411 conversas: 329 para treino, 37 para validação externa e 45 para teste externo. A auditoria anterior registrou 415 respostas de assistente, sete categorias, duas revisões de origem e nenhum duplicado removido. Esses números representam o conjunto já preparado; **não são uma nova coleta** e não demonstram que a meta de 500 conversas/500.000 tokens de assistente foi atingida.

Fontes:
- Cartão OASST1: https://huggingface.co/datasets/OpenAssistant/oasst1
- Relatório de auditoria e splits: workflow BACH audit-only run `50906730541`, artefato `bach-sft-diversity-audit-only` ID `17484300991`.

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
