# Decisão de arquitetura — cérebro próprio da BACH

A rota de inferência remota baseada em modelo de terceiros foi removida do app. Os modelos pré-treinados externos de fala e visão também foram removidos. O site não envia mensagens, áudio ou imagens a uma API de IA.

A BACH mantém seu próprio código de memória, recuperação local, planejamento, pesquisa documental, ferramentas e análise determinística de arquivos. O checkpoint generativo próprio só será usado quando passar pelos gates de qualidade e revisão humana. O checkpoint atual não está publicado como modelo conversacional aprovado; o app não o apresenta como se estivesse pronto.

A percepção autoral atual mede propriedades básicas de pixels e sinais de áudio. Transcrição, OCR, reconhecimento de objetos e compreensão semântica de mídia aguardam dados próprios, treinamento e avaliação por modalidade.