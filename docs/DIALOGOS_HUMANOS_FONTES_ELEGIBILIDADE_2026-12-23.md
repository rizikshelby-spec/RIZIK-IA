# BACH — triagem de fontes para diálogos humanos PT-BR
**Data da atualização:** 23/12/2026  
**Resultado:** nenhuma fonte conversacional nova foi promovida; OASST continua sendo a única base conversacional elegível para as revisões exatas registradas no manifesto.

## Fonte já auditada

### OpenAssistant Conversations (OASST1/OASST2)

O arquivo fixado e recebido contém 411 conversas/caminhos das revisões OASST1 e OASST2. Os manifests registram Apache-2.0 e permissões para as revisões exatas; isso não é parecer jurídico independente e não se estende a outras revisões ou datasets.

Reauditoria com a semente atual `20261223`:
- split externo: 333 treino, 39 validação e 39 teste;
- split interno aplicado ao treino externo: 266 treino, 33 validação e 34 teste;
- 152.176 tokens-alvo assistant no treino interno;
- sete categorias e duas fontes;
- zero colisões exatas com os 31 prompts congelados;
- déficit até os mínimos internos: 234 conversas e 347.824 tokens assistant.

Uma medição anterior com semente `20261221` registrava 329/37/45 e 263/31/35; esses números são históricos e não devem ser misturados com a reauditoria atual. Os 31 casos congelados só foram comparados para verificar colisões exatas; não foram incorporados ao treino, RAG ou geração de exemplos.

OASST é material pré-existente, não nova coleta. Nenhuma conversa humana original nova foi recebida ou aprovada nesta etapa.

Fonte:
- Cartão OASST1: https://huggingface.co/datasets/OpenAssistant/oasst1
- Artefato BACH recebido: run `50837345500`, artifact `17454505434`; ZIP SHA-256 `ebff93c186ecef100c8f5f9f6d7caf9a413d3cc39962a836f5638f4900565d0d`.

## Novas fontes examinadas

| Fonte | Conteúdo/licença observados | Decisão BACH |
|---|---|---|
| C-ORAL-BRASIL II / TalkBank | Conversas espontâneas PT-BR. As regras TalkBank indicam CC BY-NC-SA 4.0 salvo indicação específica e proíbem incorporação em produtos comerciais, incluindo LLMs. A autorização de publicação de gravações específicas não substitui licença para treino comercial. | **Excluir** do treino comercial/LLM. |
| ASR-BPCSC | Conversas PT-BR transcritas; licença CC BY-NC-ND 4.0. | **Excluir**; restrições NC e ND incompatíveis com a finalidade. |
| Certas Palavras | Diálogos espontâneos de rádio; licença CC BY-NC 4.0. | **Excluir** do treino comercial. |
| DEBISS | Debates com transcrições manuais; acesso restrito e condições publicadas orientadas a pesquisa/não comercial. | **Excluir** sem contrato compatível com treino comercial e distribuição de checkpoints. |
| VisDial-PT-Brazilian | Perguntas/respostas em português produzidas por tradução sistemática de outro conjunto. | **Excluir desta trilha**; não são diálogos originalmente escritos em PT-BR por participantes. |
| SpeechDataAI — Brazilian Portuguese Conversational Speech | Cartão comercial declara conversas espontâneas, transcrições verificadas e licença `speechdata-commercial`; os usos anunciados incluem ASR/TTS/voice AI. | **Candidata contratual, não aprovada.** Exigir contrato assinado que cubra LLM textual/generativo, uso comercial, distribuição de checkpoints, direitos das transcrições, consentimentos, PII e metadados. |
| Pirá 2.0 | Q&A em português com respostas avaliadas por humanos; pacote declara CC BY 4.0, mas usa textos-base Scopus/ONU e não fornece autoria individual estável. Não é conversa multi-turn. | **Quarentena.** Confirmar direitos dos campos Q&A, proveniência, atribuição e independência dos textos-base. Não contar como diálogo SFT. |
| Common Voice PT-BR | Sentenças lidas/validadas por votos, não diálogos espontâneos. | **Não contar como conversa.** Pode ser suplemento linguístico separado após recebimento do arquivo oficial e revisão humana. |

## Regras para nova coleta humana

Cada conversa nova precisa cumprir, antes de ser aceita:

1. Consentimento individual, verificável e associado a identificadores pseudônimos estáveis de todos os participantes.
2. Autorização explícita para transcrição, armazenamento, edição, treinamento de modelos generativos, uso comercial e distribuição de checkpoints derivados.
3. Revisão humana independente de direitos, privacidade, qualidade linguística e anonimização.
4. Remoção de identificadores pessoais e dados sensíveis, incluindo menções incidentais.
5. Hash do original e da versão tratada, proveniência, data, licença, versão do termo de consentimento e registro de revogação.
6. Separação de famílias por participante pseudônimo, origem, tarefa e estrutura antes de dividir treino/validação/teste.
7. Exclusão de conteúdo sintético, traduções automáticas, conteúdo gerado por IA, diálogos copiados de redes sociais e qualquer referência aos 31 casos congelados.

Trabalho pessoa-pessoa não vira automaticamente par user/assistant. Só respostas humanas efetivamente escritas para o papel assistant podem ser candidatas a SFT. Conteúdo obtido de redes sociais, mesmo acessível publicamente, não é aceito sem direitos e consentimentos adequados.

## Critério para reabrir o preflight de SFT

- Manter o conjunto OASST existente com hashes e splits fixados.
- Receber novas conversas somente após conferir consentimentos e direitos individualmente.
- Atingir pelo menos 500 conversas e 500.000 tokens assistant no split interno, sem contar Common Voice, Pirá ou material sintético como conversas multi-turn.
- Passar auditoria de duplicatas, famílias, autoria, PII, diversidade de tarefas e disjunção entre splits.
- Manter os 31 casos congelados fora de treino, geração de exemplos, RAG e desenvolvimento; usar apenas na avaliação independente posterior.

**Estado:** fontes conversacionais novas aprovadas = 0; conversas humanas novas coletadas = 0; OASST existente = 411 conversas; treino interno atual = 266 conversas e 152.176 tokens assistant; SFT e alterações de checkpoint = não iniciados.

## Fontes

- OASST1: https://huggingface.co/datasets/OpenAssistant/oasst1
- TalkBank — regras: https://talkbank.org/0share/rules.html
- C-ORAL-BRASIL II: https://talkbank.org/ca/access/C-ORAL-BRASIL-II.html
- ASR-BPCSC: https://magichub.com/datasets/brazilian-portuguese-conversational-speech-corpus/
- Certas Palavras: https://github.com/GustavoEvangelistaAraujo/CertasPalavras
- DEBISS: https://zenodo.org/records/20029425 ; https://github.com/AINDA-Project-UFCG/DEBISS
- VisDial-PT: https://github.com/IMScience-PPGINF-PucMinas/visdial-pt-brazilian
- SpeechDataAI: https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
- Pirá: https://huggingface.co/datasets/paulopirozelli/pira
- Common Voice: https://commonvoice.mozilla.org/
