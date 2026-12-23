# Requisitos contratuais para diálogos humanos usados pela BACH AI

**Data:** 23/12/2026  
**Estado:** minuta de diligência; não é contrato assinado, autorização concedida ou parecer jurídico.  
**Finalidade:** obter conversas humanas/transcrições em português brasileiro que possam ser usadas no treinamento e na avaliação do modelo textual próprio da BACH AI.

## 1. Por que a licença pública atual não basta

A página comercial da SpeechData.ai descreve conversas espontâneas entre duas pessoas nativas de português brasileiro, áudio em canais separados, transcrição humana sob encomenda e consentimento comercial assinado por cada participante. Entretanto, a licença publicada lista usos de ASR, TTS e outros modelos de voz; a página também cita Speech LLM/audio-understanding fine-tuning. Isso não autoriza expressamente, por si só, treinamento de um Transformer gerador de texto apenas com transcrições, nem distribuição dos pesos derivados.

A página atual informa que não há conjunto pt-BR em estoque: a coleta é sob encomenda e começa com piloto. Preço inicial divulgado: US$ 65 por hora de áudio, sujeito a proposta, mix de falantes e transcrição.

Fontes do fornecedor:
- Dataset pt-BR: https://www.speechdata.ai/datasets/portuguese-brazil
- Solicitação de proposta por escrito: https://www.speechdata.ai/contact?dataset=portuguese-brazil&from=%2Fdatasets%2Fportuguese-brazil&request=quote
- Guia de compra: https://www.speechdata.ai/guides/how-to-buy-speech-data
- Modelo de RFP: https://www.speechdata.ai/guides/speech-data-rfp-template

## 2. Escopo obrigatório a confirmar por escrito

A proposta e o contrato devem nomear expressamente a BACH AI e cobrir, no mínimo:

1. **Modelo textual:** licença para usar as transcrições humanas na criação, treinamento, continuação de pré-treino, fine-tuning supervisionado (SFT), avaliação e melhoria de um modelo de linguagem generativo textual, autoregressivo, decoder-only Transformer. Não aceitar linguagem restrita a ASR, TTS, síntese de voz, diarização, voice agents ou modelos de áudio.
2. **Somente texto ou texto + áudio:** declarar separadamente quais direitos cobrem as transcrições textuais e quais cobrem os arquivos de áudio. A BACH não precisa receber direito de clonagem de voz; não inferir consentimento para síntese/replicação de voz a partir de consentimento para transcrição.
3. **Uso comercial:** direito de operar a BACH e oferecer inferência a usuários, clientes e organizações, em produtos gratuitos ou pagos.
4. **Pesos derivados:** autorização expressa para manter, exportar, converter, quantizar, ajustar e distribuir os pesos/checkpoints resultantes, inclusive formatos ONNX e derivados fine-tuned, quantized ou distilados, além de hospedar o modelo e permitir acesso por clientes. Definir com precisão o que é distribuição do modelo e o que continua proibido quanto à redistribuição do corpus bruto.
5. **Prazo, território e sublicença:** direitos suficientemente amplos, mundiais e duradouros para manter e comercializar versões do modelo já treinadas; sublicença limitada aos prestadores de infraestrutura, nuvem, avaliação e distribuição do produto, conforme necessário. Explicitar se a licença é transferível em caso de reorganização ou venda do produto.
6. **Consentimento de cada participante:** cópia do formulário que cada pessoa assinará antes da gravação, incluindo transcrição, processamento, treinamento de LLM textual, uso comercial do modelo resultante e distribuição/implantação dos pesos derivados. A redação deve corresponder à licença do fornecedor, sem promessas incompatíveis.
7. **Idade e origem:** todos os participantes adultos; registro de origem, data, método de coleta, idioma/variante, sessão e IDs pseudonimizados por participante. Proibir conteúdo sintético, leitura roteirizada não identificada e gravação sem consentimento.
8. **Privacidade e segurança:** remover nomes, telefones, endereços, identificadores, dados financeiros e demais PII desnecessários; fornecer DPA, medidas de segurança, retenção, exclusão, gestão de solicitações de titulares e procedimento de incidente. Dados de voz devem ser tratados separadamente de transcrições.
9. **Proveniência e garantias:** garantias contratuais de que o fornecedor tem direito de coletar, transcrever, licenciar e conceder cada permissão; mapa de consentimento por sessão; procedimento de contestação, retirada, indenização e remediação. Não presumir que uma declaração comercial substitui os documentos de cada participante.
10. **Reutilização por terceiros:** dizer se o fornecedor pode vender ou reutilizar os mesmos áudios/transcrições para outros clientes, modelos ou concorrentes, e se existe qualquer exclusividade ou limitação.
11. **Qualidade e entrega:** transcrições humanas revisadas, turnos com IDs de falante pseudônimos, timestamps quando disponíveis, separação por sessão, domínio/tópico, região/acento, especificação de ruído/disfluências, métricas de qualidade, taxa de retrabalho e critérios objetivos para rejeitar ou substituir gravações.
12. **Piloto sem treino automático:** permitir que a BACH audite uma amostra/piloto para qualidade e licença; não treinar pesos com amostras ou pilotos antes do aditivo escrito que autorize explicitamente a finalidade textual e os direitos sobre os pesos.

