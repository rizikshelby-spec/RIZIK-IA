/* BACH AI 7.0 — CONHECIMENTO PRÁTICO COMPLETO (Estilo ChatGPT/Claude)
 * - Corrige falso positivo de "fazer" (Yamaha Fazer) e "preparar" em receitas/miojo.
 * - Adiciona receita de Miojo (clássico + turbinado) e reconhece "receitas de comidas" / "comida boa".
 */

const norm = t => String(t || "").slice(0, 800).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/\bcaburador\b/g, "carburador")
  .replace(/\bpeneu\b/g, "pneu")
  .replace(/\bem cada\b/g, "em casa")
  .replace(/\b(da )?onda\b/g, "$1honda")
  .replace(/\bniva esperanca\b/g, "nova esperanca")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function detectarVeiculoContexto(t, ctx = {}) {
  if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|cg\s*fan|honda\s*fan|biz|broz|bros|yamaha\s*fazer|fazer\s*\d+|factor|lander|xtz|cb\s*\d+|pcx|nmax|pop\s*110|xre|twister)\b/.test(t)) return "moto";
  if (/\b(carro|automovel|gol|uno|palio|celta|onix|hb20|civic|corolla|corsa|fusca|estepe|macaco|porta malas)\b/.test(t)) return "carro";
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  for (let i = h.length - 1; i >= Math.max(0, h.length - 10); i--) {
    const m = norm(h[i]?.text || "");
    if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|cg\s*fan|yamaha\s*fazer|fazer\s*\d+|factor|honda 150|150cc|160cc)\b/.test(m)) return "moto";
    if (/\b(carro|automovel|estepe|macaco)\b/.test(m)) return "carro";
  }
  return null;
}

/* ================= 1. SAÚDE & EMERGÊNCIAS ================= */

