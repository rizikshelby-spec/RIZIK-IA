# BACH — melhoria de compreensão e geração, 23/12/2026

## Escopo
Melhorias gerais para perguntas, instruções, restrições, formato, continuidade e geração coerente. O benchmark congelado de 31 casos não foi usado para implementar, treinar ou ajustar prompts, limiares ou respostas.

## Alterações integradas
- Parser de instruções diferencia perguntas informativas de comandos, divide tarefas e extrai restrições, formatos de saída, idioma, tom e limites de tamanho.
- O bloco de política do gerador envia tarefas e restrições explícitas ao Transformer.
- A resposta experimental passa por auditoria de coerência e cumprimento do pedido; quando falha, há no máximo uma tentativa adicional. Se continuar incoerente, é descartada.
- O roteador respeita pedidos explícitos de não pesquisar.
- Taxas e prazos já fornecidos pelo usuário são calculados localmente; fatos atuais ainda exigem pesquisa quando não há proibição.
- Resultados de ferramentas locais verificadas (matemática, unidades, física e finanças) não são reescritos pelo Transformer experimental.
- Frações são comparadas por produto cruzado, sem usar geração neural para decidir a ordem.

## Testes independentes
- A suíte de desenvolvimento valida perguntas versus instruções, sequência, restrições, referências contextuais, formato, quantidade, limite de palavras, JSON e coerência.
- Uma suíte adicional valida sete problemas novos de matemática, conversão, física e finanças.
- Os testes de roteamento verificam que uma resposta local verificada prevalece sobre uma resposta neural experimental.

## Limites
Essas mudanças melhoram a camada de aplicação e ferramentas. Não alteram pesos do Transformer, não executam SFT e não demonstram que os 30 casos oficiais restantes foram resolvidos. O benchmark oficial deve ser executado apenas após a CI e revisão desta PR, em avaliação independente, sem ajuste posterior aos resultados.

Nenhum arquivo do benchmark, gabarito, checkpoint ou corpus de treino foi alterado por estas mudanças.