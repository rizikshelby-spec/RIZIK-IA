# Capacidades ampliadas — 2026-12-25

Módulo novo e isolado: `capacidades_ampliadas.js` (sem dependências, roda no
navegador e no Node). Ele foi criado **sem editar nenhum arquivo existente** —
em especial sem tocar em `mente.js` nem nos módulos de consciência — para não
atrapalhar o trabalho paralelo de outra IA neste repositório. A integração ao
`index.html` fica como um passo opcional e revisável (ver abaixo).

## O que foi expandido

| Frente | O que o módulo faz | Funções |
|---|---|---|
| Raciocínio | Decompõe objetivo em passos com critério de verificação, ordena por dependências (com detecção de ciclo), pesa evidências por confiabilidade + concordância, aponta contradições e confere a resposta contra requisitos antes de entregar | `decomporObjetivo`, `ordenarPorDependencias`, `avaliarEvidencias`, `verificarResposta` |
| Código | Análise estática local: linguagem, funções, complexidade aproximada, padrões de risco (`eval`, `innerHTML`, comandos do sistema, segredo no código, `catch` vazio) e testes sugeridos por função | `analisarCodigo`, `detectarLinguagem`, `extrairFuncoes` |
| Conhecimento | Índice TF-IDF próprio sobre documentos do chamador; resultado traz nota, termos casados, trecho e fonte para citar sem inventar referência | `criarIndiceConhecimento` |
| Ferramentas | Registro com permissão (`leitura`/`escrita`/`destrutiva`), validação de parâmetros, timeout, confirmação obrigatória para escrita/destrutiva, lote com dependências e auditoria com segredos redigidos | `criarRegistroFerramentas` |
| Memória de conversas | Guarda mensagens recentes (limite configurável), extrai fatos explícitos (nome, preferência, projeto, decisão, tarefa aberta, objetivo), resume por extração, recupera por relevância + recência, exporta/importa e apaga de verdade com `esquecer`. Segredos são redigidos antes de guardar | `criarMemoriaConversa` |
| Imagem | Mede pixels RGBA: cores dominantes com nome e percentual, brilho, contraste, saturação, densidade de bordas (luminância **e** cor), nitidez aproximada e recomendações de pré-processamento | `analisarPixels` |
| Voz | Prepara texto para fala (limpa markdown/links/código, expande `R$`, `%`, `km`, abreviações, quebra em trechos com pausa), interpreta comandos de voz curtos e oferece adaptador injetável para síntese/reconhecimento | `prepararFala`, `interpretarComandoVoz`, `criarAdaptadorVoz` |
| Orquestração | Plano → chamadas de ferramenta → verificação da resposta → registro na memória, com resumo auditável | `executarTarefa` |

## Limites honestos

- **Imagem:** medição de pixels, não reconhecimento. Não identifica objetos,
  pessoas, ações nem texto. Serve para descrever estrutura e decidir
  pré-processamento (ex.: contraste antes de OCR).
- **Voz:** o módulo prepara a fala e interpreta comandos; o reconhecimento de
  fala depende do adaptador injetado (ex.: Web Speech API). Sem suporte, ele
  devolve erro claro em vez de travar ou fingir transcrição.
- **Código:** leitura estática; nada é executado e não há promessa de que o
  código analisado funciona.
- **Conhecimento:** busca lexical (TF-IDF) sobre o que for indexado; não é um
  modelo de linguagem e não busca na internet por conta própria.
- **Rede:** o módulo não envia nada para a rede. Ferramentas registradas pelo
  chamador é que agem, sob permissão e auditoria.

## Como integrar (opcional, quando quiserem)

No carregamento de módulos do `index.html`, seguindo o padrão existente:

```js
loadMod("capacidades_ampliadas.js", "./capacidades_ampliadas.js?v=1", true),
```

e, onde a resposta é montada, usar por exemplo:

```js
const Cap = mCap.BACHCapacidadesAmpliadas;
const plano = Cap.decomporObjetivo(pergunta);
const checagem = Cap.verificarResposta(resposta, { deveConter: [] });
```

A memória e o registro de ferramentas são instâncias criadas uma vez e
reutilizadas durante a sessão:

```js
const memoria = Cap.criarMemoriaConversa();
memoria.registrar("usuario", pergunta);
const contexto = memoria.contextoParaPrompt(pergunta);
```

## Teste

```bash
node scripts/testar_capacidades_ampliadas.mjs
```

Cobre as sete frentes e a orquestração, incluindo: ciclo de dependências,
contradição entre fontes, ferramenta destrutiva sem confirmação, timeout,
segredo que não pode ficar na memória, esquecimento, imagem sintética
vermelho/azul, comandos de voz e adaptador sem suporte.
