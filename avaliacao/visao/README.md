# Visão própria da BACH

A BACH não baixa captioners, detectores ou OCR pré-treinados e não envia imagens a APIs. O código próprio mede dimensões, tamanho, cor RGB média, brilho e contraste aproximado no aparelho. Essas medições não identificam objetos, pessoas, texto, ações ou relações espaciais.

## Treinar e avaliar visão/OCR

A compreensão visual só poderá ser ativada depois que a equipe criar ou tiver autorização para os dados, separar treino/validação/teste e treinar os componentes BACH do zero. Não usar legendas ou rótulos produzidos por outras IAs como alvo automático.

Manter gates independentes:
- OCR: CER/WER em texto impresso e capturas.
- Detecção: mAP@IoU=0,50, precisão e recall com caixas revisadas.
- Legenda e perguntas visuais: revisão humana cega de factualidade, cobertura, alucinação, contagem e relações espaciais.

Cada exemplo de avaliação registra hash, origem/autorização e duas revisões humanas. Não declarar VQA ou reconhecimento visual até passar pelo conjunto independente e pelo teste no aparelho.