# Estado atual verificado da BACH AI

Atualizado em 21/12/2026 após o pré-treino Gutenberg v2 e o experimento SFT pareado EOS. O histórico técnico detalhado está em `docs/BACH_SFT_ROOT_CAUSE_AND_REPAIRED_PIPELINE_2026-12-21.md`.

## Núcleo próprio

- A BACH usa um Transformer decoder-only próprio, Byte-Level BPE v2, treinado do zero em PyTorch e exportado para ONNX Runtime Web/WASM.
- A nova base isolada da execução 50875349309 tem 2.215.296 parâmetros, vocabulário 2.048, contexto 220 e 12 obras Gutenberg autorizadas item a item (10 treino, 1 validação, 1 teste).
- A exportação ONNX e a equivalência numérica PyTorch/ONNX Runtime, incluindo KV-cache incremental, passaram.
- O texto do split de treino totaliza 3.462.230 bytes. Isso é muito pouco para 2,2 milhões de parâmetros; a geração do modelo-base continua incoerente. Prioridade: expandir dados de português autorizados, diversos e de origem verificada, não repetir passos sobre os mesmos poucos textos.
- O núcleo base pode ser carregado apenas no modo experimental. A geração experimental não deve ser confundida com o cérebro conversacional aprovado.

## SFT conversacional

- O pacote OASST PT-BR aprovado para este experimento contém 411 caminhos/1.038 mensagens elegíveis. A divisão externa preservou 329 treino, 37 validação e 45 teste; o SFT subdividiu os 329 de treino em 263 treino, 31 validação e 35 teste.
- A execução 50879206559 treinou, exportou e avaliou dois candidatos, mas falhou somente no empacotamento por falta de NOTICE/LICENSE. A correção de empacotamento foi validada pela execução 50885333622, concluída com sucesso; o artefato pareado ID 17474672248 guarda ambos os checkpoints, os ONNX, os relatórios, as prévias e os avisos/licenças.
- Ambos os benchmarks reprovaram:
  - EOS 1.0: loss val/test 4,75417/4,72805; 3/31 encerraram com EOS; 7/83 verificações; 0/31 casos aprovados.
  - EOS 4.0: loss val/test 4,75597/4,73131; 14/31 encerraram com EOS; 6/83 verificações; 0/31 casos aprovados.
- Inspeção direta das prévias de validação confirma geração incoerente e repetitiva nos dois candidatos. EOS 4.0 aumenta a frequência de parada, mas não corrige respostas; em algumas prévias há resposta vazia. Nenhum dos candidatos é aprovado.
- Nenhum deles foi publicado nem ativado. O SFT v2 está tecnicamente reproduzível, mas o cérebro conversacional continua reprovado.

## Publicação e segurança

- `artifacts/bach-chat/status.json` permanece `published=false`.
- `avaliacao/aprovacao.json` permanece `approved=false`; ainda não existe hash ONNX aprovado.
- Não promover modelo por conclusão do workflow, redução da loss ou equivalência ONNX. Exigir gate conversacional aprovado, teste independente, inspeção humana de respostas/previews e revisão técnica do hash ONNX exato.

## Expansão de dados

- Separar rigorosamente três trilhas: pré-treino de textos longos e diversos; SFT com diálogos humanos autorizados; RAG para fatos atuais/citáveis.
- SciELO pode fornecer artigos CC-BY/CC0, mas é obrigatório conferir a licença de cada artigo no XML/PDF; periódicos anteriores a 2015 podem manter licenças diferentes.
- BNDigital pode fornecer obras em domínio público ou com autorização, por item; conferir edição, tradução, titular e materiais de terceiros, e preservar a atribuição da Fundação Biblioteca Nacional.
- Common Voice é CC0 para datasets de idioma, mas suas sentenças curtas servem como suplemento linguístico e não como diálogos. Respeitar o Mozilla Data Collective e excluir áudio/IDs de falantes.
- Carolina 2.0.1: o primeiro shard da taxonomia pub produziu 15 documentos Public-Domain-Candidate a partir de 26 registros, mas 0 estão aprovados; 7 foram rejeitados por possível PII e 4 por tamanho. Manifesto permanece training_permission=false e commercial_use_allowed=false; amostras exibem problemas de OCR. Revisão de direitos e qualidade item a item é obrigatória.
- Project Gutenberg adicional: quatro obras (O Cortiço, O Atheneu, A fallencia, Innocencia) foram importadas com 1.616.679 caracteres para revisão, com 49 marcadores de figura removidos. Artefato 17476275142. Todos os quatro registros permanecem com treino/comercial/distribuição/legal_reviewed=false; importação não alterou corpus ativo ou checkpoints. Revisão de epígrafes, paratextos, edição, direitos e qualidade é obrigatória.
- Não importar o Corpus Carolina inteiro: os documentos têm licenças variadas e o cabeçalho do corpus tem CC BY-NC-SA. Filtrar somente por licença individual e revisar obrigações antes de qualquer uso.
- Manter validação e teste por obra, árvore, autoria e origem, fora de qualquer treino.

## Biblioteca e ferramentas

- A interface principal usa `BACHCognition.respond`, com roteadores locais, memória, RAG e ferramentas. Nenhum serviço externo de inferência deve substituir o modelo próprio.
- Pesquisa web e recuperação de referência são capacidades separadas do pré-treino; fatos atuais precisam vir de fontes atualizadas e citáveis.
- Imagem, áudio e vídeo permanecem capacidades separadas e não são prova de qualidade conversacional do Transformer.
