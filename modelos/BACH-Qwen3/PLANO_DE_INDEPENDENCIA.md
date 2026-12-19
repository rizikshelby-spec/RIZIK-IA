# BACH-Qwen3 — plano de independência do cérebro

**Estado:** planejamento técnico; nenhum peso foi alterado e nenhum treinamento foi iniciado.  
**Base atualmente implantada:** Qwen3-0.6B, quantização Q4_K_M no gateway remoto.  
**Objetivo:** criar uma variante derivada, identificável e mantida pelo projeto BACH, sem API comercial de IA.

## 1. O que é nosso e o que continua sendo da base

A BACH controla o adaptador de conversa, a memória, o RAG, as ferramentas, os prompts, os testes, o servidor e os futuros adaptadores/pesos derivados. O checkpoint original Qwen3 continua sendo obra do projeto Qwen/Alibaba e deve manter atribuição e licença.

A ficha oficial de Qwen3-0.6B declara Apache-2.0. O repositório oficial Qwen3 declara que seus modelos de pesos abertos usam Apache 2.0. A redistribuição e a criação de derivados devem preservar os avisos e cumprir o texto da licença.

- Modelo-base: https://huggingface.co/Qwen/Qwen3-0.6B
- Projeto upstream: https://github.com/QwenLM/Qwen3
- Licença declarada pela ficha do modelo: Apache-2.0.
- A versão implantada é quantizada Q4_K_M; a quantização não transforma os pesos upstream em autoria original da BACH.

## 2. Alvo de produto

Nome de trabalho: **BACH-Qwen3-0.6B** (variante derivada; nome final só após revisão de licença e artefatos).

O modelo derivado deve ter:
- comportamento conversacional PT-BR consistente;
- melhor continuidade multi-turno e obediência a contexto;
- raciocínio matemático e resolução verificável de problemas;
- geração e depuração de código;
- honestidade sobre incerteza e fontes;
- integração nativa com a memória e RAG da BACH, sem misturar memória episódica com evidência factual.

## 3. Plano de execução por fases

### Fase A — proveniência e reprodutibilidade (agora)
- Registrar model ID, revisão imutável, hashes dos pesos/tokenizer/config, licença e origem de cada arquivo.
- Preservar o checkpoint upstream intacto e somente leitura.
- Registrar runtime, quantização, parâmetros de geração, hardware e limites de contexto.
- Criar um manifesto por experimento; nenhum artefato sem origem verificável pode ser promovido.

### Fase B — avaliação de base (antes de qualquer ajuste)
- Executar o benchmark independente PT-BR contra o Qwen3 implantado.
- Guardar prompts, respostas brutas, versão do servidor e parâmetros.
- Medir continuidade, recuperação de memória entre sessões, raciocínio, matemática, programação, repetição, coerência, português e afirmações sem suporte.
- Separar recuperação de fonte (RAG) de qualidade factual da resposta.
- Revisão humana cega para os casos em que heurísticas não bastam.

### Fase C — dados autorizados e adaptação
**Bloqueada até aprovação formal dos dados e dos gates HARUNEXA.**
- Selecionar somente exemplos próprios ou com direitos/licenças documentados.
- Excluir dados sintéticos de outras IAs, material privado, duplicações e famílias contaminadas entre treino/validação/teste.
- Fazer primeiro um experimento LoRA/QLoRA reproduzível, mantendo o checkpoint-base intacto.
- Comparar base e adaptador nos mesmos testes; rejeitar regressões, esquecimento e sobreajuste.
- Só depois considerar merge/exportação para um novo checkpoint derivado.

### Fase D — independência progressiva
- Manter BACH-Qwen3 como derivado transparente enquanto for útil.
- Desenvolver em paralelo o BACHGPT/HARUNEXA pré-treinado do zero com corpus legalmente aprovado e avaliação independente.
- Um modelo treinado do zero será a rota para remover a dependência dos pesos Qwen; não se deve chamar um fine-tune de Qwen de modelo totalmente original.

## 4. Gates obrigatórios

Nenhum treino/adaptação pode começar enquanto qualquer item abaixo estiver pendente:
1. Auditoria de direitos/licenças por documento e proveniência dos dados aprovada.
2. Duplicações, famílias de origem e vazamento entre splits controlados.
3. Diversidade mínima por categoria e bloqueio automático de categorias insuficientes.
4. Benchmark independente congelado, sem dados de treino.
5. CI, reprodutibilidade e revisão humana aprovados.
6. Checkpoint-base, tokenizer e manifesto preservados por hash.

Nenhum checkpoint será promovido por apenas passar em testes de sintaxe ou CI. A aprovação exige melhora mensurável sem regressões críticas.

## 5. Critério de propriedade honesta

A BACH pode manter e distribuir uma variante derivada conforme Apache-2.0, com atribuição e avisos. A autoria integral dos pesos só será afirmada para um modelo cujos pesos sejam treinados do zero pelo projeto, com dados e pipeline próprios e documentação de proveniência. Código, marca, memória, RAG e ferramentas da BACH são componentes separados dos direitos sobre o modelo-base.

## 6. Estado atual

- Qwen3-0.6B permanece como cérebro remoto já implantado.
- O serviço remoto depende de internet; ainda não é execução local no iPhone.
- Nenhum novo treino foi iniciado.
- Nenhum peso, tokenizer ou checkpoint existente foi sobrescrito.
- Próximo passo permitido: capturar baseline reproduzível do modelo servido e completar o manifesto de proveniência antes de planejar qualquer adaptação.
