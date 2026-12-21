## Modo experimental do cérebro próprio

**Regra operacional desde 21/12/2026:** o checkpoint-base pré-treinado não é um modelo de conversa aprovado. A inicialização normal do site não o carrega e `BACHCognition.respond()` não o usa como resposta do chat. A geração experimental exige a opção explícita `allowExperimentalGeneration: true` em testes de desenvolvimento. Saídas repetitivas, numéricas ou dominadas por ruído são descartadas pelo validador de coerência; o roteador pode então continuar com conversa local, memória, RAG e ferramentas. O gate `status.json` continua obrigatório para qualquer modelo conversacional publicado.

**Limitação medida:** o candidato BACHGPT v2 tem 2.215.296 parâmetros, contexto de 220 tokens e foi pré-treinado em 23 documentos (17 no treino). O SFT OASST pt-BR usado neste experimento tinha 131 conversas de treino. O experimento de peso EOS aumentou o encerramento observado, mas ficou em 0/31 casos aprovados no benchmark. Não use esse checkpoint para conversar com usuários nem o descreva como aprovado.

O site pode carregar o checkpoint-base BACHGPT v1 por meio de `artifacts/bach-core/experimental-status.json` quando `enabled=true` e `mode=pretrained-base-experimental`. O runtime confere arquitetura, tokenizer Byte-BPE v1, contexto/vocabulário, número de parâmetros e paridade numérica PyTorch/ONNX antes de permitir inferência no navegador via WASM.

Este modo conecta o Transformer criado do zero ao chat sem APIs de IA externas. Ele é explicitamente **experimental**: o checkpoint-base foi pré-treinado em texto, mas não corresponde a um SFT conversacional aprovado. O benchmark dos candidatos conversacionais permanece reprovado; isso não é alterado por este sinalizador. O chat de produção continua `published=false`, e a quarentena de proveniência do checkpoint histórico continua registrada em `artifacts/bach-core/provenance-review.json`.

# BACH Generative Core — treinamento do zero

Este diretório contém o primeiro treinador de um modelo de linguagem próprio da BACH AI.

## O que é
- Transformer decoder-only causal implementado em PyTorch.
- Tokenização Byte-Level BPE própria: 256 bytes-base e merges aprendidos exclusivamente no conjunto de treino.
- Predição do próximo token BPE (cross-entropy / teacher forcing).
- AdamW, clipping de gradiente e seleção do melhor checkpoint por perda de validação.
- Separação de documentos inteiros em treino, validação e teste independente para reduzir vazamento e medir generalização.

## O que ainda NÃO é
O treinador não produz, sozinho, uma IA comparável a modelos grandes. Um modelo pequeno e treinado com poucos textos aprende padrões limitados. O checkpoint só deve ser integrado ao chat depois de avaliações independentes e de um runtime de inferência compatível.

## Preparar corpus
Coloque arquivos `.txt` autorizados em `corpus/`. Use textos próprios, domínio público ou licenças que permitam explicitamente o uso pretendido. Preserve atribuição/licença e não inclua dados pessoais, conversas privadas, segredos, credenciais ou material sem autorização. São necessários ao menos três documentos para separar validação.

## Treinar
```bash
python -m pip install -r requirements-motor.txt
python motor_generativo.py --data-dir corpus --out-dir artifacts/bach-core --steps 3000
```

O script grava `bach_core.pt`, `tokenizer.json` e `manifest.json`. O modelo é treinado do zero; não baixa nem chama outro modelo de IA.

## Exportar para o navegador

Depois do treino, converta o checkpoint para ONNX:

```bash
python exportar_motor_onnx.py --checkpoint artifacts/bach-core/bach_core.pt --tokenizer artifacts/bach-core/tokenizer.json --out artifacts/bach-core/bach_core.onnx
```

O runtime `bach_runtime.js` carrega `manifest.json`, `tokenizer.json` e `bach_core.onnx`. No Safari/iOS, usa ONNX Runtime Web com WASM/CPU; o runtime não depende de um servidor de inferência. A biblioteca ONNX Runtime Web é infraestrutura de execução, não um modelo de IA. O checkpoint e os pesos continuam sendo da BACH.

O checkpoint-base treinado e exportado já está no repositório. A conversa permanece bloqueada até existir um checkpoint SFT aprovado nos testes de qualidade e pela revisão humana.

