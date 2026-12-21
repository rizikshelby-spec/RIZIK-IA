# Auditoria do caminho generativo completo — BACH AI
Data: 2026-12-21
Repositório: rizikshelby-spec/RIZIK-IA

## Objetivo
Auditar o caminho inteiro entre o texto digitado no chat e o texto produzido pelo modelo próprio, identificando falhas concretas antes de qualquer novo treinamento.

## Componentes verificados

### 1. Tokenização (Byte-BPE v2)
- Implementado em `tokenizador_bpe.py` / `tokenizador_bpe.js`.
- 256 bytes-base + merges aprendidos só no treino.
- EOS reservado fora dos merges.
- Round-trip UTF-8, português e emojis testados.
- **Status:** funcional.

### 2. Modelo (BACHGPT decoder-only)
- Arquitetura em `motor_generativo.py`: CausalBlock com atenção causal, KV cache, weight tying.
- Pré-treino Gutenberg v2: 2.215.296 parâmetros, contexto 220, vocab 2048.
- Exportação ONNX `onnx-kv-cache-v1` + paridade numérica PyTorch/ONNX Runtime aprovada.
- **Status:** arquitetura e exportação corretas.

### 3. Geração (PyTorch e ONNX)
- `model.generate` e `bach_runtime.js` usam KV cache, top-k/temperature, penalidade de repetição, parada em EOS.
- Decodificação incremental UTF-8 no runtime do navegador.
- **Status:** motor gera tokens. Saídas observadas são incoerentes (repetições, sequências sem sentido).

### 4. SFT conversacional
- `treinar_conversas.py`: loss apenas nos tokens do assistant + EOS; splits por pergunta/família; proveniência obrigatória.
- Dois experimentos (EOS weight 1.0 e 4.0): 0/31 casos aprovados.
- Prévias de validação confirmam geração ilegível.
- **Status:** pipeline técnico reproduzível; qualidade conversacional insuficiente.

### 5. Integração com o chat
- `BACHCognition` só chama geração após gate de status publicado + manifesto SFT + aprovação humana.
- `artifacts/bach-chat/status.json` permanece `published=false`.
- Modo experimental isolado e explicitamente não-aprovado.
- **Status:** gates corretos; não há confusão entre experimental e aprovado.

## Limitante dominante medido
- Treino: 3.462.230 bytes → 1.080.113 tokens BPE (0,487 tokens/parâmetro).
- Referência diagnóstica de 20 tokens/parâmetro: ~44,3 M tokens (corpus atual ≈ 2,4 %).
- SFT supervisionado: ~141 k tokens de resposta.
- Mais passos ou peso EOS maior não compensam a falta de dados linguísticos diversos e autorizados.

## Próximo passo recomendado (sem treinar ainda)
1. Expandir corpus de pré-treino com fontes autorizadas item a item (Gutenberg adicional revisado, SciELO CC-BY, BNDigital, etc.), mantendo quarentena até revisão.
2. Ampliar diálogos humanos autorizados para SFT, separados do pré-treino.
3. Manter holdouts por obra/família fora de qualquer treino.
4. Só após volume significativamente maior: treinar candidato isolado, reexportar ONNX, reavaliar os 31 casos + inspeção humana das prévias.

## Regras mantidas
- Nenhum checkpoint atual é promovido.
- `published=false` e `approved=false` permanecem.
- Dados sintéticos ou de proveniência não autorizada continuam bloqueados.

## Correções de implementação após revisão do diagnóstico — 2026-12-21

Uma revisão direta dos arquivos encontrou duas divergências que não estavam descritas no diagnóstico inicial:

1. **Penalidade de repetição inconsistente entre runtimes.** O runtime JavaScript aplicava penalidade 1,12 nos tokens recentemente gerados; BACHGPT.generate() em PyTorch não aplicava nenhuma. A geração PyTorch agora usa o mesmo padrão: considera somente tokens produzidos na resposta (não o prompt), janela padrão de 64 tokens, penalidade limitada entre 1 e 2 e tratamento de logits positivos/negativos igual ao runtime do navegador.
2. **Auditoria incorreta quando o prompt excedia o contexto.** O script cortava a entrada em context, mas usava o comprimento original do prompt para separar a saída. Agora calcula prompt_tokens_used após truncamento, separa a saída pelo prefixo efetivamente utilizado e valida a correspondência entre vocabulário, EOS e configuração do checkpoint. Também adiciona a raiz do repositório ao sys.path, permitindo executar o comando documentado diretamente.

