# Avaliação independente e diálogos multi-turno BACH

- Avaliação: 200 perguntas, 20 por tema, resposta esperada e critério de aceitação; diretório `avaliacao/bach_ptbr_200`. Uso exclusivo de medição, proibido treino/RAG/embeddings.
- Diálogos: 300 conversas originais PT-BR, 30 por tema, com 3 a 6 trocas, aberturas, ritmos e tamanhos de resposta variados, retomando o contexto anterior.
- Origem gerada por IA, finalidade BACH e Apache-2.0 conforme confirmação do proprietário.
- O conjunto multi-turno permanece em quarentena, com `training_permission=false`; nenhuma integração automática.
- Os 31 casos congelados não foram acessados, copiados nem adaptados.
- Hashes SHA-256 estão nos manifestos.
- Roteiro de medição: `avaliacao/bach_ptbr_200/ROTEIRO_MEDICAO.md`; resumo automatizado: `scripts/resumir_medicao_bach.py`.
- Testes: `python -m unittest scripts/testar_avaliacao_multiturno_bach.py -v`.
