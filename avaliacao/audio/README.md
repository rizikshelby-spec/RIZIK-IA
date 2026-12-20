# Áudio próprio da BACH

A BACH não baixa Whisper ou qualquer outro modelo de fala e não chama uma API. No momento, o código próprio mede localmente duração, canais, frequência de amostragem, RMS, pico e proporção aproximada de silêncio. Essas medições não reconhecem palavras, idioma, locutor ou significado.

## Treinar e avaliar ASR

A transcrição só poderá ser ativada depois que a equipe treinar um modelo BACH do zero com gravações próprias ou explicitamente autorizadas. Manter os áudios e as referências em conjuntos separados de treino, validação e teste. Não usar respostas de outras IAs como rótulos.

O avaliador calcula WER e CER e exige a identidade/revisão do modelo próprio, hash do áudio, origem/autorização e duas revisões humanas independentes da referência. Registre ruído, sotaque, fala rápida, nomes próprios e música como estratos separados.

A interface atual não apresenta métricas de acurácia de fala porque ainda não existe um modelo autoral aprovado nem um conjunto PT-BR de referência suficiente.