function tratarSaudeEmergencia(t) {
  if (/\b(casa caiu|desabou|desabamento|teto caiu|parede caiu|soterrad[oa]|esmagad[oa]|atropelad[oa]|acidente grave|nao respira|parou de respirar|inconsciente|desmaiou|convulsao|sangrando muito|hemorragia|choque eletrico|dor no peito|falta de ar intensa)\b/.test(t)) {
    return {
      texto:
        "🚨 **EMERGÊNCIA — AJA AGORA COM SEGURANÇA:**\n\n" +
        "**1. Ligue imediatamente para o socorro:**\n" +
        "• **193 — Corpo de Bombeiros** (desabamento, pessoas presas, risco estrutural)\n" +
        "• **192 — SAMU** (atendimento médico de urgência)\n\n" +
        "**2. Proteja a si mesmo antes de tudo:**\n" +
        "• **Não entre** nem tente levantar escombros grandes se paredes ou telhado ainda puderem cair.\n" +
        "• Se houver fio elétrico caído ou cheiro de gás, mantenha distância e avise o **193**.\n\n" +
        "**3. Cuidados com a vítima enquanto o resgate chega:**\n" +
        "• **NÃO puxe nem mova a pessoa** (risco de agravar fraturas ou lesão na coluna/pescoço), a menos que haja risco imediato de fogo ou novo desabamento.\n" +
        "• Converse com ela para mantê-la calma, verifique se está respirando e cubra para evitar frio.\n" +
        "• Se houver sangramento visível, pressione com um **pano limpo** de forma firme e contínua (não passe pó, café ou pomadas).\n" +
        "• Ao ligar, passe **endereço exato, ponto de referência** e diga se a pessoa está consciente.\n\n" +
        "Ele está consciente e respondendo agora?",
      origem: "🚨 emergência médica"
    };
  }

  if (/\b(braco|perna|ombro|punho|mao|pe|tornozelo|dedo|osso|clavicula|joelho)\b/.test(t) &&
      /\b(caiu|quebrou|fratura|fraturou|deslocou|luxacao|torceu|machucou|inchado|roxo|doendo muito|nao mexe)\b/.test(t)) {
    return {
      texto:
        "🩹 **Suspeita de Fratura ou Luxação — O que fazer agora:**\n\n" +
        "**🚨 Vá direto ao Pronto-Socorro / UPA ou ligue 192 (SAMU) se houver:**\n" +
        "• Osso aparente (fratura exposta), deformidade visível no membro ou dor insuportável.\n" +
        "• Mão ou dedos **frios, roxos, pálidos ou dormentes/formigando** (sinal de compressão vascular ou nervosa).\n\n" +
        "**✅ Primeiros cuidados seguros até chegar ao médico:**\n" +
        "1. **Não tente colocar o osso ou articulação no lugar** — isso pode romper nervos e vasos.\n" +
        "2. **Imobilize na posição em que está:** para o braço, apoie dobrado junto ao corpo usando uma tipoia improvisada (um lenço, camiseta ou faixa apoiando do punho ao pescoço) sem apertar demais.\n" +
        "3. **Gelo protegido:** aplique bolsa de gelo envolta em um pano (nunca direto na pele) por 15 minutos para reduzir dor e inchaço — se não houver ferida aberta.\n" +
        "4. **Não dê comida ou água** se houver chance de cirurgia de emergência logo em seguida.\n\n" +
        "O braço está inchado, torto ou ele consegue mexer os dedos normalmente?",
      origem: "🩺 primeiros socorros"
    };
  }

  if (/\b(queimadura|queimei|queimou)\b/.test(t) && !/\b(vela|bobina|fusivel|motor|placa|chuveiro)\b/.test(t)) {
    return {
      texto:
        "🔥 **Primeiros Socorros para Queimaduras:**\n\n" +
        "1. **Resfrie imediatamente** com **água corrente em temperatura ambiente/fria** por **15 a 20 minutos** (nunca use água gelada demais ou gelo direto).\n" +
        "2. **Retire anéis, relógios ou roupas** que não estejam grudadas na pele antes que inche.\n" +
        "3. **O que NÃO fazer:** nunca passe pasta de dente, manteiga, óleo, café ou clara de ovo — isso infecta e piora a lesão. **Não estoure bolhas.**\n" +
        "4. Cubra suavemente com gaze estéril ou plástico filme limpo sem apertar.\n" +
        "5. **Procure atendimento médico (UPA/192)** se a queimadura for grande (maior que a palma da mão), profunda (pele branca/escura sem dor), elétrica, química ou no rosto, mãos, pés ou genitais.",
      origem: "🩺 primeiros socorros"
    };
  }

  if (/\b(febre|gripe|resfriado|dor de garganta|dor de cabeca|enxaqueca|dengue|dor de barriga|diarreia|vomito|enjoo|pressao alta|pressao baixa|tontura)\b/.test(t) &&
      !/\b(carro|moto|computador)\b/.test(t)) {
    let tema = "sintomas gerais";
    let esp = "";
    if (/\bdengue\b/.test(t)) {
      tema = "suspeita de dengue";
      esp = "• **Hidratação intensa é o mais importante:** água, soro caseiro/oral, água de coco e sucos naturais.\n" +
        "• **NUNCA tome AAS (Aspirina), Ibuprofeno ou anti-inflamatórios** por conta própria em suspeita de dengue (aumentam risco de sangramento).\n" +
        "• **Sinais de alarme (vá ao hospital na hora):** dor abdominal forte e contínua, vômitos persistentes, tontura ao levantar, sangramento no nariz/gengiva ou cansaço extremo.";
    } else if (/\bfebre|gripe|resfriado|garganta\b/.test(t)) {
      tema = "febre / quadro gripal";
      esp = "• **Cuidados em casa:** repouso, bastante líquido (água, chás mornos, caldos) e ambiente ventilado.\n" +
        "• Gargarejo com água morna e sal alivia a irritação na garganta; mel ajuda na tosse (não dê mel a menores de 1 ano).\n" +
        "• **Procure a UPA/médico se:** febre acima de 39°C persistir por mais de 48–72h, houver falta de ar, dor no peito, rigidez no pescoço ou manchas na pele.";
    } else if (/\bdiarreia|vomito|dor de barriga|enjoo\b/.test(t)) {
      tema = "desconforto gastrointestinal";
      esp = "• **Prioridade máxima: reidratar** aos poucos (goles pequenos e frequentes de água ou soro de reidratação oral para não provocar mais vômito).\n" +
        "• Prefira alimentos leves (arroz, banana, maçã sem casca, caldos) e evite frituras, leite, café e álcool por 24–48h.\n" +
        "• **Procure atendimento se:** não conseguir segurar líquidos, houver sangue nas fezes/vômito, febre alta, boca muito seca ou pouca urina.";
    } else if (/\bpressao|tontura\b/.test(t)) {
      tema = "pressão / tontura";
      esp = "• Sente-se ou deite-se em local ventilado (se for queda de pressão, elevar as pernas por alguns minutos ajuda).\n" +
        "• Evite levantar rápido e confira a pressão com aparelho se possível.\n" +
        "• **Procure emergência (192/UPA) imediatamente se:** houver dor no peito, falta de ar, formigamento de um lado do corpo, fala enrolada, visão dupla ou desmaio.";
    } else {
      tema = "dor de cabeça / enxaqueca";
      esp = "• Descanse em ambiente silencioso e com pouca luz, beba um copo grande de água (desidratação é causa muito comum) e aplique compressa fria na testa/nuca.\n" +
        "• **Procure urgência se:** for uma dor súbita (a pior da vida), vier após pancada na cabeça, ou acompanhada de febre, confusão mental, perda de força ou alteração na visão.";
    }
    return {
      texto: "🩺 **Orientação sobre " + tema + ":**\n\n" + esp + "\n\nℹ️ *Esta orientação é educativa e não substitui avaliação presencial de um médico ou farmacêutico.*",
      origem: "🩺 saúde"
    };
  }

  return null;
}

