# BACH — revisão individual dos seis candidatos SciELO CC BY

**Data da revisão:** 2026-12-23  
**Pacote de origem:** `dataseek/ptbr-scielo`, revisão `a25f42f5ebe9dd04ef2fed97564079d19597ff65`  
**Auditoria automática de origem:** run `51268769328`, artefato `17636335657`, SHA-256 do ZIP `345d30fd019857bb4729ae25b2e6fc9985b3a7c5645ae76e708d07382d453a28`  
**Escopo:** conferir os seis registros classificados pelo auditor como candidatos de licença compatível, usando a página oficial SciELO e o link de licença quando disponível. Esta revisão não é parecer jurídico nem autorização para treinamento.

## Resultado

- **2 bloqueados**: a página oficial SciELO informa CC BY-NC 4.0, contrariando o ArticleMeta CC BY 4.0.
- **4 seguem como candidatos de licença CC BY 4.0**, mas ainda aguardam revisão humana do conteúdo integral, direitos de figuras/tabelas/citações e dados pessoais.
- **0 autorizados para treinamento**. Todos permanecem com `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false`.
- Crossref não depositou URL de licença nos seis registros; DOI e título foram corroborados para os seis no relatório de origem. A ausência de licença no Crossref não substitui a licença indicada na página oficial SciELO.
- O arquivo-fonte da auditoria guarda metadados e hashes; o texto integral dos seis artigos não foi incorporado ao relatório.

## Matriz dos seis artigos

