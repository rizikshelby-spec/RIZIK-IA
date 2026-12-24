# BACH — validação Unicode, símbolos e decodificação UTF-8

**Data:** 24/12/2026  
**Escopo:** endurecimento do tokenizador byte-BPE v2 e expansão da bateria de testes.  
**Não é:** treinamento de pesos, atualização do vocabulário publicado ou aprovação de corpus.

## Estado preservado

O formato `byte-bpe-v2` mantém os 256 bytes-base e os merges aprendidos, com EOS fora da lista de tokens de bytes. O tokenizador continua capaz de representar qualquer sequência de bytes UTF-8; os merges apenas comprimem sequências frequentes. O experimento de vocabulário 2.048/contexto 220 continua sendo um candidato separado. Checkpoints e tokenizadores 1.024/256 anteriores não são redimensionados nem sobrescritos.

## Correções nesta alteração

1. **Python:** `decode_bytes` agora interrompe na primeira ocorrência de EOS, rejeita IDs negativos, fora do vocabulário, booleanos e não inteiros. `decode` valida UTF-8 estritamente em vez de substituir bytes inválidos por U+FFFD.
2. **JavaScript:** a mesma validação de IDs é aplicada; `TextDecoder` usa `fatal: true` em decodificação completa e no fluxo do runtime.
3. **Geração:** se o modelo emitir uma sequência UTF-8 inválida ou terminar com um caractere incompleto, o runtime acusa a falha em vez de exibir texto silenciosamente corrompido.
4. **Compatibilidade:** a ordem dos 256 bytes, os IDs de merges, EOS e a codificação de entrada permanecem inalterados. O EOS encerra a decodificação e tokens posteriores não são lidos.

## Cobertura de testes adicionada

- Português: acentos pré-compostos e combinantes, cedilha, til, palavras longas, ortografia e pontuação.
- Moedas e números: `R$`, euro, libra, iene, bitcoin, milhares e decimais.
- Matemática e ciência: `≤ ≥ ≠ ± √ ∑ ∫ π α β`, índices, expoentes e símbolos de conjunto.
- Setas e operadores: `→ ⇄ ⇌ ⇒ ↔ ⊂ ∈ ∩ ∪ ⊕`.
- Tipografia: aspas curvas, guillemets, travessão, reticências, seção e parágrafo.
- Emoji: modificadores de pele, ZWJ, bandeiras, variation selectors e sequências compostas.
- Outros scripts: árabe, grego, cirílico e chinês, além de HTML, JSON-like, JavaScript, tabulações, CRLF, espaço não separável, zero-width e bytes de controle.
- Casos negativos: UTF-8 inválido, ID negativo, ID acima do vocabulário, valor fracionário e EOS seguido de ID inválido.

Os exemplos são **fixtures sintéticas de teste**, não dados de pré-treino nem SFT. Eles verificam round-trip e comportamento de erro; não alteram merges nem pesos.

## Critério antes de treinar um novo tokenizador

O próximo tokenizador 2.048 só pode ser aprendido de `train` autorizado e hash-pinned, depois do preflight estrito. Validação e teste continuam somente para medição. Além de round-trip exato, comparar bytes/token, fragmentação de palavras acentuadas e técnicas, números, siglas, símbolos e código. O aumento de vocabulário não deve ser confundido com aprendizado de fatos ou melhoria de diálogo.
