# Inferência isolada do BACH CORE

Esta suíte testa o artefato já publicado sem treinar, sobrescrever pesos ou conectá-lo à conversa principal.

## Teste real no navegador

Abra `avaliacao/runtime-core.html` no GitHub Pages depois que esta branch for revisada/publicada, ou sirva a raiz do repositório localmente:

```bash
python -m http.server 4173
```

Acesse `http://localhost:4173/avaliacao/runtime-core.html`, toque em **Executar benchmark real** e depois em **Baixar relatório JSON**.

A página carrega `artifacts/bach-core/manifest.json`, `tokenizer.json` e o ONNX indicado pelo manifesto. Executa cinco prompts em português com `temperature=0.05`, `topK=1` e até 48 tokens, registra as respostas completas, SHA-256 dos artefatos, navegador, tempo até primeiro token, tempo total, tokens/s, repetição lexical e possível término truncado. Coerência e qualidade linguística ficam deliberadamente sem nota automática e exigem revisão humana.

## CI WebKit/Chromium

```bash
npm install --no-save playwright
npx playwright install --with-deps chromium webkit
node scripts/testar_runtime_core.mjs
```

O workflow `.github/workflows/testar-inferencia-real-bach-core.yml` executa o teste real no WebKit e Chromium e guarda os relatórios como artefato do GitHub Actions. WebKit automatizado é uma aproximação útil, mas **não substitui Safari real no iPhone**.

## Safari no iPhone

1. Abra a página publicada `/avaliacao/runtime-core.html` no Safari do iPhone.
2. Toque em **Executar benchmark real** e aguarde as cinco inferências.
3. Baixe o JSON e preserve o arquivo sem editar.
4. Registre modelo de iPhone, versão do iOS/Safari e se a página estava em primeiro plano.
5. Envie o JSON para revisão. O relatório inclui user-agent, dimensões da tela, SHA-256 do ONNX e métricas.

O teste não envia prompts para serviços de IA. O runtime usa ONNX Runtime Web/WASM conforme a implementação atual.

## Paridade PyTorch ↔ ONNX

O arquivo `scripts/comparar_pytorch_onnx_bach_core.py` compara os logits em cada passo e a sequência greedy gerada por PyTorch e ONNX Runtime. Usa o mesmo tokenizer, manifesto, prompt, truncamento de contexto e `topK=1`; registra os SHA-256 de checkpoint, ONNX, tokenizer e manifesto.

```bash
python -m pip install -r requirements-motor.txt
python scripts/comparar_pytorch_onnx_bach_core.py \
  --checkpoint artifacts/bach-core/bach_core.pt \
  --onnx artifacts/bach-core/bach_core.onnx \
  --tokenizer artifacts/bach-core/tokenizer.json \
  --manifest artifacts/bach-core/manifest.json \
  --browser-report avaliacao/resultados/runtime-core-webkit.json
```

**Bloqueio conhecido:** o checkpoint PyTorch original `artifacts/bach-core/bach_core.pt` não está versionado na branch principal; o ONNX e o tokenizer estão. O comparador falha de forma explícita com `blocked_missing_artifact` se o checkpoint não estiver presente. Não reconstrua pesos a partir de outro treino, não use checkpoint de outro hash e não treine novamente para contornar a ausência. Recupere o artefato original do run de treinamento correspondente e confira a identidade por hashes antes de comparar.

## Critérios de interpretação

- O relatório do navegador comprova carregamento e geração apenas se o estado for `completed` e as cinco saídas estiverem presentes.
- A comparação PyTorch/ONNX só passa se todos os logits estiverem dentro da tolerância e as respostas greedy forem idênticas.
- Respostas estranhas, repetição, português ruim ou incoerência são resultados válidos do teste, não motivos para editar o relatório.
- Uma inferência bem-sucedida não aprova o núcleo como IA conversacional.
- Não publicar, integrar ao chat principal, treinar ou alterar pesos com base somente nesses testes.
