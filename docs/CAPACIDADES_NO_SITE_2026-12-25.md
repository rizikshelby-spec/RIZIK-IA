# Capacidades próprias ligadas no site

As quatro camadas de capacidades da BACH (ampliadas, avançadas, próprias e
profundas) agora são carregadas pelo `index.html` através da ponte
`bach_capacidades.js`, como módulo **opcional**: se o carregamento falhar, o
site segue normal sem derrubar nenhum outro módulo.

Regra do mantenedor mantida: **só a BACH, nenhuma outra IA** — tudo local.

## Como entra no fluxo

- `index.html` carrega `bach_capacidades.js` no mesmo `Promise.all` dos
  outros módulos e expõe `window.BACHCapacidades` para os demais módulos.
- No roteador, logo após o solucionador determinístico, a ponte só assume
  intenções explícitas e de alta precisão; conversa comum retorna `null` e
  segue o fluxo normal (consciência, conversa, pesquisa etc. intactos).

## O que já responde no chat

| Pedido | Capacidade |
|---|---|
| `/capacidades` | Status das quatro camadas e da memória local |
| “que dia é daqui a 10 dias?” / “quando é próxima sexta?” | Raciocínio temporal PT-BR |
| “descobre a regra: 1→3, 2→5, 3→7” | Síntese de programa (regressão simbólica se não houver regra exata) |
| “monta um plano para estudar matemática” | Decomposição de objetivo com verificação por passo |
| “lembra que …” / “o que você lembra sobre …?” / “esquece …” | Memória de conversa local persistida no aparelho |
| “analisa esse código: ```…```” | Análise estática local com riscos e testes sugeridos |

## Correção incluída

O parser de expressões sintetizadas lia `(x - -1)` como `NaN` (constante
negativa confundida com operador). Corrigido em `capacidades_profundas.js`,
com cobertura pelo teste da ponte.

## Teste

```bash
node scripts/testar_bach_capacidades.mjs
```
