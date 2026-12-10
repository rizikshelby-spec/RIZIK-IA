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
/* ================= 3. ONDE FICA / LOCAIS PRÓXIMOS ================= */

const ESTADOS_RE = /^(?:pr|sp|rj|mg|rs|sc|ba|go|pe|ce|pa|df|es|mt|ms|am|rn|pb|al|pi|ma|se|ro|to|ac|ap|rr|parana|sao paulo)$/i;

function obterCidadeSalva(ctx) {
  try {
    const ls = localStorage.getItem("bach_cidade");
    if (ls && ls.trim().length >= 2) return ls.trim();
  } catch {}
  return ctx?.cidade || null;
}

function extrairPedidoLocal(raw, ctx) {
  const s = String(raw || "").trim();
  const t = norm(s);
  const gatilhoLugar = /\b(onde fica|mais perto|mais proxim[oa]|aqui perto|perto de|tem algum|tem um|tem uma|onde tem|encontrar|localizar|endereco de|como chegar)\b/.test(t);
  const tiposLugar = /\b(posto(?:s)?(?: de combustivel| de gasolina)?|mecanica|mecanico|oficina(?: mecanica)?|borracharia|auto eletrica|hospital|upa|pronto socorro|posto de saude|farmacia|drogaria|restaurante|lanchonete|pizzaria|padaria|supermercado|mercado|hotel|pousada|banco|loterica|academia|shopping|rodoviaria|aeroporto)\b/;
  if (!gatilhoLugar && !tiposLugar.test(t)) return null;
  if (/\b(o que fazer|como arrumar|como consertar|carburador|pneu furado)\b/.test(t)) return null;

  const mTipo = t.match(tiposLugar);
  const lugar = mTipo ? mTipo[0] : (t.match(/onde fica\s+(?:o|a|um|uma)?\s*(.+)/)?.[1] || "").trim();
  if (!lugar) return null;

  let cidade = null;
  const mCid = t.match(/\b(?:aqui\s+(?:em|de|na|no)|em|na|no|de)\s+([a-z0-9\s]{3,40})$/);
  if (mCid) {
    const cand = mCid[1].replace(/\b(aqui|perto|agora|aberto|hoje)\b/g, "").trim();
    if (cand.length >= 3 && !tiposLugar.test(cand) && !ESTADOS_RE.test(cand)) {
      cidade = cand.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }
  }
  if (!cidade) cidade = obterCidadeSalva(ctx);

  return { lugar, cidade };
}

async function buscarLocal(raw, ctx = {}) {
  const info = extrairPedidoLocal(raw, ctx);
  if (!info) return null;

  const busca = info.cidade ? info.lugar + " " + info.cidade : info.lugar;
  const gmapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(busca);
  const wazeUrl = "https://waze.com/ul?q=" + encodeURIComponent(busca);
  const osmUrl = "https://www.openstreetmap.org/search?query=" + encodeURIComponent(busca);

  let achados = [];
  try {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 7000);
    const resp = await fetch(
      "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=br&q=" + encodeURIComponent(busca),
      { signal: c.signal, headers: { "Accept-Language": "pt-BR" } }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data)) {
        achados = data.slice(0, 4).map(d => {
          const nome = d.name || String(d.display_name || "").split(",")[0];
          const rua = d.address?.road ? d.address.road + (d.address.house_number ? ", " + d.address.house_number : "") : "";
          const bairro = d.address?.suburb || d.address?.neighbourhood || "";
          const cid = d.address?.city || d.address?.town || d.address?.village || info.cidade || "";
          const end = [rua, bairro, cid].filter(Boolean).join(" — ") || String(d.display_name || "").split(",").slice(0, 3).join(",");
          const pin = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.lat + "," + d.lon);
          return "• **" + nome + "**\n  📍 " + end + " — [Ver no Mapa](" + pin + ")";
        });
      }
    }
  } catch {}

  const tituloCid = info.cidade ? " em **" + info.cidade + "**" : "";
  let out = "📍 **Localizando: " + info.lugar + tituloCid + "**\n\n";

  if (achados.length) {
    out += "**Locais cadastrados no mapa aberto (OpenStreetMap):**\n" + achados.join("\n\n") + "\n\n";
  } else {
    out += "Como não acesso o GPS do seu aparelho diretamente para medir a distância exata em metros, já deixei os atalhos diretos para abrir os locais **mais próximos e abertos agora**" + tituloCid + ":\n\n";
  }

  out += "**Abrir busca por distância em tempo real:**\n" +
    "• 🗺️ [Abrir no Google Maps (" + busca + ")](" + gmapsUrl + ")\n" +
    "• 🚗 [Abrir rota no Waze](" + wazeUrl + ")\n" +
    "• 🌐 [Ver no OpenStreetMap](" + osmUrl + ")";

  if (!info.cidade) {
    out += "\n\n💡 *Dica: me diga sua cidade (ex.: `moro em Nova Esperança`) para eu sempre buscar já filtrando por ela!*";
  }

  return { texto: out, origem: "📍 localização & mapas" };
}