## Testes
```bash
python -m pip install -r requirements-motor.txt
python -m unittest scripts/testar_motor_generativo.py
```

## Estado atual e próxima etapa
O runtime de inferência no navegador já existe em `bach_runtime.js`, com ONNX Runtime Web em WASM/CPU, execução em Web Worker, streaming incremental e suporte ao formato KV Cache. O CI do núcleo generativo passou em 13/12/2026, incluindo testes de tokenizer, arquitetura, máscara causal, geração, exportação ONNX e caminho incremental.

O checkpoint-base atual tem 957.184 parâmetros, foi treinado do zero em 15 documentos e tem exportação ONNX verificada; esse modelo pequeno ainda não é um assistente conversacional confiável. O lote presente em `corpus_conversas/conversas.jsonl` foi gerado por IA e está bloqueado para treinamento. Substitua-o por conversas humanas autorizadas, revise-as e só então execute o SFT. O benchmark no iPhone real continua pendente.


## Treinamento conversacional supervisionado

Foi acrescentado um segundo caminho de treinamento, separado do pré-treinamento textual:
- `treinar_conversas.py` lê pares legados `user`/`assistant` ou listas `messages` com vários turnos alternados.
- A separação por conversa, pergunta e famílias de proveniência mantém treino, validação e teste isolados.
- A perda cobre as respostas da BACH; falas do usuário servem apenas como contexto.
- O SFT mede a perda-base e a perda ajustada na validação, acumula gradientes e usa aquecimento/decaimento da taxa de aprendizado.
- O teste fica fora do ajuste de pesos e seu resultado é gravado no manifesto.
- O corpus inicial de IA está bloqueado para treino; consulte `corpus_conversas/README.md` antes de preparar dados autorizados.

O workflow manual `Treinar conversação própria da BACH` valida o corpus, executa os testes, treina o modelo, exporta ONNX e guarda o modelo como artefato do GitHub Actions. Ele não é executado automaticamente sem dados de conversa.

Este caminho treina um Transformer pequeno, do zero, com tokens Byte-Level BPE. Não o confunda com fine-tuning de um grande modelo pré-treinado nem com uma IA de nível ChatGPT. A ativação no chat continua bloqueada até haver corpus suficiente, avaliação qualitativa e integração verificada.


## Evolução Byte-Level BPE

O tokenizador próprio agora usa 256 bytes-base e aprende merges por frequência no corpus de treino. Como qualquer texto UTF-8 é convertido em bytes, acentos, emojis e caracteres fora do corpus continuam codificáveis sem token desconhecido.

Arquivos:
- `tokenizador_bpe.py`: treinamento, codificação, decodificação e serialização do vocabulário/merges.
- `tokenizador_bpe.js`: implementação JavaScript correspondente, usada pelo navegador.
- `motor_generativo.py` e `treinar_conversas.py`: aprendem o BPE apenas com os dados de treino, mantendo validação e teste isolados.
- `exportar_motor_onnx.py`: confere o tamanho do vocabulário e registra o tipo de tokenizer no manifesto.
- `bach_runtime.js`: carrega BPE e mantém suporte de leitura a checkpoints antigos de caracteres.
- `scripts/testar_motor_generativo.py`: testa round-trip UTF-8, português, emojis e igualdade dos IDs gerados em Python e JavaScript.

O tamanho máximo do vocabulário pode ser ajustado com `--vocab-size` (padrão 1024, incluindo os 256 bytes-base). O treinamento pode parar antes desse limite se não houver pares com frequência mínima suficiente. O BPE reduz a quantidade de tokens para sequências frequentes, mas não aumenta sozinho o conhecimento do modelo: isso depende de corpus autorizado, treinamento e avaliação.

O runtime de streaming usa um decodificador UTF-8 incremental para não quebrar acentos e emojis quando um caractere fica dividido entre tokens. No Safari/iOS, a inferência continua em ONNX Runtime Web com WASM/CPU.


## Otimização de desempenho

O exportador ONNX agora oferece o formato `onnx-kv-cache-v1`: o primeiro passe processa o prompt completo e os passes seguintes recebem apenas o token novo, reutilizando as chaves e valores calculados em cada camada. O formato anterior `onnx-dynamic-context-v1` continua aceito pelo runtime. O teste de equivalência incremental compara a saída token a token com o forward completo; o teste ONNX valida também o prefill e o decode com cache.

