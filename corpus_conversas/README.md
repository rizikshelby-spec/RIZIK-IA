# Treinamento conversacional próprio da BACH

Este corpus é para ensinar o formato de diálogo do Transformer BACH treinado do zero. Não usa ChatGPT, Gemini, Claude nem qualquer outro modelo para gerar respostas.

## Formato
Crie `conversas.jsonl`, uma conversa por linha:

```json
{"user":"Como funciona a energia solar?","assistant":"A energia solar transforma a luz do Sol em eletricidade por meio de células fotovoltaicas..."}
{"user":"Explique de forma simples o que é uma variável.","assistant":"Uma variável é um espaço nomeado onde um programa guarda um valor..."}
```

Use respostas originais escritas/revisadas por pessoas, conteúdo de domínio público ou material com licença que permita expressamente o uso no treinamento. Registre a origem/licença fora dos exemplos. Não coloque dados pessoais, segredos, conversas privadas, credenciais ou conteúdo protegido sem autorização.

## Treinar
No ambiente de treinamento Python:

```bash
python -m pip install -r requirements-motor.txt
python treinar_conversas.py --data corpus_conversas/conversas.jsonl --out-dir artifacts/bach-chat --epochs 30
python exportar_motor_onnx.py --checkpoint artifacts/bach-chat/bach_core.pt --tokenizer artifacts/bach-chat/tokenizer.json --out artifacts/bach-chat/bach_core.onnx
```

O script separa conversas inteiras em treino, validação e teste. O corpus não deve ser confundido com o corpus de pré-treinamento geral: este arquivo sozinho só permite ajuste conversacional limitado, não cria conhecimento amplo. A função de perda é aplicada somente aos caracteres da resposta da BACH, não à pergunta do usuário. O conjunto de teste não participa do ajuste dos pesos.

## Limitações importantes
O modelo atual é pequeno e usa tokenização por caracteres. Este treinamento ensina o formato pergunta/resposta, mas não transforma automaticamente o protótipo em um modelo de grande escala nem fornece conhecimento amplo. Para qualidade real, aumente a diversidade e a quantidade de conversas, mantenha avaliação independente e evolua para tokenização subword/BPE e um modelo com mais capacidade. Não ative o checkpoint sem testes qualitativos em português.

## Controles de qualidade do treinamento

O carregador remove pares pergunta/resposta exatamente duplicados (normalização Unicode, caixa e espaços). Na divisão, todas as respostas associadas à mesma pergunta normalizada permanecem no mesmo conjunto; isso reduz vazamento entre treino e teste. A janela de contexto prioriza preservar a resposta completa e corta primeiro o início da pergunta. Se a resposta for maior que a janela, somente a parte excedente da resposta é truncada. O tokenizador atual é byte-level BPE: cobre bytes UTF-8, incluindo português e emojis, sem depender de um vocabulário de caracteres fechado.
