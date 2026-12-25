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

## Correção de integridade do hash (25/12/2026)

Foram informados anteriormente dois valores diferentes. A origem da divergência é que `a115d3d7c6b9d4ff880c8274550f61ee1a799b07e2648fd3c79cc738cdf11a9a` foi calculado para uma versão anterior do JSONL; não deve ser usado para identificar o arquivo atual. O manifesto já continha `e77af6bf5dda6ade75c0a3e17bfb9d317811677fae1ee30422c0a6691da75b59` para a versão atual. O teste agora compara o SHA-256 calculado sobre os bytes integrais do JSONL UTF-8 (incluindo LF final) com esse valor e falha se houver divergência. O SHA do blob Git é diferente por definição e não substitui o SHA-256 do arquivo.

**SHA-256 esperado para a versão atual:** `e77af6bf5dda6ade75c0a3e17bfb9d317811677fae1ee30422c0a6691da75b59`.

## Auditoria automatizada de diversidade (25/12/2026)

A análise adicional da versão atual encontrou:

- Perguntas normalizadas únicas: **2000/2000**.
- Respostas normalizadas únicas: **2000/2000** — unicidade literal, não diversidade semântica.
- As **8 aberturas mais frequentes aparecem 200 vezes cada** (1.600 registros no total), evidenciando reutilização de moldes.
- Frases recorrentes aparecem em grupos de **200 ocorrências**; exemplos incluem “não precisa ficar perfeito na primeira tentativa.” e construções finais que apenas repetem “Para a situação de [tema]...”.
- O comprimento das respostas varia pouco: **238 a 337 caracteres**, média aproximada de **290**.
- O scanner de padrões gramaticais sinalizou **20 registros** com construções como “Uma forma simples é defina...”. Esse número é apenas um detector parcial, não uma contagem completa de erros linguísticos.
- Exemplos representativos por categoria continuam registrados no arquivo JSONL; a revisão semântica precisa verificar se cada resposta realmente trata do assunto perguntado. A amostra observada mostrou respostas genéricas ou deslocadas em categorias como receitas, ciência, saúde e tecnologia.

**Decisão:** reprovado no gate de diversidade/naturalidade. Permanece em QUARENTENA. Os testes estruturais não podem ser interpretados como aprovação conversacional. A nova auditoria imprime frequências de aberturas/frases e flags gramaticais; ainda exige reescrita substancial e revisão humana. Nenhum treinamento autorizado.
