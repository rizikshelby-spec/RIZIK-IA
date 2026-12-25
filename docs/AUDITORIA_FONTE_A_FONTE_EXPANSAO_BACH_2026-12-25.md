# Auditoria fonte a fonte — expansão BACH — 25/12/2026

## Escopo, método e limites

Auditoria documental feita em 25/12/2026 sobre as candidatas do plano do PR #352. Foram consultados cartões dos datasets, páginas oficiais de licença/documentação e repositórios dos responsáveis. Nenhum dataset foi baixado nesta auditoria; portanto, não há SHA-256 de amostras, contagem local de bytes, inspeção linha a linha ou contagem BPE medida. Nenhum treino foi iniciado.

“Liberar” significa liberar apenas para a próxima etapa de ingestão controlada/quarentena e validação local, não para treino imediato. O portão operacional ainda exige snapshot/versão fixos, hash, proveniência, PII, deduplicação, exclusões e splits. Licença do agregador não prova, por si só, que todo conteúdo de terceiros foi licenciado pelo titular. Quando a licença não trata expressamente de treinamento de LLM ou distribuição de checkpoints, isso não é apresentado como garantia jurídica.

## Matriz de decisão

| Fonte | Licença e evidência verificável | Treino / comercial / checkpoints | Volume conhecido e tokens | Privacidade, proveniência e duplicação | Decisão |
|---|---|---|---|---|---|
| Dataseek PT-BR Public-Domain Books | Cartão declara CC0-1.0 e atribui origem ao acervo Domínio Público/MEC. https://huggingface.co/datasets/dataseek/ptbr-books-publicos | CC0 permite reutilização ampla, inclusive comercial; sem obrigação de atribuição pela CC0. | 28.245 linhas; 355.905.094 caracteres; cartão estima 79,09M tokens a 4,5 caracteres/token. Estimativa do cartão, não BPE medido. | O cartão diz que não houve limpeza de PII; nomes, e-mails, telefones e URLs podem existir. Origem descrita como livros de domínio público, mas autor/ano/edição por linha não foi verificado. Dedup contra corpus BACH não medida. | QUARENTENA: licença agregada clara, mas proveniência obra a obra e PII precisam ser verificadas. |
| Dataseek DOU DO1/DO1E | Cartão declara CC0-1.0, origem INLABS/Imprensa Nacional e fundamenta domínio público em atos oficiais federais (Lei 9.610/98, art. 8º, I). https://huggingface.co/datasets/dataseek/ptbr-dou ; upstream https://inlabs.in.gov.br/ | CC0 e a natureza dos atos oficiais indicados permitem reutilização comercial/adaptação; sem obrigação de atribuição pela CC0. | 20.124 linhas; 75.633.413 caracteres; cartão estima 16,81M tokens a 4,5 caracteres/token. Estimativa do cartão, não BPE medido. | O cartão declara que não houve PII scrubbing e admite nomes, e-mails, telefones e URLs. Atos oficiais podem conter dados pessoais incidentalmente. Dedup não medida. | LIBERAR para ingestão controlada em quarentena, após hash; treino só depois de filtro PII, verificação de origem e dedup. |
| SciELO PT-BR / direto | SciELO Publishing Schema exige licença por artigo em permissions/license com URL exata, incluindo CC-BY e variantes NC/ND. https://scielo.readthedocs.io/projects/scielo-publishing-schema/pt-br/latest/tagset/elemento-license.html | CC BY 4.0 permite uso comercial/adaptação com atribuição; NC não atende; ND impede adaptação licenciada. Não há licença agregada única. | Plano citava ~1,18B tokens agregados; volume elegível não medido após filtro por artigo. | PII em artigos, dados de participantes, material de terceiros, figuras/tabelas e versões duplicadas precisam de controle. | QUARENTENA por artigo. Só CC0/CC BY explícito no XML oficial; excluir NC, ND, licença ausente e terceiros não resolvidos. |
| eduCAPES | Licenças variam por recurso; não foi localizada evidência única que autorize uso comercial de todo o acervo. | Treino comercial e checkpoints não confirmados no nível do repositório. | Sem total elegível verificado; tokens não estimados. | Direitos de autores, materiais incorporados, PII e duplicatas variam por item. | QUARENTENA até validar licença exata e direitos de cada recurso. |
| Tatoeba — frases CC0 | Documentação informa que contribuições são por padrão CC BY 2.0; CC0 exige acesso habilitado e só se aplica a frases originais do contribuidor, não traduções nem áudio. https://en.wiki.tatoeba.org/articles/show/cc0-contributions | Frases originais efetivamente marcadas CC0 podem ser usadas comercialmente/adaptadas. Não presumir CC0 para o corpus inteiro. | Volume atual do subset CC0 pt-BR não confirmado; tokens não estimados. | Filtrar por idioma, autoria original e licença por sentença; remover identificadores desnecessários e deduplicar frases/traduções. | QUARENTENA até confirmar acesso, export exato e licença por sentença. |
| Wikidata — dados estruturados | Política oficial: namespaces main, Property, Lexeme e EntitySchema sob CC0; texto em outros namespaces sob CC BY-SA 4.0. https://www.wikidata.org/wiki/Wikidata:Licensing | CC0 permite uso comercial e redistribuição; CC BY-SA tem atribuição/share-alike e não deve ser misturada indiscriminadamente. | Volume PT-BR extraído não medido; não é corpus narrativo e tokens elegíveis não calculados. | Filtrar estritamente namespaces CC0; dados sobre pessoas vivas exigem minimização. Duplicação com Wikipédia e outras bases é provável e não medida. | LIBERAR para extração restrita CC0; não copiar namespaces CC BY-SA; usar como léxico/relações. |
| Unicode CLDR pt/pt_BR | Política oficial informa que dados/software Unicode são geralmente licenciados sob Unicode License v3. https://unicode.org/policies/licensing_policy.html ; dados CLDR: https://unicode.org/reports/tr35/ | Licença permissiva, uso comercial e redistribuição com avisos/atribuição exigidos. | Volume pequeno, sem contagem de tokens; não material para escala de pré-treino. | Dados estruturados de locale; risco baixo de PII, não é diálogo. | LIBERAR como recurso auxiliar, mantendo avisos da Unicode License v3; não contar como corpus de escala. |
| Mozilla Common Voice — texto pt-BR | Termos oficiais efetivos em 31/10/2025 dizem que datasets são CC0 e acessados exclusivamente via Mozilla Data Collective; pedem que não sejam republicados, espelhados ou distribuídos fora do MDC. https://commonvoice.mozilla.org/mcx/terms ; https://common-voice.github.io/common-voice-docs/en/datasets/ | CC0 permite uso amplo; observar acesso/distribuição pelo MDC e não espelhar o dataset. Treinar com texto e distribuir checkpoints não é redistribuir o dataset, mas não expor sentenças/áudios em artefatos. | Quantidade exata de texto pt-BR da versão atual não obtida; tokens não estimados. | Termos proíbem tentar identificar falantes. Excluir IDs/metadados pessoais e áudio se o escopo for texto. Verificar versão e licença específica no MDC. | LIBERAR condicionalmente para acesso via MDC, somente texto pt-BR da versão confirmada, sem identificação de falantes e sem espelhar/republicar o conjunto. |
| OPUS / CAPES | Cartão OPUS informa CC BY 4.0, ~240 mil documentos e 77,56M tokens para corpus paralelo PT-EN de resumos CAPES. https://opus.nlpl.eu/datasets/CAPES | CC BY permite uso comercial/adaptação com atribuição, mas o cartão não prova que cada resumo subjacente foi licenciado pelo autor/titular para redistribuição e treino. | 77,56M tokens declarados para o corpus paralelo total; não é contagem PT-BR elegível isolada. | Resumos de teses/dissertações têm autores e podem ter restrições próprias; alinhamento pode replicar texto/versões. | QUARENTENA até prova de direitos dos resumos subjacentes e escopo da licença no arquivo exato. |
| Pirá / PIRA | Repositório C4AI declara CC BY 4.0. https://github.com/C4AI/Pira ; licença: https://creativecommons.org/licenses/by/4.0/ | CC BY permite uso comercial/adaptação no seu escopo, mas a documentação menciona textos de apoio, traduções automáticas e material obtido via Scopus/relatórios ONU. Não está provado que todos os textos de apoio têm a mesma licença. | 2.258 conjuntos QA declarados; tokens não publicados/medidos. | Crowdsourcing e avaliações humanas; verificar dados pessoais/consentimento; separar QA original, paráfrases automáticas, textos de apoio e terceiros. | QUARENTENA por componente. QA original pode ser reavaliado separadamente; textos de apoio Scopus/terceiros bloqueados até licença individual. |
| Cornell Movie Dialogs / MovieDlgPT-BR | Repositório derivado declara CC BY 4.0 para arquivos processados, mas se baseia em diálogos extraídos de roteiros de filmes. Página Cornell não concede licença dos roteiros. https://github.com/lucsantana/movieDlgPT-BR ; https://www.cs.cornell.edu/~cristian/Cornell_Movie-Dialogs_Corpus.html | CC BY do repositório derivado não comprova autoridade para relicenciar falas de roteiros protegidos. Permissão comercial/treino/checkpoints do material subjacente não demonstrada. | Cornell declara 220.579 trocas, 304.713 enunciados, 617 filmes; subset PT-BR não verificado. | Roteiros/filmes protegidos, nomes de personagens e metadados; risco de memorização e duplicação. | REPROVAR na forma atual; reabrir apenas com autorização dos titulares ou prova de domínio público por obra. |
| BRATAO Corpus PT-BR v1 | Cartão declara ODC-By 1.0, 8.399.857 documentos, 17,9 GB, ~6,29B tokens estimados; fontes C4/FineWeb2 e 1.586.155 textos sintéticos de múltiplos LLMs. https://huggingface.co/datasets/bratao/corpus-ptbr-v1 | Licença geral não resolve termos das saídas sintéticas de modelos diferentes; o próprio cartão alerta que outputs podem estar sujeitos aos termos dos modelos e que uso para treinar concorrentes pode ser restringido. Autorização de checkpoints não é uniforme. | Cartão estima 6,29B tokens; não verificado localmente. Não usar para dimensionar corpus elegível. | Mistura fontes web e sintéticas; risco de direitos de terceiros, PII, conteúdo alucinado, duplicatas e contaminação por saídas de modelos. | QUARENTENA. Não baixar pacote inteiro. Exigir separação por subset, proveniência itemizada e liberação de direitos dos outputs. |
| C-ORAL-BRASIL / TalkBank | Não foi localizada nesta rodada declaração oficial de licença específica, versão e condições comerciais para o snapshot pretendido. | Sem prova de licença comercial e treino de LLM, não há permissão confirmada para checkpoints. | Não medido. | Transcrições podem conter dados pessoais, nomes e contexto identificável; exigem regras de consentimento e uso. | BLOQUEAR/QUARENTENA até documento oficial da licença exata e autorização comercial explícita. |
| OASST / OpenAssistant | Licença do dataset não resolve direitos de mensagens de terceiros, conteúdo citado, privacidade ou PII. Não foi feita validação itemizada da versão e termos de cada contribuição. | Autorização operacional suficiente para uso comercial/checkpoints no conjunto inteiro não confirmada. | Não medido nesta auditoria. | Mensagens de usuários, nomes, dados pessoais, conteúdo copiado e terceiros; exige revisão de conteúdo e privacidade. | QUARENTENA, conforme decisão anterior; não baixar nem treinar. |
| FutureBeeAI / fornecedores pagos | Não foi apresentado contrato, licença de amostra ou proposta vinculante para a BACH nesta auditoria. | Não presumir que compra/acesso dá direitos para pré-treino/SFT de LLM, uso comercial, adaptação e distribuição de checkpoints. | Sem lote adquirido ou volume contratado. | Contrato deve cobrir consentimento, direitos de locutores/transcritores, retenção, PII, sublicença e distribuição. | QUARENTENA; não contatar, amostrar ou comprar sem aprovação expressa de orçamento e contrato compatível. |