/* ================= 4. PLANO DE VIAGEM COMPLETO ================= */

function tratarViagem(raw, t) {
  if (!/\b(plano|roteiro|planejar|organizar|checklist|mala|viajar|viagem)\b/.test(t)) return null;
  if (!/\b(viajar|viagem|ferias|passeio|turismo|roteiro|destino|praia|serra|estrada|mochila|mala)\b/.test(t)) return null;

  const mDias = t.match(/(\d{1,2})\s*dias?/);
  const dias = mDias ? Math.min(15, Math.max(1, Number(mDias[1]))) : 3;
  const mDest = raw.match(/\b(?:para|pra|em|no|na|destino)\s+([A-Za-zÀ-ÿ0-9\s-]{3,40}?)(?:\s+(?:por|de|em|com|\d+\s+dias)|[?!.]|$)/i);
  let destino = mDest ? mDest[1].trim() : "";
  if (/^(viajar|viagem|descansar|passear|curtir|economizar|ir)$/i.test(destino)) destino = "";

  const estilo = /\bpraia|litoral|mar\b/.test(t) ? "praia"
    : /\bserra|frio|montanha|campo|cachoeira\b/.test(t) ? "serra / natureza"
    : /\bmoto|carro|estrada\b/.test(t) ? "viagem de estrada"
    : "lazer e turismo";

  const titulo = destino ? destino : "sua viagem (" + estilo + ")";

  const roteiroDias = [];
  for (let d = 1; d <= Math.min(dias, 5); d++) {
    if (d === 1) {
      roteiroDias.push(
        "**Dia 1 — Chegada e reconhecimento:**\n" +
        "• *Manhã/Tarde:* Deslocamento, check-in (ou deixar malas) e caminhada leve pela região central / orla para se situar e conferir mercados e farmácias próximos.\n" +
        "• *Noite:* Jantar tranquilo em restaurante bem avaliado da culinária local e descanso da viagem."
      );
    } else if (d === dias) {
      roteiroDias.push(
        "**Dia " + d + " — Último passeio e retorno:**\n" +
        "• *Manhã:* Café reforçado, compra de lembranças/comidas típicas e um passeio curto perto da hospedagem.\n" +
        "• *Tarde:* Check-out, conferência de tomadas/documentos no quarto e retorno com margem de segurança."
      );
    } else if (d === 2) {
      roteiroDias.push(
        "**Dia 2 — Atrações principais:**\n" +
        "• *Manhã:* Visite o cartão-postal principal cedo (evita filas e sol forte).\n" +
        "• *Tarde:* Almoço típico + passeio secundário na mesma região para não gastar tempo no trânsito.\n" +
        "• *Noite:* Programa noturno leve (feirinha, mirante, calçadão ou música ao vivo)."
      );
    } else {
      roteiroDias.push(
        "**Dia " + d + " — Bate-volta ou experiência diferente:**\n" +
        "• *Manhã/Tarde:* Passeio mais afastado (trilha, praia vizinha, museu ou parque) levando água e lanche.\n" +
        "• *Noite:* Experimente um prato diferente do dia anterior e organize a mala parcial."
      );
    }
  }
  if (dias > 5) {
    roteiroDias.push("**Dias 5 a " + (dias - 1) + ":** Alterne um dia de passeio intenso com um dia livre/leve para não voltar exausto, deixando espaço para descobrir lugares indicados por moradores.");
  }

  return {
    texto:
      "✈️ **PLANO COMPLETO DE VIAGEM — " + titulo.toUpperCase() + " (" + dias + " dia" + (dias > 1 ? "s" : "") + ")**\n\n" +
      "**1. Preparação & Documentos (faça 3–7 dias antes):**\n" +
      "• Documentos físicos e digitais (RG/CNH, comprovantes de hospedagem/passagem, cartão SUS/plano de saúde).\n" +
      (/\bmoto|carro|estrada\b/.test(t)
        ? "• **Revisão do veículo:** calibragem dos pneus (inclusive estepe!), nível de óleo/água, freios, luzes, kit ferramentas e seguro/guincho ativo.\n"
        : "• Conferir horário de check-in/check-out e baixar o **mapa offline** da cidade no Google Maps.\n") +
      "• Avisar banco/app para não bloquear cartão em outra cidade e levar dinheiro trocado para pedágio/feiras.\n\n" +
      "**2. Roteiro Sugerido Dia a Dia:**\n\n" +
      roteiroDias.join("\n\n") + "\n\n" +
      "**3. Divisão Inteligente de Orçamento:**\n" +
      "• **Hospedagem:** ~35% a 40% • **Alimentação:** ~25% a 30%\n" +
      "• **Transporte / Combustível:** ~15% a 20% • **Passeios + Reserva imprevistos:** ~15%\n" +
      "*(Dica de economia: faça 1 refeição grande fora e resolva café/lanches em mercado ou padaria local.)*\n\n" +
      "**4. Checklist Essencial da Mala:**\n" +
      "• Roupas por camadas (mesmo para lugar quente, leve 1 casaco leve e 1 peça para chuva) + calçado confortável já amaciado.\n" +
      "• **Kit farmacinha:** analgésico, antialérgico, remédio para enjoo/estômago, curativos, protetor solar e repelente.\n" +
      "• **Eletrônicos:** carregador, cabo extra, powerbank carregado e fone de ouvido.\n\n" +
      (destino
        ? "Quer que eu pesquise os **melhores pontos turísticos e comidas típicas de " + destino + "**, ou prefere adaptar para **moto, carro ou orçamento econômico**?"
        : "Me diga **qual cidade/estado**, **quantos dias** e se vai de **carro, moto, ônibus ou avião** que eu personalizo o roteiro exato!"),
    origem: "✈️ plano de viagem"
  };
}

