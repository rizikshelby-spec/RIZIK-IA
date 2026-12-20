# Módulos e Interfaces – Implementação Interna (BACH / RIZIK-IA)

## Estrutura de pastas sugerida (tudo interno)

```
/core
  /causal
    world_graph.js          # Grafo causal explícito
    simulator.js            # Simulação de consequências
  /memory
    episodic.js
    semantic.js
    consolidation.js
  /agency
    planner.js              # Planejamento hierárquico
    metacognition.js        # Avaliação de confiança
  /social
    theory_of_mind.js
    pragmatics.js
  /alignment
    value_rules.js
    audit_trail.js
  /runtime
    bach_interface.js       # Único ponto de acesso ao runtime próprio
```

## Regras de implementação

1. **Nenhuma importação de modelo externo**.
2. **Nenhuma chamada HTTP para API de IA**.
3. Toda atualização de estado (memória, grafo, regras) passa por função de aprovação interna.
4. Metacognição é obrigatória antes de respostas de alta confiança.
5. Logs de decisão são sempre gerados para interpretabilidade.

## Pseudocódigo – Planejador Hierárquico (exemplo)

```
função planejar(meta_abstrata):
  se metacognition.confianca_baixa(meta_abstrata):
    retornar "preciso de mais informações ou revisão"
  
  sub_metas = decompor_internamente(meta_abstrata)
  para cada sub_meta:
    resultado = executar_com_simulacao_causal(sub_meta)
    se resultado.falhou:
      corrigir_rota(sub_meta)
  retornar plano_executado
```

## Pseudocódigo – Memória Contínua

```
função atualizar_memoria(experiencia):
  se nao aprovada(experiencia):
    descartar
  episodic.registrar(experiencia)
  se consolidavel(experiencia):
    semantic.atualizar_com_revisao(experiencia)
```

---

Este arquivo complementa a arquitetura principal. Ambos estão prontos para integração no repositório RIZIK-IA.
