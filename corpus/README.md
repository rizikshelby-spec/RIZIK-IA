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


## Primeiro conjunto de fontes públicas

O workflow manual `Preparar corpus público da BACH` baixa quatro textos originais em português do Project Gutenberg, limpa somente o cabeçalho/rodapé padrão do eBook e gera:
- os quatro arquivos `.txt`;
- `fontes.json` com autoria, fonte, data, identificador e hash SHA-256;
- `download-report.json` e `relatorio_auditoria.json`.

Obras selecionadas:
- `Dom Casmurro` — Machado de Assis (falecido em 1908), eBook 55752;
- `Quincas Borba` — Machado de Assis (falecido em 1908), eBook 55682;
- `O Cortiço` — Aluísio Azevedo (falecido em 1913), eBook 69187;
- `Iracema` — José de Alencar (falecido em 1877), eBook 67740.

O Project Gutenberg identifica os arquivos como domínio público nos Estados Unidos e alerta que usuários em outros países devem verificar a legislação local. A triagem brasileira considera a regra geral do art. 41 da Lei 9.610/1998 (70 anos a partir de 1º de janeiro do ano seguinte ao falecimento). Esta triagem não é parecer jurídico; confira a edição, eventuais elementos editoriais e o uso pretendido antes de exploração comercial.

Para preparar sem treinar: GitHub → Actions → `Preparar corpus público da BACH` → Run workflow. O resultado fica como artefato para revisão. **Este workflow não inicia treinamento e não publica os textos no site.** Quatro obras são apenas um ponto de partida para avaliar pipeline, não um corpus suficiente para criar uma IA geral.