/* ================= 5. COMIDAS & RECEITAS COMPLETAS ================= */

const RECEITAS_COMPLETAS = [
  {
    k: /\b(miojo|macarrao instantaneo)\b/,
    texto:
      "🍜 **COMO FAZER MIOJO (Clássico + Versão Turbinada) — Passo a Passo**\n\n" +
      "**✅ 1. Modo Clássico (sem erro — ~3 min):**\n" +
      "1. Coloque **400 ml de água** (cerca de 2 xícaras) em uma panela e leve ao fogo alto até ferver.\n" +
      "2. Quando levantar fervura, coloque o bloco de macarrão (inteiro ou quebrado ao meio) e cozinhe por **3 minutos**, mexendo com um garfo na metade para soltar os fios.\n" +
      "3. **Desligue o fogo** (se quiser mais cremoso e concentrado, tire um pouco da água antes), despeje o sachê de tempero e misture bem.\n\n" +
      "**🔥 2. Modo Turbinado (fica muito melhor!):**\n" +
      "• **Com ovo e queijo:** nos últimos 40 segundos de cozimento, quebre 1 ovo por cima e tampe a panela; desligue, misture o tempero, 1 colher de requeijão ou queijo ralado e cebolinha.\n" +
      "• **Sem o sachê (mais saudável):** refogue 1 dente de alho na manteiga/azeite, junte o macarrão escorrido, 1 colher de shoyu ou molho de tomate, orégano e queijo!"
  },
  {
    k: /\b(strogonoff|estrogonofe)\b/,
    texto:
      "🍲 **STROGONOFF DE FRANGO OU CARNE COMPLETO — Passo a Passo**\n\n" +
      "**Ingredientes:**\n" +
      "• 500 g de peito de frango (ou alcatra/filé mignon) em cubos • 1 cebola picada • 2 dentes de alho\n" +
      "• 2 colheres (sopa) de ketchup + 1 de mostarda + 3 de molho/extrato de tomate\n" +
      "• 1 caixinha (200 g) de creme de leite • 1 colher (sopa) de manteiga ou óleo • Champignon (opcional), sal e pimenta\n\n" +
      "**Modo de Preparo:**\n" +
      "1. Tempere a carne/frango com sal e pimenta. Sele em panela bem quente aos poucos (para não juntar água) até dourar e reserve.\n" +
      "2. Na mesma panela, doure cebola e alho na manteiga.\n" +
      "3. Volte a carne, misture ketchup, mostarda, molho de tomate e champignon e cozinhe 3–4 minutos.\n" +
      "4. **Abaixe para fogo mínimo (ou desligue)** e misture o creme de leite sem deixar ferver forte (evita talhar).\n" +
      "5. Sirva com arroz branco e batata palha!"
  },
  {
    k: /\b(lamen|ramen)\b/,
    texto:
      "🍜 **LÁMEN (RAMEN) CASEIRO COMPLETO — Receita Passo a Passo**\n\n" +
      "**Rendimento:** 2 tigelas generosas • **Tempo:** ~40 min\n\n" +
      "**Ingredientes:**\n" +
      "• 2 pacotes de macarrão para lámen (ou macarrão fino tipo talharim/miojo *sem o tempero*)\n" +
      "• 1 litro de caldo de frango ou carne caseiro/natural (ou água + 1 cubinho + legumes)\n" +
      "• 300 g de lombo suíno, peito de frango ou carne em fatias finas\n" +
      "• 3 colheres (sopa) de shoyu + 1 colher (sopa) de óleo de gergelim (ou óleo comum)\n" +
      "• 2 dentes de alho amassados + 1 pedaço pequeno (2 cm) de gengibre ralado\n" +
      "• 2 ovos • Cebolinha picada, milho ou cenoura ralada, gergelim e nori (opcional)\n\n" +
      "**Modo de Preparo Completo:**\n" +
      "1. **Ovo com gema cremosa:** ferva água, coloque os ovos com cuidado e conte **6 min e 30 seg** exatos (9 min se quiser firme). Tire e mergulhe em água com gelo por 3 min, depois descasque.\n" +
      "2. **Carne dourada:** tempere as fatias com sal, pimenta e 1 colher de shoyu. Sele em frigideira bem quente até dourar dos dois lados e reserve.\n" +
      "3. **Caldo aromático:** na panela, refogue o alho e o gengibre no óleo por 30 segundos (sem queimar). Adicione o caldo, 2 colheres de shoyu e ferva em fogo médio por **10 minutos**.\n" +
      "4. **Macarrão separado:** cozinhe o macarrão em outra panela pelo tempo exato da embalagem (3–4 min) e escorra.\n" +
      "5. **Montagem:** coloque o macarrão no fundo da tigela funda, despeje o caldo bem quente por cima, arrume as fatias de carne, o ovo cortado ao meio, bastante cebolinha e gergelim."
  },
  {
    k: /\bpad thai\b/,
    texto:
      "🥢 **PAD THAI (Macarrão Tailandês Agridoce) — Receita Completa**\n\n" +
      "**Ingredientes:**\n" +
      "• 200 g de macarrão de arroz (tipo bifum ou talharim de arroz)\n" +
      "• 250 g de peito de frango em tiras ou camarão limpo\n" +
      "• 2 ovos • 2 dentes de alho picados • Cebolinha + broto de feijão (opcional)\n" +
      "• **Molho:** 3 colheres (sopa) de shoyu, 2 colheres (sopa) de açúcar mascavo (ou demerara), suco de 1 limão e 1 pitada de pimenta calabresa\n" +
      "• 3 colheres (sopa) de amendoim torrado picado para finalizar\n\n" +
      "**Modo de Preparo Completo:**\n" +
      "1. **Hidrate o macarrão:** deixe o macarrão de arroz de molho em água morna por ~10 min até ficar flexível e escorra.\n" +
      "2. **Misture o molho** em uma tigela até o açúcar dissolver.\n" +
      "3. Em frigideira grande bem quente com óleo, **frite o frango/camarão** até dourar e empurre para o canto da panela.\n" +
      "4. Quebre os **2 ovos** no lado vazio, mexa rápido tipo ovo mexido e junte o alho por 20 segundos.\n" +
      "5. Adicione o macarrão escorrido e o molho. Mexa em fogo alto por **2 a 3 minutos** até envolver tudo.\n" +
      "6. Desligue, misture cebolinha e sirva com **amendoim picado e gomos de limão** por cima!"
  },
  {
    k: /\b(shawarma|kebab|esfiha|homus)\b/,
    texto:
      "🥙 **SHAWARMA DE FRANGO ÁRABE COMPLETO — Receita Passo a Passo**\n\n" +
      "**Ingredientes:**\n" +
      "• 500 g de sobrecoxa ou peito de frango em tiras finas\n" +
      "• **Marinada:** suco de 1 limão, 2 colheres de azeite, 2 dentes de alho, 1 colher (chá) de cominho, 1 de páprica, 1/2 de canela em pó (ou tempero sírio), sal e pimenta\n" +
      "• Pão sírio / pão folha (rap10 também funciona)\n" +
      "• **Molho branco de alho (Toum rápido):** 4 colheres de iogurte natural + 2 de maionese + 1 dente de alho pequeno bem ralado + sal + gotas de limão\n" +
      "• Tomate picado, cebola roxa fatiada fininha, alface e pepino/picles\n\n" +
      "**Modo de Preparo Completo:**\n" +
      "1. Misture o frango com toda a marinada e deixe descansar pelo menos **20–30 minutos**.\n" +
      "2. Grelhe o frango em frigideira bem quente em fogo alto até dourar e ficar levemente tostado nas bordas.\n" +
      "3. Aqueça o pão sírio por 15 segundos de cada lado.\n" +
      "4. Espalhe uma camada generosa do molho de alho, coloque o frango quente, tomate, cebola roxa, alface e picles.\n" +
      "5. Dobre a ponta de baixo para dentro, enrole apertado e toste 30 segundos na frigideira seca com a dobra para baixo."
  },
  {
    k: /\bceviche\b/,
    texto:
      "🐟 **CEVICHE PERUANO CLÁSSICO — Receita Completa**\n\n" +
      "**Ingredientes:**\n" +
      "• 400 g de peixe branco bem fresco e firme (tilápia fresca, robalo ou linguado) em cubos de ~2 cm\n" +
      "• Suco fresco de **4 a 5 limões** (espremidos na hora, sem espremer demais a casca para não amargar)\n" +
      "• 1 cebola roxa em fatias bem finas • 1 pimenta dedo-de-moça sem sementes picadinha\n" +
      "• Coentro fresco, sal a gosto e 1 dente de alho pequeno bem amassado\n" +
      "• Acompanhamento tradicional: milho cozido e batata-doce cozida em rodelas\n\n" +
      "**Modo de Preparo Completo:**\n" +
      "1. Deixe a **cebola roxa** de molho em água bem gelada com uma pitada de sal por 10 min (tira a ardência e deixa crocante), depois escorra.\n" +
      "2. Em tigela de vidro ou inox gelada, misture os cubos de peixe com o sal e o alho.\n" +
      "3. Adicione a pimenta e o **suco de limão** até quase cobrir o peixe.\n" +
      "4. Misture delicadamente e leve à geladeira por **10 a 15 minutos**.\n" +
      "5. Junte o coentro e a cebola roxa na hora de servir com batata-doce e milho."
  },
  {
    k: /\b(tacos?|burrito|guacamole|mexican[oa])\b/,
    texto:
      "🌮 **TACOS MEXICANOS COMPLETOS + GUACAMOLE — Receita Passo a Passo**\n\n" +
      "**Carne temperada:** 400 g de carne moída (ou frango em tiras), 1 cebola picada, 2 dentes de alho, 1 colher (chá) de páprica defumada, 1/2 de cominho, 2 colheres de extrato de tomate, sal e pimenta.\n" +
      "**Guacamole:** 1 avocado ou 1/2 abacate maduro firme, 1 tomate firme sem sementes picado, 1/4 de cebola roxa picada, suco de 1 limão, coentro (ou salsinha) e sal.\n" +
      "**Base:** tortilhas de milho/trigo (ou rap10 aquecido).\n\n" +
      "**Modo de Preparo:**\n" +
      "1. **Recheio:** doure cebola e alho no azeite, junte a carne até dourar bem. Acrescente páprica, cominho, sal e extrato de tomate com um dedinho de água; cozinhe 5 min até encorpar.\n" +
      "2. **Guacamole:** amasse o abacate com garfo deixando pedacinhos rústicos. Misture tomate, cebola, coentro, sal e o limão na hora (evita escurecer).\n" +
      "3. **Montagem:** toste as tortilhas 20s na frigideira seca, recheie com a carne quente, alface fatiada, queijo ralado e finalize com guacamole por cima."
  },
  {
    k: /\b(butter chicken|curry indiano|frango ao curry)\b/,
    texto:
      "🍛 **FRANGO AO CURRY CREMOSO (ESTILO INDIANO) — Receita Completa**\n\n" +
      "**Ingredientes:**\n" +
      "• 500 g de peito ou sobrecoxa de frango em cubos\n" +
      "• 1 cebola picada • 3 dentes de alho • 1 colher (chá) de gengibre ralado\n" +
      "• 1 colher (sopa) de curry em pó • 1 colher (chá) de páprica • 1/2 colher (chá) de cominho\n" +
      "• 200 ml de leite de coco (ou creme de leite) + 3 colheres de extrato/molho de tomate\n" +
      "• 1 colher (sopa) de manteiga + 1 fio de azeite • Sal e cheiro-verde/coentro\n\n" +
      "**Modo de Preparo:**\n" +
      "1. Tempere o frango com sal, metade do curry e páprica; sele na manteiga com azeite até dourar e reserve.\n" +
      "2. Na mesma panela, refogue a cebola até ficar bem dourada, junte alho, gengibre e o restante das especiarias por 30s para liberar aroma.\n" +
      "3. Adicione o molho de tomate, o leite de coco e volte o frango. Cozinhe em fogo baixo por **10–12 minutos** até o molho ficar bem cremoso.\n" +
      "4. Sirva bem quente com arroz branco soltinho e pão sírio/naan tostado na manteiga!"
  },
  {
    k: /\b(baiao de dois|moqueca)\b/,
    texto:
      "🇧🇷 **BAIÃO DE DOIS COMPLETO — Receita Passo a Passo**\n\n" +
      "**Ingredientes:**\n" +
      "• 2 xícaras de arroz branco • 2 xícaras de feijão-de-corda (ou fradinho) cozido *al dente* (reserve 3 xícaras do caldo do cozimento)\n" +
      "• 200 g de carne seca dessalgada e desfiada (ou bacon + calabresa em cubos)\n" +
      "• 200 g de queijo coalho em cubos • 1 cebola, 3 dentes de alho, 1 pimentão pequeno, coentro/cebolinha e 1 colher (sopa) de manteiga de garrafa (ou manteiga comum)\n\n" +
      "**Modo de Preparo:**\n" +
      "1. Na manteiga, doure primeiro os cubos de **queijo coalho** e reserve (assim não derrete tudo).\n" +
      "2. Na mesma panela, frite o bacon/carne seca, junte cebola, alho e pimentão.\n" +
      "3. Acrescente o arroz cru, refogue 2 minutos, junte o feijão escorrido e o **caldo quente do feijão**.\n" +
      "4. Cozinhe em fogo baixo semi-tampado até o arroz ficar macio e úmido.\n" +
      "5. Misture o queijo coalho dourado e bastante cheiro-verde por cima na hora de servir."
  }
];