## Correção de estimativa Dataseek

Cartão dos livros: 355.905.094 caracteres e 79,09M tokens a 4,5 caracteres/token. Cartão do DOU: 75.633.413 caracteres e 16,81M tokens pelo mesmo fator.

- Caracteres declarados combinados: 431.538.507.
- Tokens estimados combinados pelo fator 4,5: aproximadamente 95,90M.
- Tokens BPE BACH medidos: 0 (nenhum arquivo baixado/tokenizado).
- Bytes baixados e hashes SHA-256 de amostras: 0.
- O total bruto não é total aprovado: livros seguem em quarentena por PII/proveniência; DOU passa apenas à ingestão controlada em quarentena e precisa de filtros.

## Resultado consolidado

- Fontes candidatas avaliadas documentalmente: 15.
- Liberadas apenas para ingestão controlada/recurso auxiliar: 4 (DOU, Wikidata CC0 estrito, CLDR e Common Voice condicionado ao MDC).
- Em quarentena: 10 (livros Dataseek, SciELO, eduCAPES, Tatoeba, OPUS/CAPES, Pirá, BRATAO, C-ORAL-BRASIL/TalkBank, OASST, FutureBeeAI).
- Reprovada na forma atual: 1 (MovieDlgPT-BR/Cornell, direitos dos roteiros subjacentes não demonstrados).
- Fontes não comerciais incorporadas: 0.
- Downloads de fontes candidatas: 0.
- Hashes de amostras: 0.
- Tokens BPE medidos: 0.
- Treinos iniciados: 0.

