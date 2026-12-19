# Inferência isolada do BACH CORE

Esta suíte verifica o núcleo sem treinar, sobrescrever pesos ou conectá-lo à conversa principal.

## Artefato original recuperado

O checkpoint PyTorch correspondente ao ONNX de 15 documentos foi recuperado do GitHub Actions:

- Workflow run: `49145442121`
- Artefato: `bachgpt-base-model`, ID `16688959272`
- Digest SHA-256 do ZIP: `02923eb6a26dd4de058323ec5a5286d644f399bf5391b54da28b60d90034e4f9`
- Base: 15 documentos (11 treino, 2 validação, 2 teste)
- Corpus SHA-256: `12d2fcf9bb9b33bdf54fd2d575d12ee410140f68d867e976bda0af09017390b1`
- Parâmetros: 957.184

Hashes SHA-256 dos arquivos recuperados:

| Arquivo | SHA-256 |
|---|---|
| `bach_core.pt` | `94806a3e933a6ce1d863eab3cd34948f49a8d7046f2e570256e5be4a0b807499` |
| `bach_core.onnx` | `41dc73fb9f5f8bde76af0b75e0cb2edbc3d834cb0c81e8a86fc2c95fa5870bda` |
| `tokenizer.json` | `d0c90059cc77bbf4177bad0d711e2105d7fc23da3471f4921997fa189051262e` |
| `manifest.json` | `b84fc252c154c1f1065df0a7274e67a23726f08840f02c7024edc04285866782` |

Os Git blob SHA de ONNX, tokenizador e manifesto coincidem com os três arquivos publicados em `main`. O checkpoint recuperado tem o mesmo manifesto/configuração e corpus do ONNX. O artefato anterior ID `16685596023` era de uma execução de 7 documentos e foi descartado para esta comparação; não foi usado como substituto.

## Inferência real em navegador

A página `avaliacao/runtime-core.html` carrega `artifacts/bach-core/manifest.json`, `tokenizer.json` e o ONNX. Executa cinco prompts em português com `temperature=0.05`, `topK=1` e até 48 tokens. Registra as respostas completas, hashes, navegador, tempo até primeiro token, tempo total, tokens/s, repetição e sinais de truncamento. Coerência e qualidade linguística exigem revisão humana.

Relatórios originais:
- Workflow run: `50526865565`
- Artefato Actions: `bach-core-browser-inference`, ID `17325426712`

O ONNX foi carregado e concluiu 5/5 gerações em Chromium e 5/5 em WebKit. Porém, as respostas apresentaram texto sem sentido, repetição intensa de símbolos e fragmentos de português. Todas chegaram ao limite de 48 tokens; a conclusão é que **o runtime funciona, mas a qualidade conversacional deste núcleo é insuficiente**.

O WebKit desse teste é Playwright/WebKit automatizado, com user-agent de ambiente macOS. **Não é uma execução no Safari físico do iPhone**. A etapa manual em iPhone continua pendente.

## Paridade PyTorch ↔ ONNX — concluída

O comparador `scripts/comparar_pytorch_onnx_bach_core.py` confere logits em cada passo e compara a resposta greedy completa. A execução usou o mesmo checkpoint, ONNX, tokenizador, manifesto, prompts, truncamento do contexto e parâmetros:

- Template: `Usuário:\n{prompt}\nBACH:\n`
- Contexto: 256 tokens, com reserva para a resposta
- Máximo de geração: 48 tokens
- `temperature=0.05`, `topK=1` (seleção greedy)
- Tolerância: `atol=1e-4`, `rtol=1e-4`

Execução isolada após corrigir o import da raiz do repositório:
- Workflow run: `50529339296` — concluído com sucesso
- Artefato: `bach-core-pytorch-onnx-parity`, ID `17325519613`

| Verificação | Chromium | WebKit |
|---|---:|---:|
| Prompts avaliados | 5/5 | 5/5 |
| Logits dentro da tolerância | 5/5 | 5/5 |
| Respostas greedy idênticas ao navegador | 5/5 | 5/5 |
| Maior erro absoluto de logits | `3.814697265625e-06` | `3.814697265625e-06` |
| Status | `passed` | `passed` |

Os erros máximos por prompt ficaram entre `2.86102294921875e-06` e `3.814697265625e-06`, abaixo da tolerância `1e-4`. As cinco respostas comparadas foram idênticas às respostas já registradas pelos dois navegadores.

O primeiro CI da PR encontrou uma falha comprovada no comparador: `ModuleNotFoundError: No module named 'motor_generativo'`. O script foi corrigido para inserir explicitamente a raiz do repositório em `sys.path`. A execução isolada acima confirmou que a correção funciona, sem treinar ou alterar pesos.

## Safari no iPhone

Para completar a verificação física do dispositivo:

1. Abra `avaliacao/runtime-core.html` no Safari do iPhone depois que esta PR for revisada e publicada.
2. Toque em **Executar benchmark real** e aguarde as cinco inferências.
3. Baixe o relatório JSON sem editá-lo.
4. Preserve o modelo do iPhone, a versão do iOS/Safari, o user-agent e os tempos informados.
5. Anexe o JSON à revisão para comparar os hashes e as saídas com os relatórios já registrados.

O teste do navegador não envia prompts para serviços de IA; a inferência usa ONNX Runtime Web/WASM local.

## Decisão e próximos limites

- A equivalência numérica PyTorch/ONNX e a equivalência das gerações greedy foram **aprovadas**.
- O carregamento e a geração em Chromium/WebKit foram **comprovados**.
- A qualidade de português, coerência e seguimento de instruções foi **reprovada** nos cinco prompts.
- O teste físico no Safari do iPhone ainda precisa ser feito.
- Não integrar ao chat principal, não publicar como modelo conversacional aprovado e não treinar novamente com base somente nestes resultados.
- Preservar os quatro arquivos originais e seus hashes; qualquer nova experiência deve usar cópias e nova identificação de artefato.