| Doc ID / DOI | Artigo | Licença vista na página oficial | Resultado BACH |
|---|---|---|---|
| `S0100-40422010000300023` / [10.1590/s0100-40422010000300023](https://doi.org/10.1590/s0100-40422010000300023) | “Salinidade em petróleo bruto: otimização de metodologia e proposta de um novo método para extração de sais em petróleo” — *Química Nova* (2010) | **CC BY-NC 4.0** no rodapé da página SciELO, divergente do ArticleMeta CC BY 4.0. | **BLOQUEAR** para treino comercial. Não incluir no corpus ativo. |
| `S1414-98932015000300841` / [10.1590/1982-3703001532013](https://doi.org/10.1590/1982-3703001532013) | “Valores, Atitudes e Uso de Bebidas Alcoólicas: Proposta de um Modelo Hierárquico” — *Psicologia: Ciência e Profissão* (2015) | **CC BY 4.0** na página SciELO e no destino do link de licença. | **CANDIDATO — NÃO AUTORIZADO**. Revisar o artigo completo, os direitos de tabelas/figuras e confirmar que somente resultados agregados — sem dados individuais — seriam considerados. |
| `S1517-86922014000500345` / [10.1590/1517-86922014200502062](https://doi.org/10.1590/1517-86922014200502062) | “Prática regular de atividade física: estudo de base populacional no Norte de Minas Gerais, Brasil” — *Revista Brasileira de Medicina do Esporte* (2014) | **CC BY-NC 4.0** na página SciELO e no destino do link de licença, divergente do ArticleMeta CC BY 4.0. | **BLOQUEAR** para treino comercial. Não incluir no corpus ativo. |
| `S1518-76322015000200267` / [10.1590/1982-4017-150204-1115](https://doi.org/10.1590/1982-4017-150204-1115) | “Humor, humoristas e problemas de topia discursiva” — *Linguagem em (Dis)curso* (2015) | **CC BY 4.0** na página SciELO e no destino do link de licença. | **CANDIDATO — NÃO AUTORIZADO**. Revisar citações longas, transcrições e quaisquer materiais de terceiros mencionados ou incorporados; não importar vídeos, imagens, áudio ou capturas de terceiros. |
| `S0104-07072016000400332` / [10.1590/0104-07072016005610015](https://doi.org/10.1590/0104-07072016005610015) | “Validation of the Positive and Negative Affect Schedule in People with Chronic Kidney Disease” — *Texto & Contexto - Enfermagem* (2016) | **CC BY 4.0** na página SciELO e no destino do link de licença. | **CANDIDATO — NÃO AUTORIZADO**. A página exibe e-mails de contato e perfis de autores: remover esses campos e confirmar que a versão textual preparada não contém dados pessoais ou dados individuais de participantes. Revisar tabelas e instrumentos citados. |
| `S2175-78602016000501477` / [10.1590/2175-7860201667552](https://doi.org/10.1590/2175-7860201667552) | “Flora das cangas da Serra dos Carajás, Pará, Brasil: Styracaceae” — *Rodriguésia* (2016) | **CC BY 4.0** na página SciELO e no destino do link de licença. | **CANDIDATO — NÃO AUTORIZADO**. A página contém figuras/ilustrações e legendas; não reutilizar figuras nem legendas até confirmar a titularidade individual. Preferir somente texto revisado e excluir ativos visuais sem autorização comprovada. |

## Evidências de licença consultadas

1. **Química Nova** — a página oficial do artigo apresenta licença Creative Commons Attribution-NonCommercial 4.0; isso conflita com a licença CC BY 4.0 do ArticleMeta e exige bloqueio:  
   https://www.scielo.br/j/qn/a/TP4kPhd7tvVksW4Hf5gkmWF/?lang=pt  
   Licença não comercial: https://creativecommons.org/licenses/by-nc/4.0/

2. **Psicologia: Ciência e Profissão** — a página oficial apresenta “Creative Commons Attribution License” e o link abre CC BY 4.0:  
   https://www.scielo.br/j/pcp/a/HXS9Gpg8DxchsFVpHFf4DCb/?lang=pt  
   https://creativecommons.org/licenses/by/4.0/

3. **Revista Brasileira de Medicina do Esporte** — a página oficial apresenta licença Attribution-NonCommercial e o link abre CC BY-NC 4.0; bloquear:  
   https://www.scielo.br/j/rbme/a/gwfXcRKZWkp5dF64ZjYMfTv/?lang=pt  
   https://creativecommons.org/licenses/by-nc/4.0/

4. **Linguagem em (Dis)curso** — a página oficial apresenta Attribution License e o link abre CC BY 4.0:  
   https://www.scielo.br/j/ld/a/YFj8rZqfvbKcYWfFxG5LZNQ/?lang=pt  
   https://creativecommons.org/licenses/by/4.0/

5. **Texto & Contexto - Enfermagem** — a página oficial do artigo apresenta Attribution License e o link abre CC BY 4.0:  
   https://www.scielo.br/j/tce/a/V8p4MyvQLRRBKKWvHdJjmfz/?lang=pt  
   https://creativecommons.org/licenses/by/4.0/

6. **Rodriguésia** — a página oficial apresenta Attribution License e o link abre CC BY 4.0:  
   https://www.scielo.br/j/rod/a/NHrsN6YtfRPFCp5NspXTdMg/?lang=pt  
   https://creativecommons.org/licenses/by/4.0/

## Identidade dos arquivos na amostra de origem

Os hashes abaixo identificam os textos observados pelo auditor na revisão fixada; eles não provam, isoladamente, a licença ou a autorização de treinamento.

| Doc ID | SHA-256 do texto observado |
|---|---|
| `S0100-40422010000300023` | `22b261930416e4fac4b6d2aa328fce5eab9356e91ce102915552ac60ccd3a6d9` |
| `S1414-98932015000300841` | `0b1f8cbf85b29f4f19e4339ca3196b96af115d48a2b4557eac2de3da61d530e7` |
| `S1517-86922014000500345` | `1a15d739f90a3c3f1148c011f9ea89d29c1925b81968f420002845fb705c68d3` |
| `S1518-76322015000200267` | `40270972cd90e8f0fcf1d8edaf7cf9b640af5b4a7c8a8e806b67684f79d3d93c` |
| `S0104-07072016000400332` | `f6a55323bacbfd2e4b6aa367076ad8900699acf5cead75c3a7f8d34ed2a55abb` |
| `S2175-78602016000501477` | `9af8c064183ccd6ff6dba6c7d6f07848013dfa2dc1c89b838566a9f3fc722f9e` |

## Próxima barreira de aceitação

Antes de qualquer promoção dos quatro candidatos restantes:
1. Um revisor humano deve abrir a edição exata e comparar título, autores, DOI, licença e conteúdo com o manifesto.
2. Deve identificar e retirar ou autorizar separadamente figuras, fotografias, tabelas, instrumentos, citações extensas, vídeos, anexos e demais materiais de terceiros.
3. Deve revisar o texto completo para e-mails, contatos, dados identificáveis, dados sensíveis ou informações individuais de participantes; um filtro automático sem alerta não prova ausência de PII.
4. Deve registrar a decisão por artigo, o revisor, a data, a evidência e o hash do arquivo textual final.
5. Somente após revisão e autorização documentadas o manifesto poderá receber permissões verdadeiras. Não inferir autorização de CC BY sem a revisão dos elementos e direitos aplicáveis.

**Estado final desta revisão:** 2 bloqueados por NC; 4 em revisão humana; 0 aprovados; nenhum dado SciELO promovido ao corpus ativo; nenhum treinamento iniciado.


## Nota de CI e correção do motor principal — 23/12/2026

A validação BACH AI da revisão anterior desta PR falhou no workflow antigo ao importar `intelligence.js`, com `ReferenceError: compareFractions is not defined`. A falha ocorreu no snapshot de integração anterior à correção do motor principal; não foi falha na revisão bibliográfica/licenças documentada neste arquivo.

A função `compareFractions` e seu teste de regressão foram corrigidos em `main` (commit `5a008c7c11b46d818223e6bcce2d510f822f22e5`), e workflows posteriores da BACH AI passaram, inclusive na PR #170 (runs `51277745196` e `51277745212`) e na PR #157 (run `51278712350`). Esta nota registra o motivo histórico e não substitui uma nova execução de CI para a revisão atual.

**O estado jurídico/documental desta PR não muda:** nenhuma obra/artigo é aprovado automaticamente por CI; as permissões permanecem false até revisão humana e evidência por item.
