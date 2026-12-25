# Auditoria do caminho solo BACH — corpus, OASST e dimensionamento

Data: 25/12/2026
Estado: diagnóstico técnico reproduzível; nenhum treino iniciado.

## 1. Corpus solo atual — reconstruído e recontado

Base analisada:
- 28 textos Gutenberg fornecidos no ZIP do proprietário.
- 3 reconstruções adicionais: O Atheneu, Innocencia e Ubirajara.
- 11 textos de atos oficiais extraídos do pacote de revisão.
- Exclusões mantidas: O Guarany, volumes 1 e 2 (reserva de direitos da edição registrada anteriormente) e Obras poéticas de Gregório de Matos (atribuição/biografia editorial ainda pendente).
- Resultado: 28 textos literários + 11 atos oficiais = 39 documentos candidatos.

### Reconstrução dos três textos ausentes

| Obra | SHA-256 bruto histórico | SHA-256 limpo histórico | Resultado atual |
|---|---|---|---|
| O Atheneu (PG-68541) | 6823430573966358842c539f23d951dbc55c26eba9c484a6f6713c8dadf5efe1 | 9e8c1f95a7736ddd2bb47590c348e19d09366cc8753366ee787e55689096cd51 | Bruto e limpo coincidem; reconstrução exata |
| Innocencia (PG-68635) | 56e2179bc78ad6d6102148720c0b69ac4382a333ac7618eb476fe52bacd6a675 | 4f663ce46e0d0ca1c8ac84bbbf8dfa38c049cac2bc7ac7ac3450215550dc7ed3 | Bruto e limpo coincidem; reconstrução exata |
| Ubirajara (PG-38496) | 89f3f49b1803bf1ee4761bfaa86a5c24ad92c4843b84fde403eb97478acd31bb | c850a9839a208451070d007292e4384a8bc7b19dd5db953f8f684825adc949a5 | Bruto coincide; texto limpo atual é snapshot novo, hash histórico preservado |

O primeiro snapshot de Ubirajara continha um bloco de créditos de transcrição do Project Gutenberg no início. A versão corrigida do script remove esse bloco antes de produzir o novo snapshot. A nova execução desse script no GitHub Actions está aguardando aprovação da execução do workflow; não declarar o snapshot corrigido como persistido no repositório até a conclusão.

## 2. Integridade e volume textual

Contagem local dos 39 arquivos candidatos:
- 39 documentos.
- 10.099.635 caracteres e 10.349.678 bytes nos arquivos exatos do pacote.
- 4.003.766 tokens BPE com o tokenizer preservado atual (Byte-BPE v2, vocabulário 2.048, EOS 2.047).
- Tokenizer utilizado na contagem: `artifacts/bach-core/tokenizer.json` do checkpoint preservado; vocabulário 2.048 e EOS 2.047.

A contagem acima é exata para o tokenizer preservado atual, não para o tokenizer que será treinado novamente no novo conjunto. O novo tokenizer deve ser treinado somente com o split de treino e o preflight deve repetir a contagem antes de liberar o otimizador.

## 3. Diversidade de autoria

Nos 28 textos literários:
- 12 autores.
- Machado de Assis representa 43,54% dos tokens literários do conjunto completo.
- O conjunto completo fica abaixo do limite de concentração de 50%, mas isso não garante que qualquer split de treino passe.

### Split diagnóstico por autor (proposta, ainda não gravada)

- Treino: todos os atos oficiais + autores Machado de Assis, Lima Barreto, Aluísio Azevedo, Antônio Gonçalves Dias, Visconde de Taunay, Júlia Lopes de Almeida, Raul Pompéia, João Marques de Carvalho e Henrique Coelho Netto.
- Validação: Bernardo Guimarães e Affonso Celso.
- Teste: José Martiniano de Alencar.

Contagens sob o tokenizer preservado:
- Treino: 35 documentos, 3.671.175 tokens.
- Validação: 2 documentos, 172.344 tokens.
- Teste: 2 documentos, 160.247 tokens.
- Machado no treino literário: 48,53% dos tokens literários de treino.
- Nenhum autor literário cruza os três splits.

Esse split passa matematicamente pelo limite atual de concentração de 50%, mas os holdouts são pequenos em número de documentos e o limite é apertado. Deve ser tratado como diagnóstico, não como split final aprovado. A expansão com novos autores continua necessária para criar validação e teste mais robustos.

## 4. Dimensionamento inicial do Transformer próprio

