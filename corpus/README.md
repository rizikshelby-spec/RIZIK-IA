# Corpus de pré-treinamento do BACH

Adicione arquivos .txt somente quando houver autorização explícita e documentada para uso em treinamento.

1. Revise a licença de cada documento individualmente.
2. Registre cada origem em `fontes.json`: autor, título, URL, licença, data de acesso, permissão de treinamento e uso comercial, além da nota da revisão.
3. Associe cada arquivo em `documents` a um `source_id`.
4. Não presuma que todos os documentos de um mesmo site ou corpus compartilham uma licença.
5. A validação técnica não substitui análise jurídica.

Valide antes do treino:

```bash
python validar_corpus.py --kind text --data corpus --manifest corpus/fontes.json
```

Cada .txt precisa ter ao menos 500 caracteres; são necessários três documentos no mínimo, todos declarados. Use `fontes.example.json` como modelo.

Não inclua conversas privadas, dados pessoais, credenciais, chaves, conteúdo pago, livros recentes sem autorização ou respostas geradas por outro modelo. Separe documentos inteiros para treino, validação e teste. Não publique o corpus bruto sem verificar direitos.

No Brasil, a regra geral de direitos patrimoniais é vida do autor mais 70 anos, contados a partir de 1º de janeiro do ano seguinte ao falecimento, com regras específicas para coautoria, obras anônimas, fotografia e audiovisual. Verifique obra por obra e registre a justificativa. O mínimo técnico de três documentos não é volume suficiente para uma IA competente.
