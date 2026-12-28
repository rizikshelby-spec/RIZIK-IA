# BACH: sombra do sistema final, primeiro só registrando — 2026-12-28

PR em rascunho, sem merge. A BACH atual segue ligada ao site como estava;
esta sombra não muda nenhuma resposta.

## O que entra

- `bach_sombra_final.js` (novo): classifica a porta provável da mensagem de
  forma leve e determinística, na prioridade do sistema final (matemática,
  identidade, memória, social, ambíguo, verbete candidato, fora), sem índice
  pesado no navegador e sem modelo/API de IA externa — só a BACH, local.
- Registra só metadados locais: porta, tipo, latência, tamanho da mensagem,
  horário e versão. Sem texto do usuário, sem valores calculados e sem dado
  pessoal. Teto de 500 registros (os mais recentes), falha silenciosa: se o
  armazenamento falhar, o site segue normal.
- `index.html`: diff mínimo e aditivo. O módulo carrega opcional
  (`loadMod(..., true)`), com reserva vazia se falhar, e o roteador chama
  `BACHSombraFinal.registrar(texto)` dentro de `try/catch`, ignorando o
  resultado. Nenhum módulo da consciência (`mente.js` e afins) foi tocado.
- `scripts/testar_bach_sombra_final.mjs` (novo): teste do módulo, incluindo
  auditoria sem IA externa e prova de que texto/valores não são guardados.

## Como desligar e medir

- Desligar: `BACHSombraFinal.desligar()` no console do navegador (para de
  registrar; a preferência fica salva localmente). Religar:
  `BACHSombraFinal.ligar()`.
- Exportar para medição futura: `BACHSombraFinal.exportar()` devolve JSON
  com resumo e registros, sem texto. Apagar: `BACHSombraFinal.limpar()`.
- Resumo rápido: `BACHSombraFinal.resumo()` (total e contagem por porta).

## Limites honestos

- É sombra de medição, não o sistema final completo: não há índice de
  verbetes, calculadora, memória de slots nem validador aqui; a porta
  `verbete_candidato` só indica que a pergunta tem cara de verbete nomeado.
- A classificação é por regras leves; acerto real só com medição em uso e
  rotulagem posterior, sem olhar a porta registrada antes de rotular.

## Próximo passo (decisão do Fernan)

Medir o uso real em sombra, rotular e comparar com as portas combinadas;
só depois decidir ligar mudando resposta. Sem merge até lá.