O runtime mede tempo até o primeiro token, duração total, tempo acumulado de inferência, tokens por segundo e tamanho do contexto. Essas métricas ficam disponíveis pelo método `LLM.performanceStatus()` e pelo callback `onMetrics` de `LLM.generate()`.

O ONNX Runtime usa configuração automática de threads WASM apenas quando `crossOriginIsolated` está ativo; caso contrário, usa uma thread para evitar depender de SharedArrayBuffer indisponível. O modelo roda em Web Worker para preservar a responsividade da interface.

A pesquisa web também foi ajustada para coletar Yahoo BR, Bing e DuckDuckGo em paralelo, retornar assim que houver um conjunto inicial útil ou após um limite de espera, e reduzir a espera por páginas individuais. Isso não substitui uma pesquisa aprofundada quando ela é necessária; apenas evita aguardar indefinidamente um mecanismo lento.

**Limites:** o KV Cache reduz o recálculo de projeções de atenção, mas não elimina o custo de atender aos tokens anteriores nem garante a mesma velocidade em todos os aparelhos. A janela de contexto continua limitada pelo `context` do modelo. O cache só deve ser usado com um artefato treinado e exportado com `onnx-kv-cache-v1`, depois que os testes PyTorch/ONNX Runtime passarem.


## SFT conversacional v2 — EOS, loss e critérios de saída

- O tokenizer Byte-BPE v2 reserva um ID EOS fora dos merges; os arquivos v1 continuam legíveis, mas pesos v1 não podem iniciar um novo SFT.
- O pré-treinamento aprende EOS ao final de cada documento. O SFT aplica loss apenas às falas da BACH e inclui EOS como alvo ao final de cada turno do assistant.
- A geração PyTorch e ONNX termina no EOS; o token especial não é exibido ao usuário.
- A acumulação de gradientes é ponderada pelo total de tokens assistant supervisionados, não pela quantidade de micro-lotes. O manifesto registra tokens supervisionados, loss de validação/teste, melhor época e prévias de geração do split de validação.
- A configuração inicial do candidato é 5 épocas e learning rate de 5e-5, com early stopping. Esses valores são ponto de partida, não garantia de qualidade.
- O benchmark-base é preservado como referência; o gate conversacional é aplicado depois do SFT. O candidato continua não publicado e requer gate automático e revisão humana específica.
- O novo núcleo padrão usa width 192, 4 camadas e 6 heads (aproximadamente 2,2 milhões de parâmetros com o vocabulário padrão). Isso aumenta capacidade, mas ainda não transforma um modelo pequeno em uma IA geral: o pré-treinamento precisa de corpus amplo, diverso e aprovado.
O site pode carregar o checkpoint-base BACHGPT v1 por meio de `artifacts/bach-core/experimental-status.json` quando `enabled=true` e `mode=pretrained-base-experimental`. O runtime confere arquitetura, tokenizer Byte-BPE v1, contexto/vocabulário, número de parâmetros e paridade numérica PyTorch/ONNX antes de permitir inferência no navegador via WASM.

Este modo conecta o Transformer criado do zero ao chat sem APIs de IA externas. Ele é explicitamente **experimental**: o checkpoint-base foi pré-treinado em texto, mas não corresponde a um SFT conversacional aprovado. O benchmark dos candidatos conversacionais permanece reprovado; isso não é alterado por este sinalizador. O chat de produção continua `published=false`, e a quarentena de proveniência do checkpoint histórico continua registrada em `artifacts/bach-core/provenance-review.json`.

# BACH Generative Core — treinamento do zero

Este diretório contém o primeiro treinador de um modelo de linguagem próprio da BACH AI.

## O que é
- Transformer decoder-only causal implementado em PyTorch.
- Tokenização Byte-Level BPE própria: 256 bytes-base e merges aprendidos exclusivamente no conjunto de treino.
- Predição do próximo token BPE (cross-entropy / teacher forcing).
- AdamW, clipping de gradiente e seleção do melhor checkpoint por perda de validação.
- Separação de documentos inteiros em treino, validação e teste independente para reduzir vazamento e medir generalização.

## O que ainda NÃO é
O treinador não produz, sozinho, uma IA comparável a modelos grandes. Um modelo pequeno e treinado com poucos textos aprende padrões limitados. O checkpoint só deve ser integrado ao chat depois de avaliações independentes e de um runtime de inferência compatível.