function montarCatalogoComidas(ehDiferente = false) {
  return (
    (ehDiferente
      ? "🍽️ **Sugestões de Comidas Diferentes (do rápido ao especial):**\n\n"
      : "🍽️ **Boas opções de Comidas & Receitas (práticas e saborosas):**\n\n") +
    "**⚡ Rápidas e fáceis (10–25 min):**\n" +
    "1. **Strogonoff de Frango/Carne** — cremoso, clássico e rápido com arroz e batata palha.\n" +
    "2. **Shawarma Árabe Caseiro** — frango bem temperado no pão sírio com molho de alho e iogurte.\n" +
    "3. **Tacos Mexicanos com Guacamole** — carne temperada + creme fresco de abacate.\n" +
    "4. **Miojo Turbinado** — com ovo, queijo e alho na manteiga (ou shoyu).\n\n" +
    "**🔥 Especiais & Diferentes (30–45 min):**\n" +
    "5. **Lámen (Ramen) Caseiro** — caldo aromático, ovo de gema cremosa e carne selada.\n" +
    "6. **Pad Thai Tailandês** — macarrão de arroz agridoce com ovo, limão e amendoim.\n" +
    "7. **Frango ao Curry Indiano** — molho cremoso condimentado com leite de coco.\n" +
    "8. **Baião de Dois Completo** — arroz, feijão-de-corda, queijo coalho dourado e carne seca.\n\n" +
    "Qual dessas você quer fazer? Me diga o nome (ex.: `receita de strogonoff`, `receita de lámen` ou `como fazer miojo`) que eu te passo a **receita completa passo a passo** — ou me diga **o que tem na geladeira**!"
  );
}

