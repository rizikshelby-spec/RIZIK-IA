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

## Evidência recuperada e execução de 19/12/2026

O artefato Actions `bachgpt-base-model` (ID `16685596023`, run `49134735815`) foi baixado. O ZIP passou na verificação de integridade: digest esperado e calculado `35386020108fc2b9902db45312c4d0c1d310dd76b92dd47db3dfd98cdac52649`. Ele contém um checkpoint com SHA-256 `0b87ad87bffe7817bd29936d5a76a787eb86b8848fbb7f9ae0969c4c81a22902`, mas o manifesto desse pacote registra 7 documentos e o ONNX desse pacote tem SHA-256 `9b8f432d6dd094faa0806d28d5132216ee0fb9c1ea32a4412f420a9fb3c49a80`. Não é o artefato atualmente publicado.

Também foi inspecionado o artefato Actions `bach-chat-model` (ID `16689063989`, run `49146535817`). Seu manifesto registra que o fine-tuning herdou exatamente o checkpoint de 7 documentos acima (`base_checkpoint_sha256` correspondente). Esse pacote contém um checkpoint conversacional e seu próprio ONNX, mas também não corresponde ao ONNX publicado no caminho `artifacts/bach-core/`.

O ONNX publicado foi carregado pela suíte de navegador no commit de teste e gerou 5/5 respostas em Chromium e WebKit, sem erros de página. SHA-256 registrado pelo próprio navegador: `41dc73fb9f5f8bde76af0b75e0cb2edbc3d834cb0c81e8a86fc2c95fa5870bda`. As respostas foram incoerentes, com repetição e sequências de símbolos; todas atingiram o limite de 48 tokens. O benchmark foi corrigido para registrar explicitamente `hitGenerationLimit` e sinalizar finais sem pontuação de encerramento.

**Conclusão:** o checkpoint PyTorch exato para o ONNX publicado (manifesto de 15 documentos, corpus SHA-256 `12d2fcf9bb9b33bdf54fd2d575d12ee410140f68d867e976bda0af09017390b1`) continua não recuperado. O arquivo correspondente não está versionado em `main`; os dois artefatos Actions disponíveis examinados são de outra geração. Não usar nenhum deles como substituto. A comparação de logits e geração PyTorch↔ONNX permanece bloqueada até localizar o checkpoint exato.

Os relatórios completos de Chromium e WebKit estão no artefato Actions `bach-core-browser-inference`, ID `17325426712`, run `50526865565`. O WebKit do CI não substitui a execução manual no Safari físico do iPhone.