O checkpoint preservado atual tem 2.215.296 parâmetros, BPE 2.048, contexto 220, largura 192, quatro camadas e seis cabeças. O corpus atual não sustenta essa configuração sob a regra experimental de 20 tokens de treino por parâmetro.

Candidato conservador para o primeiro experimento:
- vocabulário: 2.048;
- contexto: 220;
- largura: 40;
- camadas: 2;
- cabeças: 4;
- parâmetros calculados pela implementação atual: 130.240;
- razão preliminar com 3.671.175 tokens de treino: 28,19 tokens/parâmetro.

A configuração de largura 48 teria 165.504 parâmetros e aproximadamente 22,18 tokens/parâmetro, mas oferece menos margem. A recomendação técnica provisória é largura 40, duas camadas e quatro cabeças. Nenhum peso foi criado ou treinado. O número final depende da nova tokenização, do split final e do preflight estrito.

## 5. OASST1 + OASST2 — filtro automático executado

Execução: GitHub Actions run 51719593816, conclusão success.
Artefato de quarentena: bach-oasst-solo-quarantine-audit.

- Linhas lidas: 224.012.
- Caminhos de conversa elegíveis após filtros: 411.
- Mensagens elegíveis: 1.038.
- Pares humanos de preferência: 779 (mantidos separados do SFT).
- Autores-alvo de respostas: 63.
- Árvores de conversa elegíveis: 277.
- Componentes independentes de autoria: 5.
- Maior componente: 273 das 277 árvores.
- IDs individuais de usuários não foram exportados.
- 3 ocorrências de e-mail foram removidas no resultado final retido; filtros por dataset também registraram remoções adicionais de e-mail e telefone.

Bloqueio: um componente conecta quase todas as árvores. Isso torna a divisão por autoria independente muito frágil. Além disso, filtro automático por padrões não prova ausência de todo dado pessoal. O manifesto continua com permissões de treino e uso comercial false, revisão jurídica false, e nenhum treinamento iniciado. OASST permanece em quarentena; não entra no treino/SFT agora.

## 6. Expansão adicional por novos autores

Candidatos registrados em triagem separada:
- Agostinho Marques Perdigão Malheiro — PG-22044; autor morreu em 1881; obra histórica de 1850.
- Joaquim Manuel de Macedo — A Moreninha, 4ª edição de 1860; autor morreu em 1882; há scan mecânico da BBM Digital marcado como domínio público.
- Euclides da Cunha — Os Sertões, edição de referência de 1902; autor morreu em 1909; há scan da 3ª edição de 1905 da BBM Digital, marcado como domínio público.
- Maria Firmina dos Reis — Úrsula, edição original de 1859; autora morreu em 1917; há scan original com Public Domain Mark 1.0.
- Álvares de Azevedo — Obras de 1862, incluindo material de Lira dos Vinte Anos; autor morreu em 1852; scans públicos disponíveis, mas é preciso separar os poemas de biografia e notas de Jacy Monteiro.
- Castro Alves — Espumas Flutuantes, edição de 1913; autor morreu em 1871, mas a edição mistura poemas, traduções e textos de terceiros; manter em HOLD até separar e verificar cada parte.

Os dados bibliográficos e datas de falecimento estão documentados nas fontes oficiais citadas na nota de triagem. As páginas de transcrição do Wikisource indicam CC BY-SA 4.0 para o texto transcrito; isso não deve ser confundido com o domínio público da obra subjacente. Para A Moreninha, Úrsula e Os Sertões, usar os scans mecânicos identificados como domínio público e executar OCR/auditoria própria, sem copiar a transcrição CC BY-SA. Para Álvares de Azevedo, excluir material editorial e notas não escritas pelo autor. Nenhum candidato novo foi baixado ou incorporado ao corpus.

## 7. Estado final desta execução

- 2 reconstruções Gutenberg exatas confirmadas.
- Ubirajara tem hash bruto histórico confirmado e exige novo snapshot limpo, preservando o hash histórico.
- 39 documentos candidatos recontados com o tokenizer preservado.
- 12 autores literários na base atual.
- Split diagnóstico encontrado, mas holdouts pequenos e concentração de treino próxima ao limite.
- Primeiro modelo experimental proposto: 130.240 parâmetros; não treinado.
- OASST filtrado e mantido em quarentena.
- Nenhum corpus ativo, tokenizer, peso ou checkpoint alterado.
- Nenhum pré-treino ou SFT iniciado.
