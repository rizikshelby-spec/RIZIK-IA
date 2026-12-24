# Brief de recrutamento e aquisição de diálogos humanos PT-BR

**Status:** especificação para planejamento. Não foi enviada a participantes, fornecedores ou plataformas. Não autoriza orçamento, compra, pedido de amostras ou coleta.

## 1. Escopo prioritário: coleta textual original

O caminho preferencial é recrutar diretamente pessoas adultas para escrever, em português brasileiro, conversas de texto originais em dois papéis humanos:

- uma pessoa escreve o prompt como user;
- outra pessoa escreve a resposta como assistant, sem geração, sugestão, tradução, revisão ou polimento por IA.

Meta: 30 coortes independentes, cada uma com 60 conversas. Cada coorte terá um autor assistant e três autores user, com 20 diálogos por autor user. Total de planejamento: 30 autores assistant + 90 autores user = 120 participantes adultos. Cada participante fica em uma única coorte e em uma única função.

Cada coorte cobre dez categorias, seis diálogos por categoria. Reservar 24 coortes para treino externo, três para validação e três para teste antes de escrever cartões ou coletar material.

## 2. Perfil dos participantes e variedade

- Participantes adultos (18+), capazes de escrever naturalmente em pt-BR.
- Recrutamento deve buscar variedade real de autores e de usos regionais do português brasileiro, sem inferir identidade por nome ou localização.
- Se a pessoa desejar informar uma variedade regional ampla, a informação deve ser opcional, autodeclarada, agregada e mantida fora do JSONL público.
- Não coletar raça, religião, orientação sexual, saúde, filiação política, documentos, endereço ou outros dados sensíveis para balancear o corpus.
- Não reutilizar participantes entre coortes, nem transformar alguém que escreveu prompts user em autor assistant de outra coorte.

## 3. Entregáveis por conversa

1. Texto JSONL original com mensagens alternadas, começando por user e terminando por assistant.
2. Pseudônimos dos participantes e mapeamento exato de autoria das mensagens.
3. Registro separado de consentimento para tratamento dos dados.
4. Concessão/licença de direitos autorais sobre os textos, em instrumento separado e revisado por profissional jurídico.
5. SHA-256 do conteúdo final e metadados de proveniência.
6. Referências privadas para os comprovantes; nunca anexar identidade, assinatura ou contrato ao repositório público.
7. Quatro revisões independentes concluídas, com decisões e justificativas.

## 4. Questões que precisam ser respondidas antes da contratação de fornecedor

Para SpeechData.ai, a página pública informa que o PT-BR é gravado sob encomenda, com piloto, e preço inicial publicado de US$ 65 por hora de áudio. A mesma página descreve licença comercial para ASR, TTS e voice AI e inclui speech-LLM/audio-understanding fine-tuning entre usos. Isso não demonstra, por si só, autorização explícita para usar transcrições em SFT de um LLM conversacional exclusivamente textual, nem para distribuir checkpoints derivados. O cartão no Hugging Face é uma ficha do dataset e não hospeda o áudio.

Antes de qualquer pedido de amostra ou compra, exigir resposta contratual escrita para todos os itens abaixo:

- O licenciamento inclui expressamente texto transcrito em pré-treinamento e SFT de LLM textual conversacional?
- Inclui operação comercial do modelo textual resultante, adaptação e distribuição de checkpoints derivados?
- Os direitos cobrem todas as transcrições, traduções, metadados e contribuições dos participantes, além do áudio?
- Cada participante assinou autorização separada para esses usos exatos?
- O fornecedor entrega a cadeia de consentimento, a licença, a proveniência por sessão, hashes e política de retirada?
- O contrato permite inspeção de amostra/piloto e rejeição de sessões com PII, conteúdo sintético, cópia ou transcrição não fiel?
- Quais são volume disponível, preço final, limites de uso, retenção, subprocessadores, transferência internacional e obrigações LGPD?

**Não comprar nem pedir amostra agora.** O preço publicado não é orçamento aprovado e a licença pública não prova o escopo textual/checkpoint requerido.

## 5. Alternativas já avaliadas

- **OpenAssistant OASST1/OASST2:** material humano com revisões fixadas e licença Apache-2.0 já documentada para as revisões aprovadas pelo projeto. O lote atual tem 411 caminhos elegíveis, mas os autores formam apenas cinco componentes independentes e o maior componente conecta 273 árvores; não resolve sozinho a diversidade de autoria necessária. Não reimportar nem quebrar árvores para forçar splits.
- **TalkBank/C-ORAL-BRASIL II:** regra padrão CC BY-NC-SA 4.0 e vedação à incorporação em produtos comerciais/LLMs; permanece excluído sem exceção escrita específica.
- **movieDlgPT-BR/Cornell:** permanece em quarentena por direitos upstream dos roteiros não comprovados.
- **Diálogos de terceiros ou exportações privadas:** não aceitar, mesmo quando alguém oferece o arquivo; exigir autorização verificável de todos os autores/titulares.

## 6. Condições financeiras e de governança

O brief não define preços para participantes, fornecedores, revisão ou armazenamento. Antes de qualquer gasto, o proprietário precisa aprovar orçamento, forma de remuneração, número de participantes, termos e responsável pelo tratamento. A remuneração não deve depender de o participante aceitar usos adicionais nem de o revisor aprovar o conteúdo.

## 7. Fontes públicas consultadas

- SpeechData.ai PT-BR: https://www.speechdata.ai/datasets/portuguese-brazil
- SpeechData.ai custom collection: https://www.speechdata.ai/custom-speech-data-collection
- SpeechData.ai pricing: https://www.speechdata.ai/speech-data-pricing
- SpeechDataAI dataset card: https://huggingface.co/datasets/SpeechDataAI/brazilian-portuguese-conversational-speech
- TalkBank usage rules: https://talkbank.org/0share/rules.html
- Lei 13.709/2018 (LGPD), texto compilado: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Guia orientativo LGPD da ANPD: https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_lgpd_final.pdf

Estas fontes orientam a triagem; não substituem leitura do contrato final nem parecer jurídico.
