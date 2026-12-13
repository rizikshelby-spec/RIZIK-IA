# Plano de percepção local: áudio e visão da BACH

## Princípio arquitetural

BACHGPT continua sendo o único cérebro conversacional e responsável pela resposta. Modelos auxiliares especializados podem converter áudio em texto ou imagem em representações/descrições, mas não assumem a conversa, não substituem BACHGPT e não enviam dados para APIs externas. A saída dos módulos perceptivos entra como evidência identificada e limitada no prompt da BACH.

## Áudio — transcrição local

### Candidato técnico
- whisper.cpp com compilação WebAssembly (WASM) dentro de Web Worker.
- O exemplo oficial whisper.wasm processa o áudio no próprio navegador, sem enviar o arquivo para servidor. A documentação descreve suporte a arquivos e microfone, limite de 120 segundos e modelos até small; o desempenho depende do dispositivo.
- Começar com tiny/base quantizado, medindo tamanho real, memória, tempo de carregamento e fator de tempo real em iPhone Safari.
- Entrada: arquivo de áudio anexado ou gravação já capturada pela interface.
- Saída: texto transcrito + idioma estimado + duração + aviso de baixa confiança quando aplicável. A transcrição deve ser editável pelo usuário antes de enviar à BACH.

### Avaliações independentes
- WER (Word Error Rate) e CER (Character Error Rate) em conjunto de áudio PT-BR licenciado/autorizado.
- Separar fala limpa, ruído, sotaques regionais, fala rápida, nomes próprios e áudio com música.
- Medir taxa de arquivos processados, falhas, latência, memória máxima e tamanho do modelo.
- Não alegar reconhecimento de locutor ou emoções sem um módulo e benchmark próprios.

## Visão — compreensão local de imagens

### Candidato técnico
- Avaliar modelos ONNX compatíveis com Transformers.js/ONNX Runtime Web para tarefas específicas.
- Primeiro estágio: OCR local + classificação/detecção de objetos + descrição/captioning, sem fingir que OCR equivale a compreensão visual.
- Segundo estágio: perguntas visuais com evidência de regiões/objetos e resposta condicionada ao conteúdo realmente observado.
- Executar em Web Worker; tentar WASM como rota compatível e WebGPU apenas quando disponível e estável. No Safari iOS, a matriz atual do ONNX Runtime Web lista WASM e WebGL, mas não WebGPU; portanto o caminho iPhone deve funcionar sem WebGPU.
- Nenhuma imagem é enviada a um serviço remoto. Os pesos dos modelos são baixados para uso local e devem ter licença verificada antes da inclusão.

### Avaliações independentes
- OCR: CER/WER em texto impresso, manuscrito e capturas de tela.
- Detecção/classificação: mAP/accuracy em conjunto de imagens autorizado.
- Captioning/VQA: rubrica humana cega para objetos, relações espaciais, texto, contagem, atributos e recusa quando a imagem não permite concluir.
- Testes adversariais: texto pequeno, baixa luz, desfoque, imagens giradas, colagens e conteúdo ambíguo.
- Medir também latência, memória, tamanho do download e funcionamento offline.

## Contexto e arquitetura do Transformer

O modelo atual usa embeddings posicionais aprendidos e tem limite rígido declarado no checkpoint. A extensão implementada permite solicitar contexto maior durante o fine-tuning, interpolando linearmente os embeddings posicionais existentes. Isso preserva os pesos como ponto de partida, mas é experimental: não equivale a RoPE/ALiBi e não prova que o modelo aprendeu a usar contextos longos.

Plano de validação:
1. Comparar baseline 256 tokens com 512 e 1024 tokens.
2. Repetir os mesmos casos com informação no início, meio e fim do contexto.
3. Medir perplexidade de validação, retenção de fatos e recuperação de instruções.
4. Só manter o contexto maior se melhorar retenção sem degradar qualidade, estabilidade ou custo.

## Separação entre treino e avaliação

- corpus_conversas/conversas.jsonl: conjunto ativo atual.
- corpus_conversas/candidatos-revisao.jsonl: candidatos originais, pendentes de revisão humana; não usar no treinamento.
- avaliacao/: casos fixos, separados dos dados de treinamento.
- Cada modalidade deve ter conjunto próprio, métricas próprias e gate próprio. Um bom OCR não aprova VQA; boa transcrição não aprova entendimento de áudio.

## Fontes técnicas consultadas

- whisper.cpp WebAssembly: https://github.com/ggml-org/whisper.cpp/blob/master/examples/whisper.wasm/README.md
- whisper.cpp plataformas e execução local: https://github.com/ggml-org/whisper.cpp
- Transformers.js tarefas de áudio/visão e ONNX: https://huggingface.co/docs/transformers.js/index
- ONNX Runtime Web, implantação no navegador: https://onnxruntime.ai/docs/tutorials/web/build-web-app.html
- Matriz de suporte por navegador e Execution Provider: https://onnxruntime.ai/docs/get-started/with-javascript/web.html

## Estado atualizado — 13/12/2026

### Áudio
- Integrado ao site: `bach_percepcao.js` + `bach_percepcao_worker.js`.
- Modelo: `Xenova/whisper-tiny`, multilíngue, pesos ONNX quantizados, licença Apache-2.0.
- O navegador decodifica o áudio no dispositivo, converte para PCM mono 16 kHz e envia o buffer ao Web Worker. O worker executa ONNX/WASM; o arquivo original não é enviado a servidor.
- Limite inicial: 120 segundos por arquivo para proteger a memória móvel. A transcrição é adicionada ao contexto da BACH para perguntas posteriores.
- Primeiro uso baixa aproximadamente 41 MB de pesos quantizados. O navegador pode manter os arquivos em cache; disponibilidade offline depende de o cache permanecer.
- Avaliação separada: WER/CER em `avaliacao/audio/avaliar_asr.py`. Ainda não há conjunto de áudios PT-BR de referência licenciado suficiente para declarar acurácia ou aprovar release.

