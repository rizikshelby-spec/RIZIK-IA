# BACH Generative Core — treinamento do zero

Este diretório contém o primeiro treinador de um modelo de linguagem próprio da BACH AI.

## O que é
- Transformer decoder-only causal implementado em PyTorch.
- Tokenização por caracteres aprendida exclusivamente a partir do corpus fornecido.
- Predição do próximo caractere (cross-entropy / teacher forcing).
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

O script grava `bach_core.pt`, `tokenizer.json` e `manifest.json`. O modelo é treinado do zero; não baixa nem chama outro modelo de IA.\n\n## Exportar para o navegador\n\nDepois do treino, converta o checkpoint para ONNX:\n\n```bash\npython exportar_motor_onnx.py --checkpoint artifacts/bach-core/bach_core.pt --tokenizer artifacts/bach-core/tokenizer.json --out artifacts/bach-core/bach_core.onnx\n```\n\nO runtime `bach_runtime.js` carrega `manifest.json`, `tokenizer.json` e `bach_core.onnx`. No Safari/iOS, usa ONNX Runtime Web com WASM/CPU; o runtime não depende de um servidor de inferência. A biblioteca ONNX Runtime Web é infraestrutura de execução, não um modelo de IA. O checkpoint e os pesos continuam sendo da BACH.\n\nA integração automática com a conversa fica bloqueada até existir um checkpoint treinado, exportado e aprovado nos testes. O repositório ainda não contém pesos treinados.

## Testes
```bash
python -m pip install -r requirements-motor.txt
python -m unittest scripts/testar_motor_generativo.py
```

## Próxima etapa
Criar runtime de inferência no navegador (WebGPU com fallback WASM/CPU), conversor seguro do checkpoint para pesos binários compactos, streaming de tokens e testes de qualidade em português. Não ativar respostas geradas aleatoriamente antes de existir um checkpoint treinado e aprovado.