## Testes, isolamento e pendências

Alteração documental; não modifica scripts, notebooks, pesos, tokenizer, checkpoints, manifests operacionais, avaliação 200 ou 31 casos congelados. Não altera PR #351 nem sessão Kaggle.

A CI do PR #352 deve executar os testes existentes de auditoria dos diálogos, normalização em quarentena e comparador pareado. Testes verdes validam scripts/fixtures, não liberam fontes, não aprovam naturalidade e não demonstram aprendizagem neural.

O candidato corrigido dos 500 diálogos permanece em quarentena até conferência de naturalidade. Inventário de revisão independente permanece 44 documentos, 132 slots e 0 pareceres independentes.

## Referências consultadas

- Dataseek livros: https://huggingface.co/datasets/dataseek/ptbr-books-publicos
- Dataseek DOU: https://huggingface.co/datasets/dataseek/ptbr-dou
- SciELO schema: https://scielo.readthedocs.io/projects/scielo-publishing-schema/pt-br/latest/tagset/elemento-license.html
- Tatoeba CC0: https://en.wiki.tatoeba.org/articles/show/cc0-contributions
- Wikidata: https://www.wikidata.org/wiki/Wikidata:Licensing
- Unicode: https://unicode.org/policies/licensing_policy.html
- Common Voice: https://commonvoice.mozilla.org/mcx/terms
- OPUS CAPES: https://opus.nlpl.eu/datasets/CAPES
- Pirá: https://github.com/C4AI/Pira
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- MovieDlgPT-BR: https://github.com/lucsantana/movieDlgPT-BR
- Cornell Movie Dialogs: https://www.cs.cornell.edu/~cristian/Cornell_Movie-Dialogs_Corpus.html
- BRATAO: https://huggingface.co/datasets/bratao/corpus-ptbr-v1
