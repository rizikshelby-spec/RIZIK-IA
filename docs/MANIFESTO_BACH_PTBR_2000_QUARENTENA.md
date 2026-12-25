# Manifesto do corpus conversacional BACH — 2.000 pares

- Quantidade: 2000 pares pergunta/resposta.
- Idioma: português brasileiro.
- Origem: conteúdo sintético gerado por IA especificamente para a BACH; não importado de terceiros.
- Finalidade: avaliação humana e eventual preparação de corpus conversacional BACH.
- Licença declarada pelo proprietário do projeto: Apache-2.0.
- Estado: QUARENTENA — não treinar, não mesclar em corpus ativo e não publicar como aprovado.
- Divisão: todos marcados como `nao_avaliacao`; nenhum dos 31 casos congelados nem das 200 perguntas de avaliação foi usado como exemplo ou inspiração.
- Categorias: conversa_casual=100, sentimentos=100, estudo=100, trabalho=100, familia=100, saude_geral=100, dinheiro_basico=100, tecnologia=100, brasil=100, ciencia_simples=100, receitas=100, conselho_pratico=100, bach_capacidades=100, convivencia=100, rotina=100, criatividade=100, seguranca_digital=100, comunicacao=100, ambiente=100, lazer=100.
- Integridade: SHA-256 do JSONL (UTF-8, com LF final): `e77af6bf5dda6ade75c0a3e17bfb9d317811677fae1ee30422c0a6691da75b59`. O workflow também calcula o hash em CI; o SHA Git do blob não substitui SHA-256 do arquivo.
- Revisão: exige inspeção humana de naturalidade, precisão, segurança, diversidade e ausência de contaminação antes de qualquer uso.

- Limitação conhecida da primeira versão: embora perguntas e respostas sejam textualmente únicas e distribuídas em 20 categorias, a geração ainda reutiliza estruturas retóricas e aberturas. A unicidade automática não comprova naturalidade. Exige revisão humana e nova rodada de edição de estilo antes de ser considerado corpus de alta qualidade.
