# Estado atual verificado da BACH AI

Atualizado em 14/12/2026. Este arquivo é a referência curta para o estado do cérebro e da biblioteca; os planos detalhados devem apontar para cá.

## Núcleo próprio

- O modelo-base é um Transformer decoder-only com Byte-Level BPE, treinado do zero em PyTorch.
- O manifesto em `artifacts/bach-core/manifest.json` registra 957.184 parâmetros e uma divisão de 15 documentos: 11 para treino, 2 para validação e 2 para teste. A exportação ONNX foi verificada.
- Esse checkpoint-base é pequeno e não foi aprovado como assistente conversacional.
- O runtime principal chama `BACHCognition.respond`; essa camada só permite `LLM.generate` quando há um checkpoint conversacional publicado, manifesto compatível, exportação verificada e revisão humana aprovada.
- `artifacts/bach-chat/status.json` marca o modelo conversacional como não publicado.

## Dados

- `corpus_conversas/conversas.jsonl` é identificado como conteúdo gerado por IA. Seu manifesto bloqueia treinamento, RAG, embeddings e avaliação independente. Não remova esse bloqueio para fazer o treino passar.
- Não usar conteúdo gerado por outra IA como conhecimento da BACH. O próximo SFT depende de conversas humanas, próprias ou autorizadas, revisadas e separadas em treino, validação e teste.
- O corpus do checkpoint-base é pequeno; aumentar o tamanho do código ou dos parâmetros sem dados melhores não resolve essa limitação.

## Biblioteca

- A busca pública usa um índice local híbrido, sem API de inferência. Juros, fórmulas físicas e quiz podem ser acionados em linguagem natural por ferramentas determinísticas locais.
- A recuperação agora soma cobertura entre trechos da mesma fonte e conserva cada trecho separado para citação.
- A biblioteca pessoal descrita em `biblioteca/README.md` é opcional, local e somente para recuperação. Os arquivos e o índice ficam ignorados pelo Git por padrão; não entram no treinamento.
- A avaliação tem 7 consultas de recuperação. O relatório distingue fontes ausentes do índice de falhas de busca; o gate exige pelo menos 80% de cobertura das fontes esperadas e avalia o ranking entre as disponíveis. Isso não prova que a resposta gerada está correta.

## Limites medidos

Imagem, áudio e vídeo ainda oferecem medições básicas sem compreensão semântica completa. O desempenho em aparelho real, a qualidade factual conversacional e a avaliação humana do SFT ainda precisam ser estabelecidos antes de ativar um modelo de chat.
