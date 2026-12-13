# Benchmark independente de áudio — BACH

## Estado
A integração local usa Whisper tiny multilíngue via ONNX/WASM no navegador. O arquivo de áudio é decodificado no aparelho e enviado ao Web Worker como PCM mono 16 kHz; o áudio não é enviado a uma API. Os pesos são baixados do Hugging Face na primeira utilização e ficam sujeitos ao cache/armazenamento do navegador. Offline total só depois de o cache estar disponível.

## Conjunto de teste
Não incluí áudios artificiais nem aleguei acurácia sem amostras reais. Adicione um JSONL por gravação autorizada, mantendo o áudio em armazenamento controlado:
`{"id":"ptbr-001","reference":"texto de referência revisado por duas pessoas","hypothesis":"transcrição produzida pela BACH"}`
A hipótese deve vir da execução local da BACH, nunca ser copiada da referência. A referência deve ser revisada por duas pessoas. Registre variedade regional, ruído, velocidade e condições sem identificar participantes.

## Métricas e aprovação
Execute `python avaliacao/audio/avaliar_asr.py resultados.jsonl`. O avaliador calcula WER e CER por micro média e por amostra. Não misture fala limpa, ruído e sotaques no mesmo agregado sem também apresentar os estratos. A aprovação de release deve exigir um conjunto PT-BR licenciado/autorizado, amostra mínima definida pelo responsável e revisão humana; este repositório ainda não possui áudio de referência suficiente para declarar taxa de acerto.
