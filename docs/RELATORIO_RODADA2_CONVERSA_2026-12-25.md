# BACH rodada 2 de conversa — 25 de dezembro de 2026

Decisão do proprietário: a BACH conversa por si, sem mensagem pronta e sem
depender de comando. Capacidade calculada de verdade (data, conta, regra,
plano, memória, código) é ferramenta interna, não conversa enlatada.

## O que foi feito

Junção conferida do PR 347 com o PR 348 nesta branch
(bach-conversa-rodada2, criada a partir da branch do PR 348):
base de conversa natural sem comandos do PR 348, repertório pronto
removido do PR 347 (conversa.js só com proteções de segurança),
saudação enlatada removida do index.html e identidade sem texto pronto.
Sintaxe dos módulos conferida com node --check. Teste completo do site
no navegador não foi executado nesta frente; aproveitar os testes do
PR 348 na revisão. Sem merge sem decisão do proprietário.

Treino no tamanho que aprende nesta VM: vocabulário 1536, contexto 256,
largura 128, 4 camadas. Aumentar sem computação proporcional piorou na
rodada anterior (8/200), então o tamanho foi mantido e o ganho veio de
mistura, currículo e decodificação.

Mistura auditada contra repetição e robô:
- Só respostas curtas, até 70 palavras, de GigaVerbo general/instruct
  (Apache-2.0) e dos 500 diálogos originais (Apache-2.0, peso x3).
- Fora: rewriting, summarization, translation e system, cujas respostas
  têm mediana de 82 a 244 palavras e ensinam a divagar em contexto curto.
- Fora: PR 349, reprovado em quarentena.
- Resultado: 3.554 pares únicos de treino; 29.571 respostas longas
  rejeitadas; aberturas repetidas cortadas em 40 ocorrências.
- Currículo: 800 passos só com respostas de até 30 palavras, depois
  2.000 passos com a mistura toda. Checkpoint retomável a cada 250
  passos, retomada real testada no meio do treino.
- Perda de validação: 3,45 no início, 2,66 após a fase curta,
  2,22 no fim.

Decodificação medida na validação, nunca na avaliação de 200:
gulosa com penalidade de repetição 1,3 venceu com 78/120 na validação.
Temperatura 0,7 foi a pior (46/120). É a decodificação recomendada
para o caminho generativo enquanto o modelo for deste tamanho.

Vocabulário maior não foi feito: com largura 128, subir o vocabulário
de 1536 para 4096 adicionaria cerca de 393 mil parâmetros só de
embedding e saída, perto de um terço do modelo, e o treinador BPE
próprio é quadrático no corpus. Sem GPU, isso rouba computação do
treino de conversa. Gargalo registrado, não escondido.

RAG opcional com fonte licenciada: BM25 sobre a Wikipédia em português
(CC BY-SA 4.0, atribuição obrigatória ao citar), 12.868 artigos,
recuperação do artigo certo entre os 5 primeiros em 93,5% de 200
consultas montadas de trechos do split de teste. Ferramenta de fato
com citação; não substitui a conversa generativa e não entra por
padrão sem medição no site.

## Números medidos

Avaliação de 200 perguntas do PR 346, somente medição, hash conferido,
mesma pontuação simples de palavra esperada presente:
- Modelo anterior, mesma decodificação: 14/200.
- Modelo rodada 2: 24/200. Meta de superar 22/200 atingida nesta
  pontuação.
- Por categoria: sentimentos 7/20, capacidades 5/20, apresentação
  3/20, estudo 2/20, receita 2/20, saudação 2/20, Brasil 1/20,
  ciência 1/20, dia a dia 1/20, matemática 0/20.

Aviso honesto: essa pontuação conta palavra esperada presente, não
coerência. Os exemplos reais abaixo mostram que a conversa ainda não
está normal. Nenhum modelo foi aprovado para conversa normal e nenhum
gate foi afrouxado. Os 31 casos congelados não foram usados em nada.

## Exemplos reais do modelo rodada 2

Pergunta: Oi, tudo bem?
Resposta: E coise fique em tor. Que a lembrar a! Você pode te ajudar?

Pergunta: O que você sabe fazer?
Resposta: É uma fonte tena da rec.

Pergunta: Quanto é 17 mais 25?
Resposta: 144 ÷ 12 = 12. O perímeio de 202.

Pergunta: Me ajuda a estudar matemática?
Resposta: Que bom conversar a pessoa. O importante é adaptar isso à
situação concreta.

Leitura: melhorou a perda e a pontuação, aprendeu formato de conversa
curta, mas ainda inventa palavras, erra conta e perde o sentido.

## Gargalo exato

Capacidade e computação. Um modelo de cerca de 1,2 milhão de
parâmetros, vocabulário 1536 e contexto 256 não sustenta conversa
coerente em português. O caminho medido é: dezenas a centenas de
milhões de parâmetros, vocabulário e contexto maiores, bilhões de
tokens licenciados e GPU. Nesta VM de CPU compartilhada, cada rodada
de 2.800 passos levou cerca de 45 minutos; escalar 50 vezes o modelo
sem GPU levaria semanas a meses por rodada. Uma GPU modesta acelera
de 20 a 100 vezes e é o próximo salto real.

Pesos fora do Git por tamanho e por não estarem aprovados.
SHA-256 do modelo rodada 2:
de402cbbab08676d86ec81b79eea18313a6d7cadcae33b79a74c0a1a80dbbf06
