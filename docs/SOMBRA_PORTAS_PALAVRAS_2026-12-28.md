# BACH: portas gerais e palavras PT em sombra, só registrando (2026-12-28)

Decisão do Fernan: ligar portas JS e palavras só em sombra registrando no
site, sem mudar nenhuma resposta. A BACH atual segue respondendo como estava.

## O que entra

- `bach_portas_geral.js`: portas de resposta geral em JS leve, prioridade
  exclusiva emergência, segurança, ajuda, saúde geral, conselho, relação,
  sentimento, encerrar, matemática, identidade, memória, esclarece e sem
  porta. Bateria nova de 130 casos passou tudo, verbete zero, p95 de
  1,041 ms na medição local.
- `bach_palavras.js` e `data/palavras/shards/`: dicionário de títulos e
  aliases com 445.326 entradas em 1.402 shards, carga preguiçosa de um
  shard por consulta. Busca sem acento, alias e typo leve; palavra
  inventada devolve nulo, abstenção honesta. Manifesto em
  `data/palavras/manifest.json`.
- `bach_sombra_portas_palavras.js`: registra só metadados locais, porta,
  via da palavra, distância, bytes do shard, latência, tamanho da mensagem
  e horário. Sem texto do usuário, sem título encontrado, sem resposta,
  sem dado pessoal. Teto de 500 registros, falha silenciosa.
- `index.html`: diff mínimo e opcional, módulo via `loadMod(..., true)`;
  o roteador chama `BACHSombraPortasPalavras.registrar(texto)` em
  `try/catch` ignorando o resultado, fora do caminho da resposta.
  Módulos da consciência intocados.

## Desligar, exportar, limpar

No console: `BACHSombraPortasPalavras.desligar()`,
`BACHSombraPortasPalavras.exportar()`, `BACHSombraPortasPalavras.limpar()`.

## Limite honesto

É sombra de medição, não mudança de resposta. Paráfrase solta segue fraca
com abstenção segura. Só decidir ligar mudando resposta depois de medir
uso real em sombra, rotular sem olhar a porta antes e nova decisão do Fernan.
