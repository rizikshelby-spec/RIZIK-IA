# BACH-Qwen3 — proveniência e preservação

## Três artefatos diferentes

1. **Base original Qwen:** Qwen/Qwen3-0.6B, revisão imutável c1899de289a04d12100db370d81485cdf75e47ca, licença declarada Apache-2.0. Contém o checkpoint model.safetensors, tokenizer e configurações originais.
2. **Conversão de produção:** lmstudio-community/Qwen3-0.6B-GGUF, revisão 3334d820ab76652cf6e242d7c6302b10f0951f23, arquivo Qwen3-0.6B-Q4_K_M.gguf. O SHA-256 está registrado no manifesto e é verificado pelo Dockerfile do gateway.
3. **Componentes próprios BACH:** adaptador, prompt do sistema, memória, RAG, avaliação, ferramentas e integração de servidor. Eles não alteram a autoria dos pesos Qwen.

## Preservar uma cópia verificável

Na raiz do repositório, execute:

    bash scripts/preservar_qwen3_original.sh ./qwen3-preserved

Isso baixa o snapshot oficial na revisão fixa e valida os SHA-256 conhecidos dos pesos originais e do tokenizer. Os outros arquivos também recebem SHA-256 local, reunidos em SHA256SUMS.

Para incluir também o GGUF exato que está implantado:

    bash scripts/preservar_qwen3_original.sh ./qwen3-preserved --include-deployed-gguf

O conjunto pode ocupar cerca de 2 GB. Não faça commit dos binários no Git: guarde a cópia em armazenamento próprio, com o snapshot-manifest.json e SHA256SUMS.

## Linha de base real

Execute o workflow **Baseline real do Qwen3 remoto**. Ele envia os nove casos do benchmark PT-BR ao gateway implantado, usando o adaptador de mensagens BACH, registra latência, respostas, cobertura dos requisitos, repetição, sinais de português e uso de evidências. O resultado fica disponível como artefato da execução por 14 dias.

A pontuação automática é diagnóstica. A qualidade de raciocínio, matemática, programação, coerência e gramática ainda exige revisão humana. Não use essas respostas como dados de treinamento.

## Limitações de reprodutibilidade já identificadas

- O Dockerfile implantado fixa o SHA-256 do GGUF, mas o URL de download usa o alias mutável main. A verificação impede aceitar bytes diferentes; mesmo assim, a próxima alteração controlada deve fixar o URL na revisão imutável do repositório GGUF.
- A imagem base ghcr.io/ggml-org/llama.cpp:server usa uma tag, não um digest. O digest exato da imagem atualmente implantada não foi exposto pelos metadados disponíveis.
- O serviço está em Render remoto e depende de internet; o modelo não está rodando localmente no iPhone.
- Nenhum peso foi modificado e nenhum fine-tuning foi iniciado.


## Baseline v2 do comportamento BACH (19/12/2026)

- Relatório: `avaliacao/baselines/qwen3-remote-2026-12-19-v2.json`.
- A avaliação integrada BACH + Qwen3 respondeu 9/9 casos e passou em 5/9 (55,56%), ante 3/9 (33,33%) no v1.
- Cobertura dos termos exigidos: 58,82% (v1: 52,94%).
- Uma fonte RAG foi validada corretamente, com citação `[K1]`; 3 casos foram resolvidos por ferramentas locais (calendário e calculadora); nenhum código foi marcado como truncado.
- Pendências visíveis: recuperar fatos do histórico longo e prazo combinado, cumprir integralmente o contrato da função de código, e melhorar a naturalidade da resposta em português.
- Média das respostas geradas pelo Qwen: 37,5 segundos; as ferramentas locais não consumiram inferência do modelo.
- Sem revisão humana nesta rodada. A taxa automática é diagnóstica e não promove o modelo.
