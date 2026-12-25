# Avaliação independente e diálogos multi-turno BACH

- Avaliação: 200 perguntas, 20 por tema, resposta esperada e critério de aceitação; diretório `avaliacao/bach_ptbr_200`. Uso exclusivo de medição, proibido treino/RAG/embeddings.
- Diálogos: 300 conversas originais PT-BR, 30 por tema, cada uma com quatro trocas (oito mensagens alternadas), com retomada explícita do assunto e da preferência informada no início.
- Origem gerada por IA, finalidade BACH e Apache-2.0 conforme confirmação do proprietário recebida nesta solicitação.
- O conjunto multi-turno permanece em quarentena, com `training_permission=false`; nenhuma integração automática.
- Os 31 casos congelados não foram acessados, copiados nem adaptados.
- Os dois JSONL têm SHA-256 no respectivo manifesto. Testes: `python -m unittest scripts/testar_avaliacao_multiturno_bach.py -v`.