function tratarComidas(raw, t) {
  for (const r of RECEITAS_COMPLETAS) {
    if (r.k.test(t) && r.texto) {
      return { texto: r.texto, origem: "🍽️ culinária & receitas" };
    }
  }

  if (/\b(comidas? diferentes?|pratos? diferentes?|comida exotica|comer algo diferente|o que fazer para comer|o que comer hoje|ideias? de comida|sugestao de comida|janta diferente|almoco diferente|receitas? de comidas?|receitas? boas?|receitas? faceis|receitas? rapidas|recomenda\w* (?:uma )?comida|indica\w* (?:uma )?comida|comida boa|boas comidas|quero comer algo)\b/.test(t)) {
    return { texto: montarCatalogoComidas(/diferente|exotic/.test(t)), origem: "🍽️ culinária & receitas" };
  }

  const mIng = raw.match(/\b(?:tenho|so tem|na geladeira tem)\s+(.+?)(?:\s+o que (?:faco|fazer|posso fazer)|$)/i);
  if (mIng && /\b(ovo|frango|carne|arroz|batata|queijo|macarrao|tomate|leite|farinha|pao|atum|banana)\b/.test(t)) {
    const itens = mIng[1].trim();
    return {
      texto:
        "🍳 **Ideias diferentes usando o que você tem (" + itens + "):**\n\n" +
        "1. **Shakshuka / Caçarola na frigideira:** refogue cebola/tomate com temperos, abra espaços e quebre os ovos por cima tampando até a clara firmar (ótimo com pão).\n" +
        "2. **Arroz frito estilo oriental (Yakimeshi):** use arroz já cozido frio, salteie em fogo alto com sua proteína/legumes picados, ovo mexido e um toque de shoyu ou alho.\n" +
        "3. **Tortilha ou Panqueca recheada na frigideira:** faça a base dourada com ovo/batata ou farinha e dobre com o recheio bem temperado.\n\n" +
        "Quer que eu monte o **passo a passo completo** de uma dessas com as quantidades exatas?",
      origem: "🍳 cozinha prática"
    };
  }

  return null;
}

/* ================= ROTEADORES ================= */

function handleSync(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/")) return null;
  const t = norm(s);
  if (!t) return null;

  const saude = tratarSaudeEmergencia(t);
  if (saude) return saude;

  const mec = tratarMecanica(t, ctx);
  if (mec) return mec;

  const com = tratarComidas(s, t);
  if (com) return com;

  const viag = tratarViagem(s, t);
  if (viag) return viag;

  return null;
}

async function handleAsync(raw, ctx = {}) {
  const sync = handleSync(raw, ctx);
  if (sync) return sync;

  const loc = await buscarLocal(raw, ctx);
  if (loc) return loc;

  return null;
}

export const Praticas = {
  handle: handleSync,
  handleAsync,
  buscarLocal,
  detectarVeiculoContexto
};
