# BACH Generative Core — treinamento do zero

Este diretório contém o primeiro treinador de um modelo de linguagem próprio da BACH AI.

## O que é
- Transformer decoder-only causal implementado em PyTorch.
- Tokenização por caracteres aprendida exclusivamente a partir do corpus fornecido.
- Predição do próximo caractere (cross-entropy / teacher forcing).
- AdamW, clipping de gradiente e seleção do melhor checkpoint por perda de validação.
- Separação de documentos inteiros entre treino e validação para reduzir vazamento.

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

## Testes
```bash
python -m pip install -r requirements-motor.txt
python -m unittest scripts/testar_motor_generativo.py
```

## Próxima etapa
Criar runtime de inferência no navegador (WebGPU com fallback WASM/CPU), conversor seguro do checkpoint para pesos binários compactos, streaming de tokens e testes de qualidade em português. Não ativar respostas geradas aleatoriamente antes de existir um checkpoint treinado e aprovado.