## Preparar corpus
Coloque arquivos `.txt` autorizados em `corpus/`. Use textos próprios, domínio público ou licenças que permitam explicitamente o uso pretendido. Preserve atribuição/licença e não inclua dados pessoais, conversas privadas, segredos, credenciais ou material sem autorização. São necessários ao menos três documentos para separar validação.

## Treinar
```bash
python -m pip install -r requirements-motor.txt
python motor_generativo.py --data-dir corpus --out-dir artifacts/bach-core --steps 3000
```

O script grava `bach_core.pt`, `tokenizer.json` e `manifest.json`. O modelo é treinado do zero; não baixa nem chama outro modelo de IA.

## Exportar para o navegador

Depois do treino, converta o checkpoint para ONNX:

```bash
python exportar_motor_onnx.py --checkpoint artifacts/bach-core/bach_core.pt --tokenizer artifacts/bach-core/tokenizer.json --out artifacts/bach-core/bach_core.onnx
```

O runtime `bach_runtime.js` carrega `manifest.json`, `tokenizer.json` e `bach_core.onnx`. No Safari/iOS, usa ONNX Runtime Web com WASM/CPU; o runtime não depende de um servidor de inferência. A biblioteca ONNX Runtime Web é infraestrutura de execução, não um modelo de IA. O checkpoint e os pesos continuam sendo da BACH.

O checkpoint-base treinado e exportado já está no repositório. A conversa permanece bloqueada até existir um checkpoint SFT aprovado nos testes de qualidade e pela revisão humana.

## Testes
```bash
python -m pip install -r requirements-motor.txt
python -m unittest scripts/testar_motor_generativo.py
```

## Estado atual e próxima etapa
O runtime de inferência no navegador já existe em `bach_runtime.js`, com ONNX Runtime Web em WASM/CPU, execução em Web Worker, streaming incremental e suporte ao formato KV Cache. O CI do núcleo generativo passou em 13/12/2026, incluindo testes de tokenizer, arquitetura, máscara causal, geração, exportação ONNX e caminho incremental.

O checkpoint-base atual tem 957.184 parâmetros, foi treinado do zero em 15 documentos e tem exportação ONNX verificada; esse modelo pequeno ainda não é um assistente conversacional confiável. O lote presente em `corpus_conversas/conversas.jsonl` foi gerado por IA e está bloqueado para treinamento. Substitua-o por conversas humanas autorizadas, revise-as e só então execute o SFT. O benchmark no iPhone real continua pendente.


## Treinamento conversacional supervisionado

Foi acrescentado um segundo caminho de treinamento, separado do pré-treinamento textual:
- `treinar_conversas.py` lê pares legados `user`/`assistant` ou listas `messages` com vários turnos alternados.
- A separação por conversa, pergunta e famílias de proveniência mantém treino, validação e teste isolados.
- A perda cobre as respostas da BACH; falas do usuário servem apenas como contexto.
- O SFT mede a perda-base e a perda ajustada na validação, acumula gradientes e usa aquecimento/decaimento da taxa de aprendizado.
- O teste fica fora do ajuste de pesos e seu resultado é gravado no manifesto.
- O corpus inicial de IA está bloqueado para treino; consulte `corpus_conversas/README.md` antes de preparar dados autorizados.

O workflow manual `Treinar conversação própria da BACH` valida o corpus, executa os testes, treina o modelo, exporta ONNX e guarda o modelo como artefato do GitHub Actions. Ele não é executado automaticamente sem dados de conversa.

Este caminho treina um Transformer pequeno, do zero, com tokens Byte-Level BPE. Não o confunda com fine-tuning de um grande modelo pré-treinado nem com uma IA de nível ChatGPT. A ativação no chat continua bloqueada até haver corpus suficiente, avaliação qualitativa e integração verificada.


## Evolução Byte-Level BPE

O tokenizador próprio agora usa 256 bytes-base e aprende merges por frequência no corpus de treino. Como qualquer texto UTF-8 é convertido em bytes, acentos, emojis e caracteres fora do corpus continuam codificáveis sem token desconhecido.

