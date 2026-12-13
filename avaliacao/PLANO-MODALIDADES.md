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

## Estado

Este documento é um plano técnico, não uma declaração de implementação concluída. Áudio ainda não tem transcrição própria integrada; anexar gravação não é transcrever. A compreensão visual atual não é um modelo VLM multimodal completo; OCR e resumos heurísticos não devem ser descritos como entendimento geral de imagens.