O teste de regressão confirma a diferença esperada entre geração com e sem penalidade e executa o auditor pelo mesmo caminho documentado, usando um prompt maior que o contexto. O workflow de pré-treino também compila o auditor antes de qualquer execução.

**Limite desta correção:** a penalidade diminui repetições locais de tokens e melhora a consistência entre PyTorch e navegador; ela não ensina gramática, semântica, fatos ou coerência a pesos insuficientemente treinados. Os checkpoints SFT reprovados continuam bloqueados, e o corpus de pré-treino permanece insuficiente. Não foi iniciado treinamento nem alterado qualquer gate de publicação.

## Segunda rodada de correções — motor e expansão controlada do pré-treino

### Geração PyTorch alinhada ao runtime do navegador

- O caminho ONNX/JavaScript já aplicava penalidade de repetição 1,12 sobre a janela recente de tokens gerados; a geração PyTorch não aplicava. Agora ambos usam a mesma regra: tokens gerados na resposta, sem penalizar o prompt, janela padrão 64, fator limitado e ajuste coerente para logits positivos/negativos.
- O auditor agora adiciona a raiz do repositório ao caminho de importação, confere configuração/vocabulário/EOS e separa os tokens novos a partir do comprimento do prompt efetivamente utilizado após truncamento pelo contexto.
- Testes de regressão exercitam o comportamento da penalidade e a auditoria de um prompt maior que o contexto. O workflow Validar BACH Generative Core concluiu em sucesso na execução 50892439855 (25 etapas concluídas).

### Proteção contra repetir pré-treino com dados insuficientes

- motor_generativo.py agora aceita --min-train-tokens-per-parameter e valida o número exato de tokens BPE únicos de treino dividido pelo total real de parâmetros antes de criar o otimizador.
- O workflow Gutenberg passa a exigir pelo menos 20 tokens/parâmetro como piso operacional para esse pipeline. É uma referência diagnóstica configurada para impedir novas rodadas sobre o corpus atual; não é uma lei universal, não garante qualidade e não promove checkpoint.
- Com a base atual (1.080.113 tokens / 2.215.296 parâmetros), a execução seria bloqueada antes do primeiro passo. A meta numérica para esse modelo é 44.305.920 tokens de treino, sem contar validação/teste.

### Importador Gutenberg expansível com revisão por obra

- O importador não exige mais exatamente 12 obras nem um split fixo 10/1/1. Exige no mínimo 3 obras de treino, 1 de validação e 1 de teste; a lista de holdouts precisa corresponder exatamente aos splits declarados.
- O manifesto e o rights_registry.tsv precisam conter exatamente os mesmos IDs. Cada item ainda precisa ter obra e edição verificadas, licença Public-Domain, decisão approve, permissões explícitas de treino, uso comercial e distribuição do checkpoint, evidência de licença, responsável e data de revisão ISO, nota de direitos e atribuição.
- O workflow compara dinamicamente os splits preparados com os splits do manifesto, sem fixar o total de livros.
- Isso abre o caminho técnico para incorporar novos livros somente depois de revisão individual. Não muda nenhuma permissão nos oito livros adicionais em quarentena, nem no Corpus Carolina ou Dataseek. Nenhum deles foi adicionado ao treino.

### Limite atual

O motor e os fluxos de preparação estão mais consistentes, mas as correções de inferência não transformam os pesos atuais em um modelo conversacional. Os dois SFTs permanecem reprovados, published=false e approved=false; nenhum checkpoint foi alterado ou promovido. O próximo treinamento só pode ser considerado depois de aumentar o corpus autorizado, atingir o piso de escala, preservar holdouts e passar novamente nos testes conversacionais independentes.

## Validação da expansão controlada

A preparação agora aceita lotes variáveis, mantém o manifesto e o rights registry em correspondência exata, verifica holdouts e usa commit completo fixado no HARUNEXA. Novas obras de treino precisam ter registro individual aprovado; não há importação automática de candidatos em quarentena.

A execução 50893380849 passou nos 25 passos do workflow de núcleo generativo após incluir os testes do auditor, penalidade de repetição, gate de escala e importador expansível. A validação geral 50893380986 também concluiu com sucesso. Nenhum treino foi iniciado por essas validações; nenhum checkpoint ou gate de publicação foi alterado.
