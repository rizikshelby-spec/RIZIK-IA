# Benchmark independente de áudio — BACH

## Estado e privacidade
A BACH executa Whisper tiny multilíngue em ONNX/WASM dentro de Web Worker. O áudio é decodificado no aparelho, convertido para PCM mono 16 kHz e processado localmente; não é enviado a uma API. O runtime e os pesos são baixados na primeira utilização e ficam sujeitos ao cache do navegador. Portanto, o primeiro uso exige internet; uso offline depende de o cache permanecer disponível.

Modelo: `Xenova/whisper-tiny`, revisão imutável `5332fcc35e32a33b86612b9a57a89be7906102b1`, licença Apache-2.0. Runtime Transformers.js `3.7.2`. O arquivo de áudio permanece local.

## Conjunto de teste
Não há áudios de referência suficientes neste repositório para declarar uma acurácia real. Não inventamos resultados. Cada amostra deve usar gravação autorizada, sem dados pessoais desnecessários, e referência revisada por duas pessoas independentes.

Formato JSONL:
```json
{"id":"ptbr-001","reference":"transcrição de referência","hypothesis":"saída real da BACH","audio_sha256":"<64 hex>","model_id":"Xenova/whisper-tiny","model_revision":"5332fcc35e32a33b86612b9a57a89be7906102b1","source_license":"consentimento documentado","reference_reviewers":["revisor-01","revisor-02"],"condition":"fala_limpa"}
```
A hipótese deve vir da execução local da BACH, nunca ser copiada da referência. Registre condições como fala limpa, ruído, sotaque/região, fala rápida, nomes próprios e música. O avaliador rejeita amostras sem hash, licença, revisão dupla ou revisão de modelo idêntica.

## Métricas e aprovação
Execute `python avaliacao/audio/avaliar_asr.py resultados.jsonl`. O avaliador calcula WER e CER por micro média, por amostra e por estrato acústico. Não misture resultados de revisões/modelos diferentes. A aprovação de release exige amostra mínima definida, resultados por estrato, revisão humana e teste real em iPhone Safari. Testes unitários de métricas não equivalem a teste de reconhecimento acústico.
