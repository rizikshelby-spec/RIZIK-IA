# Relatório de testes da BACH — 25 de dezembro de 2026

Texto simples, para acompanhar pelo leitor de tela.
Testes rodados por Muse, com autorização de Rizik, sobre a branch principal b412d77.

## Resultado geral

Arquivos de teste executados: 93, em scripts/testar_*.
Passaram: 93, depois de instalar as dependências do ambiente e corrigir um erro real.
Validações extras também passaram: validar_bach.mjs, auditar_modulos.mjs, avaliar_rag.mjs, avaliar_generalizacao_independente.mjs e validar_corpus.py com bloqueio de treino esperado.
Compilação de todos os arquivos Python e checagem de sintaxe de todos os JavaScript da raiz: sem erro.
A avaliação oficial dos 31 casos congelados não foi rodada.

## Erro real encontrado e corrigido

scripts/testar_paridade_bpe_python_js.py usava a flag --experimental-default-type=module ao chamar o Node.
Essa flag foi removida no Node 23 em diante, e o teste quebrava com exit code 9 em Node novo.
Correção: remover a flag. A flag --input-type=module, que já estava no comando, basta para tratar o código como módulo.
Depois da correção, o teste de paridade do tokenizador BPE entre Python e JavaScript passa.

## Falhas que eram ambiente, não erro do código

Onze testes precisavam de PyTorch, que não estava instalado. Com PyTorch de CPU, NumPy, ONNX e ONNX Runtime instalados, todos passaram, incluindo motor generativo, treino de conversas, generalização neural e integração preflight-motor.
Um teste precisava da biblioteca requests. Instalada, passou.
O teste do site precisava de Playwright e Chromium. Instalados e rodando contra o site servido localmente, passou sem erros de página, sem erros de console e sem requisições externas de IA. Contra o endereço público, a rede deste ambiente bloqueou o acesso, o que é limitação do ambiente, não do site.
Um arquivo, testar_candidatos_revisao.py, é script executável e não teste unitário. Rodado do jeito certo, passou.
Um teste, testar_linguagem_ptbr.mjs, só falhava com a flag antiga do Node. Sem a flag, passa.

## Bloqueios esperados, que são comportamento correto

O corpus conversacional continua bloqueado para treinamento, como esperado: licença não aprovada e isolamento independente não demonstrado.
O preflight estrito continua barrando o que deve barrar. Nenhum gate foi afrouxado para teste passar.
Nenhum parecer independente foi inventado. O histórico continua: 0 concluídos.

## Erros que afetam a conversa da BACH

Tokenizador: o erro corrigido era justamente no teste de paridade do tokenizador BPE entre Python e JavaScript. Tokenizador divergente entre treino e uso quebra a conversa, porque o modelo recebe códigos diferentes dos que aprendeu. Agora o teste roda em Node novo e confirma a paridade, incluindo EOS, segmentos e rejeição de códigos inválidos.
Runtime: testar_runtime_bach.js passou, incluindo fronteiras BPE do SFT e resolução de arquivos ONNX.
Motor generativo e EOS: testar_motor_generativo.py passou inteiro, incluindo exportação ONNX e cache incremental.
SFT e treino de conversas: testar_treino_conversas.py, testar_treinar_conversas.py, testar_orcamento_contexto.py e testar_prompt_context_neural.py passaram.
Site e chat real: testar_site_bach.mjs passou localmente, exercitando o chat, sem erros de página ou console.

O que ainda dificulta a BACH conversar bem não é erro de código nos testes: é dado e escala.
O modelo atual foi treinado com pouco dado autorizado, o corpus conversacional está bloqueado e a qualidade medida antes foi baixa.
A próxima fase é a do caminho solo: corpus com licença clara em escala, SFT filtrado, modelo do tamanho que os dados sustentam, treino medido e só depois expansão de capacidades.
