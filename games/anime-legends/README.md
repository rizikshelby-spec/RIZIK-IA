# ANIME LEGENDS

Jogo de ação e aventura 3D original, com câmera em terceira pessoa, exploração, história e combate. Projeto preparado para Windows, Android e iOS usando Unity.

## Estado atual

**Fundação inicial — não é ainda um jogo final nem um APK/IPA pronto.** Esta pasta contém um projeto Unity inicial com arena gerada por código, movimentação, câmera, combate básico, inimigos, cristais colecionáveis e controles touch.

## Ferramentas

- Unity **6000.6.12f1 (Unity 6.7 LTS)**.
- Template 3D (Built-In Render Pipeline) para manter a primeira versão leve.
- C#.
- Git para histórico e colaboração.

## Abrir o projeto

1. Instale o Unity Hub e a versão Unity 6000.6.12f1.
2. No Unity Hub, escolha **Add > Add project from disk** e selecione a pasta `UnityProject`.
3. Aguarde o Unity importar os scripts.
4. No Editor, use **ANIME LEGENDS > Gerar arena jogável**.
5. Abra `Assets/Scenes/AnimeLegendsPrototype.unity` e pressione Play.

O menu gera uma cena de protótipo com cenário e personagem por primitivas 3D, sem depender de modelos externos.

## Controles

**PC**
- WASD ou setas: mover.
- J ou botão esquerdo do mouse: golpe.
- Espaço: esquiva.
- K: rajada de energia.
- R: carregar energia.

**Android/iOS**
- Analógico virtual no lado esquerdo.
- Botões de golpe, esquiva e rajada no lado direito.
- Botão de energia para carregar.

## Build

No Unity, abra **File > Build Profiles**:
- Windows: adicione o módulo Windows Build Support e gere um executável.
- Android: instale Android Build Support (SDK/NDK/OpenJDK) e gere APK/AAB.
- iOS: instale iOS Build Support, gere o projeto Xcode e finalize a compilação no macOS com Xcode.

A compilação iOS exige a etapa final no macOS/Xcode. O iPhone pode testar uma build instalada, mas não substitui o ambiente de compilação.

## Direção criativa

O universo usará personagens, nomes, roupas, poderes e locais originais. A inspiração é o gênero de batalhas de anime; personagens e marcas de animes existentes não serão copiados sem licença.

## Próximas etapas

1. Validar o protótipo no Editor e corrigir erros.
2. Adicionar animações e modelos 3D originais.
3. Construir a primeira região do mundo aberto e a missão inicial.
4. Evoluir o sistema de combos, energia, inimigos e chefes.
5. Configurar builds e testes em Windows, Android e iOS.