## 3. Regras de aceitação do conjunto

- Preferir conversas espontâneas bilaterais a frases lidas ou monólogos.
- Misturar regiões, sotaques, idades adultas e contextos cotidianos, sem concentrar a base numa única fonte ou roteiro.
- Não usar mensagens privadas de WhatsApp, Discord ou redes sociais sem consentimento de todos os participantes e prova dos direitos do conteúdo.
- Separar treino, validação e teste por falante, sessão, origem e tarefa; não distribuir trechos da mesma conversa entre splits.
- Excluir PII, fala de menores, dados sensíveis desnecessários, material sintético e conversas sem consentimento demonstrável.
- Manter manifesto por arquivo/sessão com SHA-256, origem, direitos, split, data de processamento e cadeia de consentimento.
- Os 31 casos congelados de avaliação independente da BACH nunca serão entregues ao fornecedor nem usados para escrever, calibrar ou revisar exemplos.

## 4. Condição de liberação

O fornecedor só poderá ser marcado como autorizado quando houver:

- contrato/aditivo assinado cobrindo o texto e o modelo textual da BACH;
- consentimentos assinados pelos participantes com escopo coerente;
- documentação de proveniência e privacidade revisada;
- lote piloto aceito em qualidade e diversidade;
- registro por arquivo, hashes e manifesto;
- revisão jurídica humana do contrato final.

Até esses itens estarem concluídos, os dados continuam `permission=false`, fora do SFT/pré-treino e sem integração no corpus.

## 5. Perguntas de diligência que não podem ficar implícitas

1. A licença inclui explicitamente treinamento de LLM generativo **text-only** usando somente transcrições humanas?
2. Autoriza pré-treinamento, SFT, avaliação e iterações subsequentes do modelo?
3. Autoriza distribuição comercial dos pesos derivados, inclusive ONNX, quantizações e fine-tunes?
4. Os participantes dão consentimento informado especificamente para treinamento de modelo textual e para o uso comercial dos pesos resultantes?
5. O fornecedor fornecerá cópias dos formulários, IDs pseudonimizados e evidência de consentimento para cada sessão?
6. A empresa confirma por escrito se o material é gravado sob encomenda, qual volume pode realmente entregar e quando?
7. Que efeito uma retirada de consentimento tem sobre arquivos brutos, transcrições, checkpoints já treinados e produtos implantados?
8. O fornecedor mantém direitos de revenda, reuso ou sublicença dos mesmos dados para terceiros?
9. Quais são os critérios de qualidade, aceitação, substituição, segurança e exclusão?

**Não considerar “commercial use”, “AI training” ou “speech LLM” como resposta suficiente sem a cláusula específica de modelo generativo textual e pesos.**


## 6. Segundo prospecto: ProductLab para pares humanos de SFT

A ProductLab divulga entregas de **demonstrações escritas por especialistas**, em pares prompt–resposta para SFT, e dados de preferência com comparações pareadas e justificativas de avaliadores. Isso é mais diretamente alinhado à necessidade de diálogos e exemplos de instrução textual da BACH do que transcrever somente áudio espontâneo.

A página de qualidade informa que os direitos são definidos por projeto e escritos no contrato, apoiados por acordo assinado por colaborador; publica direitos perpétuos e mundiais de treinamento/avaliação e uso em modelos e produtos comerciais. Também informa que colaboradores podem retirar consentimento, bloqueando licenciamento futuro, e que datasets já licenciados não são afetados. A página **não deixa expresso** o direito de distribuir pesos/checkpoints derivados, inclusive ONNX/quantizados, nem comprova que os pares prompt–resposta serão inteiramente escritos por humanos sem uso de modelos generativos. Esses pontos precisam ser fechados por contrato e amostra.

- SFT / preferência humana: https://productlab.tech/evaluation
- Qualidade, direitos e compliance: https://productlab.tech/quality
- Contato publicado: contact@productlab.tech

### Pedido específico à ProductLab

Solicitar um piloto de pares de conversa/instrução em PT-BR realmente escritos e revisados por humanos, com origem e autoria por item, sem geração por IA, sem tradução automática e sem reaproveitar os 31 casos congelados da avaliação independente. Exigir que o contrato cubra expressamente treinamento e avaliação de LLM textual e distribuição comercial dos pesos/checkpoints derivados. Solicitar amostra sob NDA, acordo do colaborador, DPA, schema real dos metadados, política de retirada, divisão por autor/sessão e preço por volume aprovado.

### Comparação de encaixe

| Provedor | O que pode acrescentar | Lacuna que bloqueia a BACH hoje |
|---|---|---|
| ProductLab | Pares prompt–resposta humanos para SFT e rankings de preferência com justificativas | Não confirmado que todo item é escrito por humano; contrato público não esclarece distribuição dos pesos; volume e preço precisam de proposta |
| SpeechData.ai | Conversas espontâneas de duas pessoas e transcrições humanas para enriquecer linguagem natural falada | Licença pública cobre ASR/TTS/voice AI, não explicitamente LLM textual text-only e pesos; coleta pt-BR é sob encomenda |

Nenhum fornecedor está aprovado ou contratado. O ProductLab parece mais adequado para novos exemplos SFT textuais; SpeechData.ai pode complementar fala espontânea após a licença de transcrições e pesos ser expressamente ajustada.
