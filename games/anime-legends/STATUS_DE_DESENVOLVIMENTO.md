# ANIME LEGENDS — Estado real do desenvolvimento

**Data do registro:** 22/12/2026  
**Branch:** `anime-legends`  
**Projeto:** `games/anime-legends/UnityProject`  
**Editor definido:** Unity 6000.3.31f1 — Unity 6.3 LTS  
**Destino:** Windows, Android e iOS

## O que já foi registrado no repositório

### Direção e planejamento
- GDD com história original de Asterra, regiões, exploração, party de quatro, combate, poderes, progressão e critérios de aceite.
- Arquitetura técnica com módulos de jogo, dados por ScriptableObjects, carregamento de regiões, save local e orçamento de performance.
- Primeira região desenhada como vertical slice: Vale de Aurória.
- Direção de IP original: não reutilizar personagens, nomes, mapas, músicas, modelos ou outros assets de Genshin Impact/animes.

### Código de protótipo
- Inicializador que gera uma arena/vale simples a partir de primitivas 3D.
- Personagem básico, CharacterController e câmera orbital com tentativa de prevenção de colisão.
- Movimento com corrida, stamina, salto, planagem simples, escalada por marcador e nado em volume de água.
- Quatro definições provisórias de personagens e troca de integrante.
- Ataque básico, combo curto, esquiva, projétil elemental e seis forças com reações de protótipo.
- NPC guia Eira, missão inicial com coleta de cristais e derrota de inimigos, além de portal condicionado à conclusão.
- Inimigos simples que perseguem e atacam.
- Cristais colecionáveis e uma missão experimental.
- HUD de protótipo com joystick, arraste para câmera, botões touch e ajuste de Safe Area para telas com notch.
- Vila inicial com Eira, missão curta e portal que muda de estado quando a missão é concluída.
- Lago com volume de nado, penhasco marcado para escalada e movimento básico de corrida, salto e planagem.
- Equipe experimental de quatro personagens com troca e afinidades elementais.

## O que ainda NÃO está pronto

- **Não existe build APK, AAB, EXE ou IPA.**
- **O projeto ainda não foi aberto, compilado ou testado no Unity Editor nesta etapa.** As verificações feitas até aqui foram revisão estática dos arquivos e das ligações entre métodos; isso não prova compilação nem execução.
- A cena é um blockout gerado por primitivas; não tem arte, terreno, vegetação, personagens ou animações no nível visual de Genshin Impact.
- Os quatro membros ainda compartilham um modelo provisório; a troca muda o perfil/elemento e a cor, não troca modelos, rigs, animações e movesets completos.
- A história ainda é apenas um prólogo de missão simples; diálogos completos, inventário, equipamento, chefes, puzzles elaborados, domínios, save local, mapa funcional, viagem rápida e regiões streaming continuam pendentes.
- O URP está declarado como dependência, mas ainda é necessário criar e atribuir um URP Pipeline Asset em Graphics e Quality.
- O projeto ainda usa chamadas do Input Manager antigo e uGUI com StandaloneInputModule. O Input System está no manifest, mas a migração para Input Actions comuns a PC, gamepad e touch não foi concluída.
- A água, escalada, planagem e troca de personagens foram registradas em código, mas ainda precisam de teste dentro do Unity e ajuste de colisões, câmera e resposta dos controles.
- Sem validação de FPS, temperatura, bateria, consumo de memória, compatibilidade de controles ou estabilidade em aparelhos reais.

## Dependências alinhadas à linha LTS escolhida

- Unity 6000.3.31f1.
- URP 17.3.0 (pacote core da linha 6000.3).
- Input System 1.14.2 (versão liberada para 6000.3).
- Addressables 2.7.2 (versão liberada para 6000.3).
- uGUI fornecido como pacote core pelo Editor.

A seleção foi feita para evitar misturar pacotes destinados a linhas diferentes do Unity. A atualização 6000.3.31f1 foi publicada em 17/12/2026. O URP e o uGUI são pacotes core vinculados ao Editor; Addressables e Input System usam as versões liberadas para a linha 6000.3.

## Próxima ordem de trabalho

1. Abrir o projeto no Unity 6000.3.31f1, resolver pacotes e criar/atribuir URP Asset.
2. Gerar a cena de protótipo e corrigir todos os erros da Console.
3. Migrar entrada para Input Actions e substituir o módulo legado de UI.
4. Validar câmera, colisão, escalada, nado, planagem, troca de personagem e reações no Editor.
5. Construir cenário autoral da primeira região, com escala, relevo, água, landmarks e caminho de exploração.
6. Adicionar modelos 3D, rigs, animações, VFX, áudio e UI real.
7. Implementar missão inicial, NPC, puzzle e chefe.
8. Criar save local e só então preparar builds experimentais para Windows, Android e iOS.
9. Medir e testar cada plataforma em hardware físico.

**Critério de honestidade:** não marcar um marco como concluído até haver evidência verificável de execução, teste ou build. Commit no GitHub significa que os arquivos foram registrados, não que o jogo já funciona.