### Visão
- Integrado como ação opcional no anexo de imagem: legenda local em Web Worker, combinada com o OCR existente e enviada como evidência textual ao contexto da BACH.
- Modelo: `Xenova/vit-gpt2-image-captioning`, ONNX quantizado, licença Apache-2.0.
- Primeiro uso baixa aproximadamente 246 MB de pesos. A ação é explícita para não consumir dados/memória sem consentimento.
- Escopo deliberadamente limitado: geração de legenda geral + OCR separado. Não é VQA, não conta objetos com garantia, não entende relações complexas e pode alucinar. A BACHGPT continua responsável pela conversa e pelo raciocínio sobre as evidências.
- Avaliação separada com revisão humana cega em `avaliacao/visao/avaliar_visao.py`. Ainda não há conjunto de imagens de referência e revisão humana suficiente para declarar acurácia ou aprovar release.

### Validação técnica
- Testes de unidade para WER/CER, entradas duplicadas, revisão humana obrigatória e detecção de legendas com alucinação foram adicionados em `scripts/testar_percepcao.py`.
- O workflow do núcleo agora verifica sintaxe dos dois módulos, compilação dos avaliadores e testes de percepção.
- O teste automatizado não baixa os modelos nem mede desempenho real em iPhone; isso precisa de execução no aparelho e conjunto autorizado.
- As duas modalidades ficam em workers separados por chamada, terminados ao final da tarefa para liberar memória; os pesos podem ser reutilizados pelo cache do navegador.

## Fontes e licenças verificadas
- Transformers.js: tarefas ASR e image-to-text, execução no navegador via ONNX Runtime: https://huggingface.co/docs/transformers.js/index
- Transformers.js: cache de modelos e WASM no navegador: https://huggingface.co/docs/transformers.js/api/env
- Whisper tiny ONNX, Apache-2.0: https://huggingface.co/Xenova/whisper-tiny
- ViT-GPT2 image captioning ONNX, Apache-2.0: https://huggingface.co/Xenova/vit-gpt2-image-captioning
- whisper.cpp WASM é uma alternativa local documentada, mas não foi usada nesta primeira integração: https://github.com/ggml-org/whisper.cpp/blob/master/examples/whisper.wasm/README.md

**Não declarar aprovação de modalidade até haver amostras reais autorizadas, avaliação humana e medição de desempenho no iPhone Safari.**


### Atualização de detecção visual — 13/12/2026
- Adicionado YOLOS-Tiny em ONNX/WASM para produzir rótulos de objetos e caixas delimitadoras, em conjunto com a legenda ViT-GPT2 e OCR.
- Modelo YOLOS-Tiny fixado na revisão `e2f9c7673f0fa61849efe2b56a0d7774779ebb9d`, quantização q4; o arquivo ONNX q4 tem cerca de 7,8 MB. Licença Apache-2.0.
- A evidência estruturada é convertida em texto para o contexto do BACHGPT; a detecção é limitada às classes do conjunto COCO e pode omitir ou classificar incorretamente objetos.
- Novo avaliador independente `avaliacao/visao/avaliar_deteccao.py` mede mAP@0.50, precisão e recall; legendagem e detecção são gates separados.
- Ainda não há conjunto de imagens anotadas suficiente nem validação de desempenho real no iPhone; não declarar acurácia nem VQA.


## Resultado de avaliação integrada — 13/12/2026

### BACHGPT conversacional
- Executados 31 casos independentes (matemática, ciências, português, lógica, programação, memória, segurança, pesquisa, instruções e demais categorias).
- Resultado: 0/31 casos aprovados; 6/83 verificações aprovadas (7,23%). A taxa mínima do gate é 75% de verificações e 60% de casos.
- As gerações observadas são majoritariamente incoerentes. O checkpoint tem 957.184 parâmetros, vocabulário 1.024, contexto 256, 232 conversas de treino e melhor loss de validação ~4,215.
- Decisão: reprovar o checkpoint atual. Não publicar e não ativar como cérebro conversacional.
- O workflow agora preserva o artefato para auditoria e termina com falha quando o gate reprova. O relatório inclui taxa por categoria.

### Integração percepção → raciocínio
- O worker local agora fixa as revisões dos modelos Whisper tiny, ViT-GPT2 e YOLOS-Tiny.
- Áudio gera transcrição local; imagem gera legenda geral, rótulos/caixas de objetos e OCR separado.
- A evidência textual de mídia é encaminhada ao prompt do BACHGPT como informação auxiliar explicitamente incerta. BACHGPT continua sendo o único cérebro conversacional; enquanto o checkpoint não for aprovado, a interface apresenta a evidência e informa a limitação.
- Os testes de unidade dos avaliadores ASR, legenda e detecção (mAP@0,50) passaram no CI. Isso valida os cálculos e os controles de proveniência, não a acurácia dos modelos perceptivos.

### Pendências de validação no aparelho
- Não há conjunto real PT-BR com áudio e referência dupla revisada no repositório; portanto não existe WER/CER real declarado.
- Não há conjunto visual anotado e revisado em quantidade suficiente; portanto não existe mAP/qualidade de legenda real declarada.
- O smoke test automatizado do site simula celular em Chromium, não substitui teste de execução no iPhone 13/Safari.