/* ================= 2. MECÂNICA (MOTO E CARRO) ================= */

function tratarMecanica(t, ctx = {}) {
  if (/\b(miojo|arroz|feijao|macarrao|comida|receita|lamen|bolo|ovo|frango|carne)\b/.test(t)) return null;
  const veic = detectarVeiculoContexto(t, ctx);

  if (/\b(tunar|aumentar potencia|fazer motor)\b/.test(t) && (veic === "moto" || /\b150\b|\b160\b/.test(t)) ||
      (/\b(preparar|melhorar|mexer)\b/.test(t) && /\b(moto|motor|cg|titan|fan|150|160)\b/.test(t))) {
    return {
      texto:
        "🏍️ **Guia Completo para Tunar / Melhorar uma Moto 150 (Honda CG/Titan/Fan ou Yamaha):**\n\n" +
        "Para melhorar desempenho, visual e resposta sem estourar o motor à toa, divida por etapas:\n\n" +
        "**1. Revisão Base (obrigatório antes de mexer):**\n" +
        "• Folga de válvulas regulada, vela nova, filtro de ar limpo, embreagem sem patinar e óleo na viscosidade certa (ex.: 10W30 ou 20W50 conforme o ano).\n" +
        "• *Moto desregulada não ganha potência com peça esportiva — só piora o consumo.*\n\n" +
        "**2. Ganho Leve e Seguro (sem abrir motor):**\n" +
        "• **Kit Relação (coroa e pinhão):**\n" +
        "  - Quer **mais arrancada/força** na cidade ou subida? Aumente 2–3 dentes na coroa (ou 1 dente a menos no pinhão).\n" +
        "  - Quer **mais velocidade final** e motor mais solto na estrada? Diminua 2 dentes na coroa (ou +1 no pinhão).\n" +
        "• **Vela de Iridium** + **filtro de ar esportivo lavável** (deixa a admissão respirar melhor).\n" +
        "• **Escapamento esportivo:** melhora o fluxo em alta e deixa o ronco mais encorpado — prefira modelos com **DB Killer (abafador)** para evitar multa.\n" +
        "• **Carburação / Injeção:** se for **carburada** (CG 150 até 2008 / Mix antiga), ao abrir filtro e escape precisa acertar o giclê de alta para a mistura não ficar pobre e esquentar o motor. Se for **injetada**, um remapeamento ajusta o ponto e o combustível.\n\n" +
        "**3. Preparação Média / Pesada (abrindo motor):**\n" +
        "• **Kit cilindro 170cc / 190cc** + **comando de válvulas preparado** + retrabalho de cabeçote e bico/giclê maior.\n" +
        "• **Atenção:** reduz a vida útil se faltar óleo ou se andar sempre no corte de giro; exige troca de óleo a cada **1.000 km**.\n\n" +
        "**4. Estética & Ciclística:**\n" +
        "• Pneus mais aderentes (sem exagero na largura para não raspar na balança), guidão esportivo, manetes reguláveis, setas sequenciais e freios revisados.\n\n" +
        "**⚖️ Cuidado com a Lei (Detran):**\n" +
        "• Escape barulhento acima do limite, placa dobrada/sem luz e farol LED sem regularização no documento podem gerar multa e retenção.\n\n" +
        "A sua 150 é **carburada ou injetada**? E você quer mais **arrancada, velocidade final ou visual**?",
      origem: "🔧 mecânica de motos"
    };
  }

  if (/\bcarburador\b/.test(t) || (/\b(falhando|engasgando|afogando|morrendo na lenta|excesso de combustivel)\b/.test(t) && veic)) {
    const tipo = veic === "moto" ? "Moto" : "Carro";
    const ehMoto = veic === "moto";
    return {
      texto:
        "🔧 **Problema no Carburador (" + tipo + ") — Diagnóstico e O que fazer:**\n\n" +
        "**1. Identifique o sintoma principal:**\n" +
        "• **Morre na marcha lenta / só fica ligado acelerando:** giclê da lenta entupido, parafuso da lenta desregulado ou entrada de ar falso (coletor/mangueira rachada).\n" +
        "• **Afogando, cheiro forte de gasolina ou vazando pelo suspiro:** agulha da bóia travada, sujeira no estilete ou bóia encharcada/furada.\n" +
        "• **Engasga quando acelera tudo:** giclê principal sujo, filtro de combustível entupido ou bomba/torneira mandando pouco combustível.\n\n" +
        "**2. O que você pode checar na hora (sem desmontar tudo):**\n" +
        "• **Segurança primeiro:** verifique se há **gasolina pingando no motor/coletor quente** — se estiver vazando muito, **NÃO dê partida** pelo risco de incêndio!\n" +
        "• Confira se o **afogador** não ficou puxado ou travado fechado.\n" +
        "• Veja se as **mangueiras de combustível e vácuo** não estão soltas, dobradas ou rachadas.\n" +
        (ehMoto
          ? "• Confira a **torneirinha de combustível** (e se está na reserva) e limpe o copinho do carburador soltando o parafuso de dreno embaixo.\n"
          : "• Confira se o **filtro de combustível** está muito sujo/preto e se a bomba está jogando gasolina até a cuba.\n") +
        "• Retire a **vela** se suspeitar que afogou: se estiver molhada de gasolina, seque/limpe, deixe evaporar alguns minutos e tente ligar sem acelerar.\n\n" +
        "**3. Como limpar e regular corretamente:**\n" +
        "1. Desmonte a cuba, retire os **giclês** (alta e baixa) e a **agulha da bóia**.\n" +
        "2. Use **spray descarbonizante (ex.: CAR 80)** e ar comprimido nos furos — **nunca enfie arame duro** dentro dos giclês, pois alarga o furo e estraga a calibração.\n" +
        "3. Troque juntas/anéis ressecados (kit reparo).\n" +
        "4. Na regulagem básica da lenta: com o motor quente, ajuste o parafuso de aceleração (batente) e ache o ponto de giro mais estável no parafuso do ar/mistura.\n\n" +
        "O que exatamente ele está fazendo agora: **não pega, morre na lenta, engasga ou está vazando gasolina**?",
      origem: "🔧 mecânica"
    };
  }

  if ((/\bpneu\b/.test(t) && /\b(furado|furou|vazio|murchou|esvaziou|arrumar|consertar|remendar|plugar|trocar)\b/.test(t)) ||
      /\b(minha moto|meu carro)\s+(furou|esvaziou)\b/.test(t)) {
    if (veic === "moto") {
      return {
        texto:
          "🏍️ **Como arrumar Pneu Furado de MOTO em casa (Passo a passo):**\n\n" +
          "Primeiro confira se o pneu da sua moto é **SEM CÂMARA (Tubeless)** ou **COM CÂMARA** (rodas raiadas comuns geralmente usam câmara; rodas de liga leve geralmente são sem câmara):\n\n" +
          "**✅ Caso 1: Pneu SEM CÂMARA (mais fácil em casa — Kit Macarrão):**\n" +
          "1. Coloque a moto no **cavalete central** (ou apoie bem firme).\n" +
          "2. Ache o furo (passe água com detergente para ver onde faz bolha) e **só retire o prego** quando estiver com a ferramenta pronta.\n" +
          "3. Use o **escareador (lima do kit)** entrando e saindo no furo para limpar e arredondar a borracha.\n" +
          "4. Passe o **macarrão (tira de borracha)** na agulha aplicadora (com cola vulcanizante, se vier no kit), empurre até deixar uns **1,5 cm para fora**, gire 1/4 de volta e puxe a agulha rápido.\n" +
          "5. Corte o excesso rente (deixe ~3 mm), encha com bomba/compressor (~**28–33 PSI** conforme o manual) e teste com sabão se parou de vazar.\n" +
          "*(Obs.: o macarrão salva na emergência, mas para rodar em alta velocidade na estrada depois vale fazer um reparo interno tipo cogumelo/manchão na borracharia.)*\n\n" +
          "**✅ Caso 2: Pneu COM CÂMARA (roda raiada):**\n" +
          "• Não adianta usar macarrão nem spray vedante comum.\n" +
          "1. Apoie a moto firme para a roda furada ficar no ar.\n" +
          "2. Solte o eixo da roda (se for traseira, solte a haste do freio e tire a corrente da coroa com cuidado).\n" +
          "3. Esvazie totalmente, descole o pneu do aro usando **2 espátulas** (cuidado para não morder a câmara!), puxe a câmara para fora pelo lado do furo.\n" +
          "4. Ache o furo na câmara mergulhando em água, lixe ao redor, passe **cola fria**, espere secar **3–5 minutos**, aplique o **remendo (estrela)** pressionando bem.\n" +
          "5. **Passe a mão por dentro do pneu** antes de montar para ter certeza de que o prego/vidro não ficou lá! Remonte, alinhe a corrente (folga de ~2–3 cm) e aperte bem o eixo e o freio.\n\n" +
          "Sua moto é de roda **raiada (com câmara)** ou **liga leve (sem câmara)**? Você já tem kit reparo/espátulas ou quer localizar a borracharia mais próxima?",
        origem: "🏍️ mecânica de motos"
      };
    }

    return {
      texto:
        "🚗 **Como trocar ou consertar Pneu Furado de CARRO em casa:**\n\n" +
        "**1. Segurança antes de tudo:**\n" +
        "• Estacione em **piso plano e firme**, puxe o **freio de mão**, engate a **1ª marcha** (ou P no automático) e calce a roda diagonalmente oposta.\n\n" +
        "**2. Troca pelo estepe:**\n" +
        "1. Antes de erguer o carro, apenas **afrouxe 1/2 volta** os parafusos da roda com a chave de roda.\n" +
        "2. Posicione o **macaco** no ponto reforçado da longarina (nunca no assoalho fino) e erga até o pneu sair do chão.\n" +
        "3. Tire os parafusos, coloque o **estepe**, encoste os parafusos em **cruz (X)**, abaixe o carro e aí sim dê o **aperto final**.\n" +
        "4. Vá ao posto calibrar o estepe (estepe fino temporário costuma usar **60 PSI** e limite de **80 km/h**; estepe normal segue a etiqueta da porta).\n\n" +
        "**3. Conserto direto (só se tiver Kit Macarrão + compressor):**\n" +
        "• Só aplique macarrão se o furo for na **banda de rodagem** (parte que toca o chão). **Nunca** remende furo na **lateral** do pneu (risco de estourar!).\n\n" +
        "Você está com o estepe no carro ou precisa achar uma **borracharia** aberta perto de você?",
      origem: "🚗 mecânica automotiva"
    };
  }

  if (veic && /\b(nao pega|nao liga|morreu|bateria|arranque|partida|freio|fervendo|esquentando|temperatura|barulho|oleo|corrente)\b/.test(t)) {
    if (/\b(fervendo|esquentando|temperatura)\b/.test(t)) {
      return {
        texto:
          "🌡️ **Motor Esquentando / Fervendo — O que fazer imediatamente:**\n\n" +
          "1. **Pare o veículo o quanto antes** e desligue o motor — rodar fervendo pode empenar o cabeçote.\n" +
          "2. **NUNCA abra a tampa do radiador/reservatório com o motor quente!** A água pressurizada espirra e causa queimaduras graves. Espere pelo menos **30 a 40 minutos** esfriar.\n" +
          "3. Causas mais comuns: **ventoinha não armando**, **falta de água/aditivo (vazamento em mangueira/bomba d'água)**, **válvula termostática travada fechada** ou junta do cabeçote.\n" +
          "4. Só complete com água limpa/aditivo quando esfriar; se baixar rápido de novo ou vazar por baixo, leve de guincho ou oficina próxima.",
        origem: "🔧 mecânica"
      };
    }
    if (/\b(nao pega|nao liga|bateria|arranque|partida)\b/.test(t)) {
      return {
        texto:
          "🔋 **Veículo Não Pega — Checklist Rápido de Diagnóstico (" + (veic === "moto" ? "Moto" : "Carro") + "):**\n\n" +
          "1. **Ao girar a chave, o painel acende fraco ou faz 'tec-tec'?** → **Bateria descarregada** ou polo frouxo/oxidado (zinabre).\n" +
          "2. **Painel acende forte, mas não faz barulho nenhum no arranque:** → **Motor de arranque**, **relé de partida**, fusível queimado ou (em moto) sensor do pezinho/embreagem/botão corta-corrente.\n" +
          "3. **Motor gira forte, mas não 'pega':** → Falta de **faísca** (vela, bobina, cachimbo) ou falta de **combustível** (bomba, filtro entupido, pane seca, combustível adulterado).\n\n" +
          "Quando você tenta ligar, o painel acende normal e o motor chega a girar?",
        origem: "🔧 mecânica"
      };
    }
    if (/\bfreio\b/.test(t)) {
      return {
        texto:
          "🛑 **Freio com problema (" + (veic === "moto" ? "Moto" : "Carro") + ") — Segurança primeiro:**\n\n" +
          "• **Chiado ou rangido metálico:** pastilha/lona gasta raspando ferro no disco/tambor (troca urgente para não condenar o disco).\n" +
          "• **Pedal ou manete esponjoso / descendo até o fundo:** ar no sistema hidráulico, fluido velho/vencido ou vazamento no cilindro/flexível.\n" +
          "• **Freio travando ou esquentando a roda:** pinça engripada, cabo ressecado ou folga mal regulada.\n" +
          "• **Regra de ouro:** com freio falhando, **reduza a velocidade usando freio motor (marchas mais baixas)** e não pegue rodovia antes de revisar.",
        origem: "🔧 mecânica"
      };
    }
  }

  return null;
}