Arquivos:
- `tokenizador_bpe.py`: treinamento, codificação, decodificação e serialização do vocabulário/merges.
- `tokenizador_bpe.js`: implementação JavaScript correspondente, usada pelo navegador.
- `motor_generativo.py` e `treinar_conversas.py`: aprendem o BPE apenas com os dados de treino, mantendo validação e teste isolados.
- `exportar_motor_onnx.py`: confere o tamanho do vocabulário e registra o tipo de tokenizer no manifesto.
- `bach_runtime.js`: carrega BPE e mantém suporte de leitura a checkpoints antigos de caracteres.
- `scripts/testar_motor_generativo.py`: testa round-trip UTF-8, português, emojis e igualdade dos IDs gerados em Python e JavaScript.

O tamanho máximo do vocabulário pode ser ajustado com `--vocab-size` (padrão 1024, incluindo os 256 bytes-base). O treinamento pode parar antes desse limite se não houver pares com frequência mínima suficiente. O BPE reduz a quantidade de tokens para sequências frequentes, mas não aumenta sozinho o conhecimento do modelo: isso depende de corpus autorizado, treinamento e avaliação.

O runtime de streaming usa um decodificador UTF-8 incremental para não quebrar acentos e emojis quando um caractere fica dividido entre tokens. No Safari/iOS, a inferência continua em ONNX Runtime Web com WASM/CPU.


## Otimização de desempenho

O exportador ONNX agora oferece o formato `onnx-kv-cache-v1`: o primeiro passe processa o prompt completo e os passes seguintes recebem apenas o token novo, reutilizando as chaves e valores calculados em cada camada. O formato anterior `onnx-dynamic-context-v1` continua aceito pelo runtime. O teste de equivalência incremental compara a saída token a token com o forward completo; o teste ONNX valida também o prefill e o decode com cache.

O runtime mede tempo até o primeiro token, duração total, tempo acumulado de inferência, tokens por segundo e tamanho do contexto. Essas métricas ficam disponíveis pelo método `LLM.performanceStatus()` e pelo callback `onMetrics` de `LLM.generate()`.

O ONNX Runtime usa configuração automática de threads WASM apenas quando `crossOriginIsolated` está ativo; caso contrário, usa uma thread para evitar depender de SharedArrayBuffer indisponível. O modelo roda em Web Worker para preservar a responsividade da interface.

A pesquisa web também foi ajustada para coletar Yahoo BR, Bing e DuckDuckGo em paralelo, retornar assim que houver um conjunto inicial útil ou após um limite de espera, e reduzir a espera por páginas individuais. Isso não substitui uma pesquisa aprofundada quando ela é necessária; apenas evita aguardar indefinidamente um mecanismo lento.

**Limites:** o KV Cache reduz o recálculo de projeções de atenção, mas não elimina o custo de atender aos tokens anteriores nem garante a mesma velocidade em todos os aparelhos. A janela de contexto continua limitada pelo `context` do modelo. O cache só deve ser usado com um artefato treinado e exportado com `onnx-kv-cache-v1`, depois que os testes PyTorch/ONNX Runtime passarem.


## SFT conversacional v2 — EOS, loss e critérios de saída

- O tokenizer Byte-BPE v2 reserva um ID EOS fora dos merges; os arquivos v1 continuam legíveis, mas pesos v1 não podem iniciar um novo SFT.
- O pré-treinamento aprende EOS ao final de cada documento. O SFT aplica loss apenas às falas da BACH e inclui EOS como alvo ao final de cada turno do assistant.
- A geração PyTorch e ONNX termina no EOS; o token especial não é exibido ao usuário.
- A acumulação de gradientes é ponderada pelo total de tokens assistant supervisionados, não pela quantidade de micro-lotes. O manifesto registra tokens supervisionados, loss de validação/teste, melhor época e prévias de geração do split de validação.
- A configuração inicial do candidato é 5 épocas e learning rate de 5e-5, com early stopping. Esses valores são ponto de partida, não garantia de qualidade.
- O benchmark-base é preservado como referência; o gate conversacional é aplicado depois do SFT. O candidato continua não publicado e requer gate automático e revisão humana específica.
- O novo núcleo padrão usa width 192, 4 camadas e 6 heads (aproximadamente 2,2 milhões de parâmetros com o vocabulário padrão). Isso aumenta capacidade, mas ainda não transforma um modelo pequeno em uma IA geral: o pré-treinamento precisa de corpus amplo, diverso e aprovado.
