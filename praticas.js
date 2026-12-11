/* BACH AI 7.9 — CONHECIMENTO PRÁTICO COMPLETO TURBINADO
 * - Mecânica (moto e carro), saúde/emergências, cotidiano doméstico, locais/mapas, viagens e receitas.
 * - Separa emergências (hemorragia, inconsciência, desabamento) e atualiza ultimoTema sem vazar assuntos antigos.
 */

const norm = t => String(t || "").slice(0, 800).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/\bcaburador\b/g, "carburador")
  .replace(/\bcaburad([oa])\b/g, "carburad$1")
  .replace(/\bingetad([oa])\b/g, "injetad$1")
  .replace(/\bcon[cs]+iente\b/g, "consciente")
  .replace(/\bincon[cs]+iente\b/g, "inconsciente")
  .replace(/\bpeneu\b/g, "pneu")
  .replace(/\bem cada\b/g, "em casa")
  .replace(/\b(da )?onda\b/g, "$1honda")
  .replace(/\bniva esperanca\b/g, "nova esperanca")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const COMIDA_RE = /\b(miojo|arroz|feijao|macarrao|comida|comidas|receita|receitas|lamen|ramen|bolo|ovo|frango|carne|strogonoff|estrogonofe|pizza|pao|cafe|cha|suco|doce|tacos|shawarma|ceviche|curry|panqueca|omelete|brigadeiro|pudim|baiao|tapioca|lasanha|escondidinho|bife)\b/;

function detectarVeiculoContexto(t, ctx = {}) {
  if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|cg\s*fan|honda\s*fan|biz|broz|bros|yamaha\s*fazer|fazer\s*\d+|factor|lander|xtz|cb\s*\d+|pcx|nmax|pop\s*110|xre|twister)\b/.test(t)) return "moto";
  if (/\b(carro|automovel|gol|uno|palio|celta|onix|hb20|civic|corolla|corsa|fusca|estepe|macaco|porta malas)\b/.test(t)) return "carro";
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  for (let i = h.length - 1; i >= Math.max(0, h.length - 6); i--) {
    const m = norm(h[i]?.text || "");
    if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|cg\s*fan|yamaha\s*fazer|fazer\s*\d+|factor|honda 150|150cc|160cc)\b/.test(m)) return "moto";
    if (/\b(carro|automovel|estepe|macaco)\b/.test(m)) return "carro";
  }
  return null;
}

/* ================= 0. RESPOSTAS A PERGUNTAS PENDENTES ================= */

function tratarRespostaPendentePraticas(t, ctx = {}) {
  const brutoRef = String(ctx.session?.lastBotQuestion || ctx.ultimoBot || ctx.alvo || "");
  const qBot = norm(brutoRef);
  const lastIntent = ctx.session?.lastBotIntent || "";
  if (!qBot && lastIntent !== "culinaria") return null;
  if (t.split(" ").length > 8) return null;

  if (/esta consciente e respondendo agora|esta consciente|membro esta muito inchado ou torto/.test(qBot)) {
    if (/\b(nao|nao esta|nao ta|inconsciente|desmaiou|nao responde|sem resposta|torto|muito inchado)\b/.test(t)) {
      return {
        texto: /\b(torto|inchado)\b/.test(t)
          ? "🚨 **Suspeita de fratura grave ou deslocamento!**\n\n1. **Ligue 192 (SAMU)** ou leve ao pronto-socorro sem tentar colocar no lugar.\n2. **Imobilize exatamente como está** e mantenha a pessoa calma e aquecida."
          : "🚨 **PESSOA INCONSCIENTE — LIGUE 192 (SAMU) IMEDIATAMENTE!**\n\n" +
            "1. **Chame o 192 agora** (coloque no viva-voz para o atendente orientar passo a passo).\n" +
            "2. **Confira se está respirando** (olhe o peito subir e descer por ~10 segundos):\n" +
            "   • **Se respira e NÃO há suspeita de trauma na coluna:** coloque com cuidado de lado (**posição lateral de segurança**) para não engasgar.\n" +
            "   • **Se NÃO respira normalmente:** inicie compressões firmes no centro do peito (**RCP**) seguindo o 192.\n" +
            "3. **Se estiver sangrando:** mantenha pressão firme com pano limpo e **NUNCA dê água ou comida** para pessoa inconsciente.",
        origem: "🚨 emergência médica",
        ultimoTema: "primeiros socorros"
      };
    }
    if (/\b(sim|esta|ta|consciente|respondendo|acordad[oa])\b/.test(t)) {
      return {
        texto: "✅ Bom sinal ela estar consciente. Mantenha a pessoa parada, aquecida e comprimindo qualquer sangramento com pano limpo até o **SAMU (192)** ou atendimento médico chegar.",
        origem: "🩺 primeiros socorros",
        ultimoTema: "primeiros socorros"
      };
    }
  }

  if (/adaptar para.*moto.*carro.*orcamento economico/.test(qBot) || /plano completo de viagem/i.test(brutoRef)) {
    const destMatch = brutoRef.match(/em\s+([^?\n]+)\?/i) ||
      brutoRef.match(/PLANO COMPLETO DE VIAGEM\s*[—:-]\s*([^\n(]+)/i);
    const destino = destMatch ? destMatch[1].replace(/\*\*/g, "").trim() : "sua viagem";

    if (/\bmoto\b/.test(t)) {
      return {
        texto:
          "🏍️ **Plano adaptado para viajar de MOTO até " + destino + ":**\n\n" +
          "**1. Revisão pré-estrada:** calibre os pneus, confira tensão e lubrificação da corrente, pastilhas de freio, óleo e farol.\n" +
          "**2. Bagagem & clima:** use mochila presa com aranha/rede ou baú (nunca peso solto), leve **capa de chuva** de acesso fácil e segunda pele/luva (estradas de serra esfriam rápido).\n" +
          "**3. Na estrada:** antecipe freadas nas curvas, redobre o cuidado em piso úmido/neblina, abasteça antes da reserva e faça pausas a cada 1h30–2h.\n\n" +
          "Quer calcular o gasto de combustível ou ver sugestões de paradas?",
        origem: "🏍️ viagem de moto",
        ultimoTema: "viagem de moto para " + destino
      };
    }
    if (/\bcarro\b/.test(t)) {
      return {
        texto:
          "🚗 **Plano adaptado para viajar de CARRO até " + destino + ":**\n\n" +
          "**1. Revisão rápida:** pneus (incluindo estepe), freios (use freio motor nas descidas de serra), líquido do radiador e limpadores.\n" +
          "**2. Custos extras:** separe reserva para pedágios, combustível e estacionamento pago nas áreas centrais.\n" +
          "**3. Horário:** sair cedo evita filas na chegada e facilita estacionar perto das atrações.\n\n" +
          "Quer dicas de passeios ou estimativa de orçamento?",
        origem: "🚗 viagem de carro",
        ultimoTema: "viagem de carro para " + destino
      };
    }
    if (/\b(economico|economica|barato|orcamento)\b/.test(t)) {
      return {
        texto:
          "💰 **Plano adaptado para ORÇAMENTO ECONÔMICO em " + destino + ":**\n\n" +
          "• **Hospedagem:** ficar um pouco fora da avenida principal ou em cidade vizinha costuma reduzir a diária pela metade.\n" +
          "• **Alimentação:** almoce em restaurantes simples/self-service fora do eixo turístico e leve água e lanches na mochila.\n" +
          "• **Passeios grátis:** priorize parques abertos, mirantes, praças e caminhada pelos pontos históricos.\n\n" +
          "Quer simular quanto gastar por dia?",
        origem: "💰 viagem econômica",
        ultimoTema: "viagem econômica para " + destino
      };
    }
  }

  if (/carburada ou injetada|arrancada.*velocidade final/.test(qBot)) {
    if (/\bcarburad[oa]\b/.test(t)) {
      return {
        texto:
          "🔧 **Preparação para Moto 150 Carburada:**\n\n" +
          "• **Acerto obrigatório:** se colocar filtro esportivo ou escape mais aberto, suba o **giclê de alta** em 2–5 pontos para não empobrecer a mistura.\n" +
          "• **Carburador maior (opcional):** o da Twister/CRF 230 dá fôlego em média/alta junto com comando preparado.\n" +
          "• **Relação:** coroa maior (+2 ou +3 dentes) deixa a saída mais esperta na cidade.\n\n" +
          "Quer focar mais em **arrancada** ou **velocidade final**?",
        origem: "🔧 mecânica de motos",
        ultimoTema: "moto 150 carburada"
      };
    }
    if (/\binjetad[oa]\b/.test(t)) {
      return {
        texto:
          "🔧 **Preparação para Moto 150 Injetada (Mix / Flex):**\n\n" +
          "• A central compensa alterações leves (vela Iridium + relação), mas se abrir muito filtro + escape ou subir cilindrada (170/190cc), precisa **remapear a ECU** ou ajustar vazão.\n" +
          "• **Custo-benefício imediato:** kit relação bem escolhido + pneus bons + revisão de bomba/bico.\n\n" +
          "Você prefere mais **arrancada na cidade** ou **final na estrada**?",
        origem: "🔧 mecânica de motos",
        ultimoTema: "moto 150 injetada"
      };
    }
    if (/\barrancada|forca|saida\b/.test(t)) {
      return {
        texto: "⚡ **Foco em Arrancada (CG/150):**\n• Suba **2 a 3 dentes na coroa** (ou reduza 1 dente no pinhão) para sair forte e subir ladeiras melhor — sabendo que na rodovia a rotação sobe um pouco.",
        origem: "🔧 mecânica de motos",
        ultimoTema: "arrancada moto 150"
      };
    }
    if (/\bvelocidade final|final|estrada\b/.test(t)) {
      return {
        texto: "🛣️ **Foco em Velocidade Final (CG/150):**\n• Diminua **2 dentes na coroa** (ou suba 1 no pinhão) para alongar as marchas e o motor trabalhar mais aliviado na estrada.",
        origem: "🔧 mecânica de motos",
        ultimoTema: "velocidade final moto 150"
      };
    }
  }

  if (/raiada.*liga leve|com camara.*sem camara/.test(qBot)) {
    if (/\braiad[oa]|com camara\b/.test(t)) {
      return {
        texto: "🛞 Como é **roda raiada (com câmara)**, precisa tirar a roda, descolar o pneu com espátulas e remendar ou trocar a câmara. Na rua sem ferramentas, o mais seguro é levar até a borracharia mais próxima.",
        origem: "🏍️ mecânica de motos",
        ultimoTema: "borracharia"
      };
    }
    if (/\bliga leve|sem camara|tubeless\b/.test(t)) {
      return {
        texto: "🛞 Como é **roda de liga leve (sem câmara)**, com um **kit macarrão** e bomba portátil você veda o furo em 5 minutos sem tirar a roda!",
        origem: "🏍️ mecânica de motos",
        ultimoTema: "pneu sem câmara"
      };
    }
  }

  if (lastIntent === "culinaria" || /qual dessas voce quer fazer/i.test(qBot)) {
    const mapaNum = {
      "1": "strogonoff", "2": "shawarma", "3": "tacos", "4": "miojo",
      "5": "lamen", "6": "pad thai", "7": "frango ao curry", "8": "baiao de dois",
      "9": "escondidinho", "10": "tapioca"
    };
    const chave = Object.hasOwn(mapaNum, t) ? mapaNum[t] : t;
    for (const r of RECEITAS_COMPLETAS) {
      if (r.k.test(chave)) return { texto: r.texto, origem: "🍽️ culinária & receitas", ultimoTema: chave };
    }
  }

  return null;
}

/* ================= 0.5 COTIDIANO, CASA & CONSUMO ================= */

const ITENS_CASA_RE = /\b(geladeira|refrigerador|fogao|cooktop|microondas|maquina de lavar|lavadora|tv|televisao|notebook|computador|pc|celular|carro|moto|ferramenta|extensao|filtro|aspirador|airfryer|ventilador|ar condicionado|sofa|colchao|mesa)\b/;

function tratarCotidianoPratico(raw, t) {
  if (/\b(cheiro de gas|vazamento de gas|botijao vazando|gas vazando)\b/.test(t)) {
    return {
      texto:
        "🚨 **Cheiro de Gás em Casa — Segurança Imediata:**\n\n" +
        "1. **NÃO acenda luzes**, não risque fósforo, não ligue o fogão nem tire plugues da tomada (faísca pode explodir).\n" +
        "2. **Feche o registro** do botijão (ou válvula central) e **abra todas as portas e janelas**.\n" +
        "3. Se puder com segurança, leve o botijão para área externa aberta e confira vazamento com **espuma de sabão** (nunca com fogo!).\n" +
        "4. Se o cheiro estiver muito forte sem parar, saia do local e ligue **193 (Bombeiros)**.",
      origem: "🚨 segurança doméstica",
      ultimoTema: "vazamento de gás"
    };
  }

  if (/\b(chuveiro nao esquenta|chuveiro queimou|trocar resistencia|agua fria no chuveiro)\b/.test(t)) {
    return {
      texto:
        "🚿 **Chuveiro Parou de Esquentar — O que fazer com segurança:**\n\n" +
        "• **1º passo obrigatório:** desligue o **disjuntor do chuveiro** no quadro de luz antes de tocar nele.\n" +
        "• Se a resistência partiu, compre o modelo exato (mesma marca, modelo, **voltagem 127V ou 220V** e potência).\n" +
        "• **Regra de ouro depois de trocar:** antes de ligar o disjuntor de volta, deixe correr **água fria por ~20–30 segundos** para encher o copo — ligar sem água queima a resistência nova na hora!",
      origem: "🔧 manutenção doméstica",
      ultimoTema: "resistência do chuveiro"
    };
  }

  if (/\b(pia entupida|ralo entupido|desentupir pia|desentupir ralo)\b/.test(t)) {
    return {
      texto:
        "🚰 **Como Desentupir Pia ou Ralo Sem Quebrar Tudo:**\n\n" +
        "1. **Sifão (embaixo da pia):** coloque um balde embaixo, desenrosque o copo do sifão com a mão e limpe a gordura/restos presos.\n" +
        "2. **Mistura leve (gordura):** jogue **3 colheres de bicarbonato + 1/2 copo de vinagre**, espere 15 min e despeje água quente (não fervente se o cano for PVC fino).\n" +
        "3. **Cabelo no ralo:** use um arame/gancho fino para puxar os fios.\n\n⚠️ *Evite misturar produtos químicos fortes (como água sanitária com ácidos ou soda cáustica), pois liberam gases tóxicos.*",
      origem: "🏠 manutenção doméstica",
      ultimoTema: "desentupir pia ou ralo"
    };
  }

  if (/\b(celular molhou|celular caiu na agua|telefone molhou|molhei o celular)\b/.test(t)) {
    return {
      texto:
        "📱 **Celular Molhou — O que fazer AGORA (sem cair em mito):**\n\n" +
        "1. **Desligue imediatamente** e **NÃO coloque no carregador**.\n" +
        "2. Tire capinha, chip e seque por fora com papel toalha/pano sem sacudir forte.\n" +
        "3. **Não use secador de cabelo quente** (derrete vedações e empurra água pra dentro) e **evite arroz** (poeira/amido entra no conector).\n" +
        "4. Deixe em local ventilado/seco (ou com **sílica gel** em pote fechado) por 24–48h. Se entrou em água salgada/suja, leve rápido à assistência.",
      origem: "📱 cuidados técnicos",
      ultimoTema: "celular molhou"
    };
  }

  if (/\b(geladeira|refrigerador)\b/.test(t) && /\b(motivo|porque|por que|devo ter|preciso ter|serve|importancia|vantagem|vale a pena)\b/.test(t)) {
    return {
      texto:
        "🧊 **Por que vale a pena ter uma geladeira em casa:**\n\n" +
        "1. **Segurança alimentar:** mantém carnes, laticínios e comida pronta abaixo de 4–5 °C, freando a multiplicação de bactérias que causam intoxicação.\n" +
        "2. **Economia e menos desperdício:** permite comprar alimentos com calma, aproveitar promoções e guardar sobras ou marmitas no congelador.\n" +
        "3. **Praticidade na rotina:** você não precisa ir ao mercado todo dia e sempre tem água gelada e ingredientes conservados.\n" +
        "4. **Cuidados extras:** alguns medicamentos, colírios e cosméticos também exigem refrigeração.\n\n" +
        "Você está pesquisando modelos/tamanho para comprar ou montando casa agora?",
      origem: "🏠 raciocínio prático",
      ultimoTema: "geladeira"
    };
  }

  if (/^(?:o que|oq|quais coisas)\s+(?:eu\s+)?(?:deveria|preciso|tenho que|devo|vale a pena)\s+ter\s+em\s+casa\b/.test(t) ||
      (/\b(itens essenciais|o que nao pode faltar)\s+(?:em|numa|na)\s+casa\b/).test(t)) {
    return {
      texto:
        "🏠 **O que vale ter em casa para não passar aperto:**\n\n" +
        "**🍽️ Cozinha e conservação:**\n" +
        "• Geladeira, fogão/cooktop, 1 panela média, 1 frigideira, faca boa e filtro de água.\n" +
        "• Estoque básico (arroz, feijão, macarrão, óleo, sal, café).\n\n" +
        "**🩹 Saúde e emergência:**\n" +
        "• Termômetro, soro fisiológico, curativos, antisséptico e analgésico comum (com orientação médica/farmacêutica).\n" +
        "• Lanterna (ou powerbank carregado) e velas para queda de energia.\n\n" +
        "**🔧 Manutenção e documentos:**\n" +
        "• Kit simples de ferramentas (chave de fenda/Philips, alicate, fita isolante, trena).\n" +
        "• Limpeza básica (detergente, álcool, água sanitária, panos) e documentos guardados em local seco.\n\n" +
        "Você está pensando em **morar sozinho**, **cozinha**, ou **kit de emergência**?",
      origem: "🏠 guia prático",
      ultimoTema: "itens essenciais em casa"
    };
  }

  if (/\b(pod|pods|vape|cigarro eletronico|pen drive de fumar)\b/.test(t) &&
      (/\b(e bom|e boa|vale a pena|compensa|faz mal|presta|recomenda|melhor|usar|fumar)\b/).test(t)) {
    return {
      texto:
        "💨 **Pod / Cigarro eletrônico é bom? (Visão direta e equilibrada):**\n\n" +
        "• **Por que chama atenção:** não deixa o cheiro forte da fumaça do cigarro comum, tem sabores variados e é prático de carregar.\n" +
        "• **Os pontos negativos reais:** a maioria tem **alta concentração de nicotina** (vicia muito rápido), o vapor aquece solventes e aromatizantes que irritam os pulmões, o gasto mensal com refis/pods descartáveis pesa no bolso e, no Brasil, a comercialização é **proibida pela Anvisa** — ou seja, falta controle do que realmente vem dentro.\n\n" +
        "**Resumo:** se você não fuma, **não vale a pena começar**. Se já usa cigarro e quer parar, conversar com um médico sobre opções seguras costuma funcionar melhor.",
      origem: "🩺 saúde & consumo",
      ultimoTema: "cigarro eletrônico"
    };
  }

  const mTer = t.match(/^(?:por qual motivo|por que|porque|para que)\s+(?:eu\s+)?(?:devo|deveria|preciso|vale a pena)\s+ter\s+(?:um|uma|o|a)?\s*(.+?)(?:\s+em casa)?$/);
  if (mTer && ((/\bem casa\b/).test(t) || ITENS_CASA_RE.test(mTer[1]))) {
    const item = mTer[1].trim();
    if (item.length >= 2 && item.length <= 45) {
      return {
        texto:
          "💡 **Sobre ter “" + item + "” em casa:**\n\n" +
          "Para decidir se realmente vale a pena, vale olhar três critérios práticos:\n" +
          "1. **Frequência de uso:** você vai usar toda semana ou vai ficar encostado?\n" +
          "2. **Ganho real de tempo, saúde ou economia:** resolve um problema recorrente na sua rotina?\n" +
          "3. **Custo contínuo e espaço:** além do preço de compra, consome energia, manutenção ou espaço útil?\n\n" +
          "Se você me contar como pretende usar **" + item + "** no dia a dia, eu te ajudo a avaliar se compensa no seu caso!",
        origem: "🧠 raciocínio prático",
        ultimoTema: item
      };
    }
  }

  return null;
}

/* ================= 1. SAÚDE & EMERGÊNCIAS ================= */

function tratarSaudeEmergencia(t) {
  if (/\b(casa caiu|desabou|desabamento|teto caiu|parede caiu|soterrad[oa]|esmagad[oa]|escombros)\b/.test(t)) {
    return {
      texto:
        "🚨 **DESABAMENTO / SOTERRAMENTO — AJA COM SEGURANÇA:**\n\n" +
        "**1. Ligue imediatamente:**\n" +
        "• **193 — Corpo de Bombeiros** (pessoas presas, risco estrutural)\n" +
        "• **192 — SAMU** (atendimento médico)\n\n" +
        "**2. Não entre em área instável:**\n" +
        "• **Não entre** nem tente levantar escombros grandes se houver risco de novo desabamento, fio elétrico caído ou cheiro de gás.\n" +
        "• Se a vítima estiver acessível sem risco, **não a mova** e comprima sangramentos com pano limpo.\n\n" +
        "Ela está consciente e respondendo agora?",
      origem: "🚨 emergência médica",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(inconsciente|nao esta consciente|nao ta consciente|nao responde|desmaiou|nao respira|parou de respirar|convulsao|choque eletrico|dor no peito|falta de ar intensa|atropelad[oa]|acidente grave)\b/.test(t)) {
    return {
      texto:
        "🚨 **EMERGÊNCIA MÉDICA — LIGUE 192 (SAMU) IMEDIATAMENTE!**\n\n" +
        "**1. Acione o socorro agora:**\n" +
        "• **192 — SAMU** (ou **193 — Bombeiros** se houver risco no local / choque elétrico).\n" +
        "• Coloque o celular no **viva-voz** para receber orientação do médico regulador.\n\n" +
        "**2. Cuidados imediatos até o resgate chegar:**\n" +
        "• **Não mova** a pessoa se houve queda, fratura ou acidente grave (risco de lesão na coluna).\n" +
        "• **Choque elétrico:** desligue o disjuntor antes de tocar na vítima.\n" +
        "• **Se inconsciente, mas respirando (sem trauma de coluna):** vire de lado (**posição lateral de segurança**) para não engasgar.\n" +
        "• **Se NÃO respira normalmente:** inicie compressões rápidas no centro do peito (**RCP**) orientado pelo 192.\n" +
        "• **Nunca dê água, café ou remédio** para pessoa inconsciente ou passando mal.",
      origem: "🚨 emergência médica",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(sangrando muito|hemorragia|muito sangue|nao para de sangrar|jorra|jorrando)\b/.test(t)) {
    return {
      texto:
        "🚨 **HEMORRAGIA / SANGRAMENTO INTENSO — AJA AGORA:**\n\n" +
        "1. **Ligue 192 (SAMU)** ou leve imediatamente para a **UPA / Pronto-Socorro**.\n" +
        "2. **Comprima firme e sem parar** direto sobre o ferimento com um **pano limpo ou gaze**.\n" +
        "3. **Não retire o primeiro pano** mesmo se encharcar de sangue (se encharcar, coloque **outro pano por cima** e continue pressionando forte — tirar o pano arranca o coágulo).\n" +
        "4. Deite a pessoa e mantenha-a aquecida (não dê água nem comida se houver suspeita de choque/cirurgia).\n\n" +
        "Ela está consciente e respondendo agora?",
      origem: "🚨 emergência médica",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(engasgou|engasgo|engasgado|engasgada)\b/.test(t)) {
    return {
      texto:
        "🚨 **Engasgo Grave (Não consegue tossir nem falar):**\n\n" +
        "1. **Ligue 192 (SAMU) ou 193 (Bombeiros)** imediatamente.\n" +
        "2. **Adulto/criança maior (Manobra de Heimlich):** fique atrás da pessoa, feche uma mão em punho acima do umbigo (abaixo das costelas), segure com a outra mão e faça compressões rápidas **para dentro e para cima** até desobstruir.\n" +
        "3. **Bebê (< 1 ano):** apoie de bruços no antebraço com a cabeça mais baixa e dê **5 tapas firmes entre as escápulas** + **5 compressões no peito** se necessário (nunca aperte o abdômen de bebê).\n" +
        "• *Se a pessoa ainda tosse com força, incentive a continuar tossindo sem bater nas costas.*",
      origem: "🚨 primeiros socorros",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(corte|cortei|cortou|sangrando|sangramento)\b/.test(t) && !(/\b(cabelo|energia|agua|internet|gasto|salario)\b/).test(t)) {
    return {
      texto:
        "🩹 **Primeiros Socorros para Cortes e Sangramento:**\n\n" +
        "1. **Comprima firme** o ferimento com pano limpo ou gaze por **5 a 10 minutos sem ficar levantando para espiar**.\n" +
        "2. Se for pequeno, lave depois com água corrente e sabão neutro (não passe pó de café nem álcool direto dentro de corte aberto).\n" +
        "3. **Vá à UPA / ligue 192 se:** o sangue jorrar em jatos, não estancar em 10 min, o corte for profundo/aberto (precisar ponto) ou causado por metal enferrujado/sujo.",
      origem: "🩺 primeiros socorros",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(picada de abelha|abelha picou|marimbondo|vespa picou)\b/.test(t)) {
    return {
      texto:
        "🐝 **Picada de Abelha ou Vespa:**\n\n" +
        "• Se o ferrão ficou preso, raspe de lado com um cartão/unha (não aperte com pinça para não espremer mais veneno).\n" +
        "• Lave com água e sabão e aplique compressa fria/gelo envolto em pano.\n" +
        "• **🚨 LIGUE 192 / VÁ À UPA IMEDIATAMENTE se houver:** inchaço nos lábios, língua ou olhos, falta de ar, voz rouca, tontura ou placas vermelhas pelo corpo (sinal de alergia grave/anafilaxia).",
      origem: "🩺 primeiros socorros",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(braco|perna|ombro|punho|mao|pe|tornozelo|dedo|osso|clavicula|joelho)\b/.test(t) &&
      (/\b(caiu|quebrou|fratura|fraturou|deslocou|luxacao|torceu|machucou|inchado|roxo|doendo muito|nao mexe)\b/).test(t)) {
    return {
      texto:
        "🩹 **Suspeita de Fratura ou Luxação — O que fazer agora:**\n\n" +
        "**🚨 Vá direto ao Pronto-Socorro / UPA ou ligue 192 (SAMU) se houver:**\n" +
        "• Osso aparente, deformidade visível, sangramento ou dedos **frios, roxos ou dormentes**.\n\n" +
        "**✅ Cuidados seguros até o médico:**\n" +
        "1. **Não tente colocar no lugar.**\n" +
        "2. **Imobilize na posição atual** (no braço, use uma tipoia improvisada sem apertar).\n" +
        "3. **Gelo envolto em pano** por 15 minutos se não houver ferida aberta.\n\n" +
        "O membro está muito inchado ou torto?",
      origem: "🩺 primeiros socorros",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(queimadura|queimei|queimou)\b/.test(t) && !(/\b(vela|bobina|fusivel|motor|placa|chuveiro)\b/).test(t)) {
    return {
      texto:
        "🔥 **Primeiros Socorros para Queimaduras:**\n\n" +
        "1. **Resfrie na hora** com **água corrente em temperatura ambiente/fria** por **15 a 20 minutos** (nunca gelo direto).\n" +
        "2. **Retire anéis/relógios** antes de inchar.\n" +
        "3. **Não passe** pasta de dente, manteiga ou óleo e **não estoure bolhas**.\n" +
        "4. Procure a **UPA/192** se for extensa, profunda, elétrica, química ou no rosto/mãos/pés.",
      origem: "🩺 primeiros socorros",
      ultimoTema: "primeiros socorros"
    };
  }

  if (/\b(febre|gripe|resfriado|dor de garganta|dor de cabeca|enxaqueca|dengue|dor de barriga|diarreia|vomito|enjoo|pressao alta|pressao baixa|tontura)\b/.test(t) &&
      !(/\b(carro|moto|computador)\b/).test(t)) {
    let tema = "sintomas gerais", esp = "";
    if (/\bdengue\b/.test(t)) {
      tema = "suspeita de dengue";
      esp = "• **Hidratação intensa:** água e soro oral.\n• **NUNCA tome AAS (Aspirina), Ibuprofeno ou anti-inflamatórios** por conta própria.\n• **Procure urgência se houver:** dor abdominal forte, vômitos contínuos, tontura ou sangramento.";
    } else if (/\bfebre|gripe|resfriado|garganta\b/.test(t)) {
      tema = "febre / quadro gripal";
      esp = "• Repouso e bastante água/líquidos.\n• **Procure médico se:** febre > 39°C durar mais de 48–72h, ou houver falta de ar / dor no peito.";
    } else if (/\bdiarreia|vomito|dor de barriga|enjoo\b/.test(t)) {
      tema = "desconforto gastrointestinal";
      esp = "• Reidrate em goles pequenos de água ou soro oral; evite frituras, leite e café.\n• **Procure atendimento se:** não segurar líquidos, houver sangue ou febre alta.";
    } else if (/\bpressao|tontura\b/.test(t)) {
      tema = "pressão / tontura";
      esp = "• Sente-se em local ventilado e confira a pressão.\n• **Ligue 192 imediatamente se houver:** dor no peito, falta de ar, formigamento unilateral, fala enrolada ou desmaio.";
    } else {
      tema = "dor de cabeça / enxaqueca";
      esp = "• Descanse em lugar silencioso/escuro, beba água e use compressa fria na testa.\n• **Procure urgência se:** for dor súbita explosiva, após pancada ou com febre/rigidez no pescoço.";
    }
    return { texto: "🩺 **Orientação sobre " + tema + ":**\n\n" + esp + "\n\nℹ️ *Orientação educativa; não substitui avaliação médica.*", origem: "🩺 saúde", ultimoTema: tema };
  }

  return null;
}

/* ================= 2. MECÂNICA (MOTO E CARRO) ================= */

function tratarMecanica(t, ctx = {}) {
  if (COMIDA_RE.test(t)) return null;
  const veic = detectarVeiculoContexto(t, ctx);

  if ((/\b(tunar|aumentar potencia|fazer motor)\b/.test(t) && (veic === "moto" || /\b150\b|\b160\b/.test(t))) ||
      (/\b(preparar|melhorar|mexer)\b/.test(t) && (/\b(moto|motor|cg|titan|fan|150|160)\b/).test(t))) {
    return {
      texto:
        "🏍️ **Guia Completo para Tunar / Melhorar uma Moto 150:**\n\n" +
        "**1. Base em dia:** válvulas reguladas, vela nova, filtro limpo, embreagem firme e óleo correto.\n" +
        "**2. Ganho seguro sem abrir motor:**\n" +
        "• **Relação:** coroa maior = mais **arrancada**; coroa menor = mais **velocidade final**.\n" +
        "• **Vela de Iridium + filtro esportivo + escape (com DB Killer)**.\n" +
        "• **Carburação/Injeção:** em **carburada**, acerte o giclê de alta; em **injetada**, remapeamento em preparação maior.\n\n" +
        "A sua 150 é **carburada ou injetada**? E você quer mais **arrancada ou velocidade final**?",
      origem: "🔧 mecânica de motos",
      ultimoTema: "tunar moto 150"
    };
  }

  if (/\bcorrente\b/.test(t) && /\b(frouxa|folgada|esticar|barulho|batendo|lubrificar|graxa|oleo)\b/.test(t)) {
    return {
      texto:
        "⛓️ **Cuidados com a Corrente da Moto (Relação):**\n\n" +
        "• **Folga ideal:** geralmente **2 a 3 cm** de movimento no meio da corrente (nunca esticada feito corda de violão, senão força rolamento e coroa).\n" +
        "• **Limpeza e lubrificação:** limpe com querosene/desengraxante e escova macia, seque e passe **lubrificante próprio de corrente (ou óleo SAE 90)** a cada ~400–500 km ou depois de pegar chuva.\n" +
        "• **Hora de trocar:** se esticar e logo folgar de novo, ou se os dentes da coroa estiverem finos/pontudos ('dente de tubarão'), troque o kit completo (coroa + pinhão + corrente).",
      origem: "🏍️ mecânica de motos",
      ultimoTema: "corrente da moto"
    };
  }

  if (/\b(trocar oleo|troca de oleo|oleo do motor|oleo da moto|oleo do carro|nivel do oleo)\b/.test(t)) {
    const ehMoto = veic === "moto" || /\bmoto\b/.test(t);
    return {
      texto: ehMoto
        ? "🛢️ **Troca de Óleo em Moto:**\n• Em motos 125–160cc de uso diário, confira o nível semanalmente e troque geralmente a cada **1.000 a 1.500 km** (ou conforme o manual — nunca rode com nível baixo porque o óleo também lubrifica o câmbio e a embreagem).\n• Use sempre a viscosidade indicada pelo fabricante (ex.: **10W-30** ou **20W-50** específico para moto 4T JASO MA/MA2 — **nunca óleo de carro**, pois faz a embreagem patinar!)."
        : "🛢️ **Troca de Óleo em Carro:**\n• Respeite a quilometragem/prazo do manual (geralmente **5.000 km** para mineral ou **10.000 km / 1 ano** para sintético) e troque o **filtro de óleo** junto.\n• Meça na vareta com o carro em piso plano e motor frio/desligado há alguns minutos.",
      origem: "🔧 mecânica preventiva",
      ultimoTema: ehMoto ? "troca de óleo da moto" : "troca de óleo do carro"
    };
  }

  if (/\b(falhando na chuva|moto morrendo na chuva|molhou e falhou|cachimbo de vela|cachimbo da vela)\b/.test(t)) {
    return {
      texto:
        "🌧️ **Moto Falhando ou Morrendo na Chuva:**\n\n" +
        "• Causa nº 1: **umidade no cachimbo da vela**, cabo rachado ou filtro de ar encharcado — a faísca foge para o bloco do motor.\n" +
        "• **O que fazer na hora:** seque o cachimbo e a cerâmica da vela com pano seco. Se o cachimbo estiver frouxo ou trincado, troque por um novo com borracha de vedação boa (custa barato e resolve de vez).",
      origem: "🏍️ mecânica de motos",
      ultimoTema: "moto falhando na chuva"
    };
  }

  if (/\b(farol|seta|pisca|luz de freio|buzina)\b/.test(t) && /\b(nao acende|parou|queimou|fraco|nao funciona|fusivel)\b/.test(t)) {
    return {
      texto:
        "💡 **Parte Elétrica (Farol, Seta ou Luz de Freio Parou):**\n\n" +
        "1. Confira primeiro a **lâmpada** (filamento partido ou mau contato no soquete).\n" +
        "2. Confira a **caixa de fusíveis** (um fusível queimado corta o circuito na hora — troque sempre pela mesma amperagem, nunca por arame/papel alumínio!).\n" +
        "3. Se pisca rápido ou não pisca nada nas 4 setas, geralmente é o **relé do pisca**.",
      origem: "🔧 elétrica automotiva",
      ultimoTema: "parte elétrica do veículo"
    };
  }

  if (/\b(calibrar|calibragem|libras|psi|pneu careca|hora de trocar pneu)\b/.test(t)) {
    return {
      texto:
        "🛞 **Calibragem & Desgaste do Pneu:**\n\n" +
        "• **Calibre a cada 15 dias com os pneus frios**, seguindo a etiqueta na balança da moto (em geral ~25–29 PSI dianteiro / ~29–33 PSI traseiro) ou na coluna da porta do carro (~30–34 PSI).\n" +
        "• **Quando trocar:** olhe a marca **TWI** dentro dos sulcos da borracha — quando o piso encosta na elevação do TWI (1,6 mm), o pneu já está careca e perigoso na chuva (além de dar multa).",
      origem: "🔧 mecânica preventiva",
      ultimoTema: "calibragem de pneu"
    };
  }

  if (/\bcarburador\b/.test(t) || ((/\b(falhando|engasgando|afogando|morrendo na lenta|excesso de combustivel)\b/).test(t) && veic)) {
    const tipo = veic === "moto" ? "Moto" : "Carro";
    return {
      texto:
        "🔧 **Problema no Carburador (" + tipo + "):**\n\n" +
        "• **Morre na lenta:** giclê da lenta sujo, parafuso desregulado ou entrada de ar falso.\n" +
        "• **Vazando gasolina / afogando:** agulha da bóia travada (**não dê partida** se pingar no motor quente).\n" +
        "• **Engasga ao acelerar:** giclê principal sujo ou filtro entupido.\n\n" +
        "Limpe os giclês com descarbonizante e ar comprimido (sem enfiar arame duro). O que ela está fazendo agora?",
      origem: "🔧 mecânica",
      ultimoTema: "carburador"
    };
  }

  if ((/\bpneu\b/.test(t) && (/\b(furado|furou|vazio|murchou|esvaziou|arrumar|consertar|remendar|plugar|trocar)\b/).test(t)) ||
      (/\b(minha moto|meu carro)\s+(furou|esvaziou)\b/).test(t)) {
    if (veic === "moto") {
      return {
        texto:
          "🏍️ **Pneu Furado de MOTO:**\n\n" +
          "• **Liga leve (sem câmara):** use **kit macarrão** (ache o furo com sabão, passe o escareador, aplique com a agulha deixando 1,5 cm fora, gire 1/4 e puxe; corte o excesso e calibre).\n" +
          "• **Roda raiada (com câmara):** não use macarrão — precisa desmontar a roda, remendar a câmara com cola fria ou trocar.\n\n" +
          "Sua moto é de roda **raiada** ou **liga leve**?",
        origem: "🏍️ mecânica de motos",
        ultimoTema: "pneu furado de moto"
      };
    }

    return {
      texto:
        "🚗 **Pneu Furado de CARRO:**\n\n" +
        "1. Pare em piso plano, puxe o freio de mão, engate a 1ª (ou P) e calce a roda oposta.\n" +
        "2. Afrouxe 1/2 volta os parafusos antes de erguer o macaco na longarina.\n" +
        "3. Troque pelo **estepe**, aperte em cruz (X), abaixe e dê o aperto final.\n\n" +
        "Você está com o estepe no carro ou precisa achar uma **borracharia** próxima?",
      origem: "🚗 mecânica automotiva",
      ultimoTema: "borracharia"
    };
  }

  if (veic && (/\b(nao pega|nao liga|morreu|bateria|arranque|partida|freio|fervendo|esquentando|temperatura)\b/).test(t)) {
    if (/\b(fervendo|esquentando|temperatura)\b/.test(t)) {
      return { texto: "🌡️ **Motor Fervendo:** pare, desligue e **NUNCA abra a tampa do radiador quente**. Espere 30–40 min esfriar e cheque ventoinha e nível do líquido.", origem: "🔧 mecânica", ultimoTema: "motor fervendo" };
    }
    if (/\b(nao pega|nao liga|bateria|arranque|partida)\b/.test(t)) {
      return { texto: "🔋 **Não pega:** painel fraco ou 'tec-tec' → **bateria/polos**; painel forte sem barulho → **arranque/relé/fusível** (ou sensor de pezinho na moto); gira forte e não pega → **vela ou combustível**. O painel acende normal?", origem: "🔧 mecânica", ultimoTema: "partida do veículo" };
    }
    if (/\bfreio\b/.test(t)) {
      return { texto: "🛑 **Freio:** chiado metálico = pastilha/lona gasta; pedal/manete esponjoso = ar ou vazamento no fluido. Revise antes de pegar rodovia.", origem: "🔧 mecânica", ultimoTema: "freio do veículo" };
    }
  }

  return null;
}

/* ================= 3. ONDE FICA / LOCAIS PRÓXIMOS ================= */

const ESTADOS_RE = /^(?:pr|sp|rj|mg|rs|sc|ba|go|pe|ce|pa|df|es|mt|ms|am|rn|pb|al|pi|ma|se|ro|to|ac|ap|rr|parana|sao paulo)$/i;
const TIPOS_LUGAR_RE = /\b(posto(?:s)?(?: de combustivel| de gasolina)?|mecanica|mecanico|oficina(?: mecanica)?|borracharia|auto eletrica|hospital|upa|pronto socorro|posto de saude|farmacia|drogaria|restaurante|lanchonete|pizzaria|padaria|supermercado|mercado|hotel|pousada|banco|loterica|academia|shopping|rodoviaria|aeroporto|dentista|clinica|cartorio|correios|papelaria|pet\s*shop|veterinario|barbearia|estacionamento)\b/;

function obterCidadeSalva(ctx) {
  try {
    const ls = localStorage.getItem("bach_cidade");
    if (ls && ls.trim().length >= 2) return ls.trim();
  } catch {}
  return ctx?.cidade || null;
}

function extrairPedidoLocal(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (s.length > 260) return null;
  const t = norm(s);

  const pedeLocalizacaoCtx = /\b(localizacao|endereco|mapa|gps|rotas?|mais proxim[oa]|mais perto|aqui perto|perto de mim)\b/.test(t) ||
    /^(?:mostra|mostre|cade|manda|envia|ver|achar)\s+(?:a\s+|o\s+)?(?:localizacao|endereco|mapa|mais perto|mais proxim[oa]|isso)$/.test(t);

  const gatilhoLugar = pedeLocalizacaoCtx ||
    (/\b(onde fica|mais perto|mais proxim[oa]|aqui perto|perto de|tem algum|tem um|tem uma|onde tem|encontrar|localizar|endereco de|como chegar)\b/).test(t);

  if (!gatilhoLugar && !TIPOS_LUGAR_RE.test(t)) return null;
  if (/\b(o que fazer|como arrumar|como consertar|carburador|pneu furado)\b/.test(t)) return null;

  let mTipo = t.match(TIPOS_LUGAR_RE);
  let lugar = mTipo ? mTipo[0] : "";

  if (!lugar && pedeLocalizacaoCtx) {
    const textosCtx = [
      ctx.alvo,
      ctx.ultimoBot,
      ctx.session?.lastTopic
    ].filter(Boolean).join(" ");
    const mCtx = norm(textosCtx).match(TIPOS_LUGAR_RE);
    if (mCtx) lugar = mCtx[0];
  }

  let cidade = null;
  const mCid = t.match(/\b(?:aqui\s+(?:em|de|na|no)|em|na|no|de)\s+([a-z0-9\s]{3,40})$/);
  if (mCid) {
    const cand = mCid[1].replace(/\b(aqui|perto|agora|aberto|hoje)\b/g, "").trim();
    if (cand.length >= 3 && !TIPOS_LUGAR_RE.test(cand) && !ESTADOS_RE.test(cand)) {
      cidade = cand.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }
  }

  if (!lugar && mCid && cidade && (/\b(onde fica|como chegar|endereco de)\b/).test(t)) {
    lugar = (t.match(/(?:onde fica|como chegar(?:\s+em|\s+na|\s+no)?|endereco de)\s+(?:o|a|um|uma)?\s*(.+?)(?:\s+(?:aqui\s+)?(?:em|na|no|de)\s+[a-z0-9\s]{3,40})?$/)?.[1] || "").trim();
  }
  if (!lugar) return null;

  if (!cidade) cidade = obterCidadeSalva(ctx);
  return { lugar, cidade };
}

async function buscarLocal(raw, ctx = {}) {
  const info = extrairPedidoLocal(raw, ctx);
  if (!info) return null;

  const busca = info.cidade ? info.lugar + " " + info.cidade : info.lugar + " perto de mim";
  const gmapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(busca);
  const wazeUrl = "https://waze.com/ul?q=" + encodeURIComponent(info.cidade ? info.lugar + " " + info.cidade : info.lugar);
  const osmUrl = "https://www.openstreetmap.org/search?query=" + encodeURIComponent(info.cidade ? info.lugar + " " + info.cidade : info.lugar);

  let achados = [];
  if (info.cidade) {
    try {
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), 7000);
      const resp = await fetch(
        "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=br&q=" + encodeURIComponent(info.lugar + " " + info.cidade),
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
            const uf = d.address?.state || "";
            const end = [rua, bairro, cid, uf].filter(Boolean).join(" — ") || String(d.display_name || "").split(",").slice(0, 3).join(",");
            const pin = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.lat + "," + d.lon);
            return "• **" + nome + "**\n  📍 " + end + " — [Ver no Mapa](" + pin + ")";
          });
        }
      }
    } catch {}
  }

  const tituloCid = info.cidade ? " em " + info.cidade : " perto de você";
  let out = "📍 **Localizando: " + info.lugar + tituloCid + "**\n\n";
  if (achados.length) out += "**Locais encontrados no mapa:**\n" + achados.join("\n\n") + "\n\n";
  out += "**Abrir busca por distância no GPS agora:**\n" +
    "• 🗺️ [Abrir no Google Maps (" + busca + ")](" + gmapsUrl + ")\n" +
    "• 🚗 [Abrir rota no Waze](" + wazeUrl + ")\n" +
    "• 🌐 [Ver no OpenStreetMap](" + osmUrl + ")";

  if (!info.cidade) {
    out += "\n\n💡 *O link do Google Maps já usa o GPS do seu celular! Se quiser endereços exatos aqui no chat, me diga sua cidade + estado (ex.: `borracharia em Nova Esperança PR`).*";
  } else if (!(/\b[A-Z]{2}\b/).test(info.cidade)) {
    out += "\n\n💡 *Se existir outra cidade com esse nome, envie com a sigla do estado (ex.: `" + info.lugar + " em " + info.cidade + " PR`).*";
  }

  return { texto: out, origem: "📍 localização & mapas", ultimoTema: info.lugar + (info.cidade ? " em " + info.cidade : "") };
}

/* ================= 4. PLANO DE VIAGEM COMPLETO ================= */

function tratarViagem(raw, t) {
  if (String(raw || "").length > 320) return null;
  if (!(/\b(plano|roteiro|planejar|organizar|checklist|mala|viajar|viagem)\b/).test(t)) return null;
  if (!(/\b(viajar|viagem|ferias|passeio|turismo|roteiro|destino|praia|serra|estrada|mochila|mala)\b/).test(t)) return null;

  const mDias = t.match(/(\d{1,2})\s*dias?/);
  const dias = mDias ? Math.min(15, Math.max(1, Number(mDias[1]))) : 3;
  const mDest = raw.match(/\b(?:viajar\s+(?:para|pra)|para|pra|em|no|na|destino)\s+([A-Za-zÀ-ÿ0-9\s-]{3,40}?)(?:\s+(?:por|de|em|com|\d+\s+dias)|[?!.]|$)/i);
  let destino = mDest ? mDest[1].replace(/^(?:viajar\s+(?:para|pra)|ir\s+(?:para|pra))\s+/i, "").trim() : "";
  if (/^(viajar|viagem|descansar|passear|curtir|economizar|ir)$/i.test(destino)) destino = "";

  const estilo = /\bpraia|litoral|mar\b/.test(t) ? "praia"
    : /\bserra|frio|montanha|campo|cachoeira\b/.test(t) ? "serra / natureza"
    : /\bmoto|carro|estrada\b/.test(t) ? "viagem de estrada" : "lazer e turismo";
  const titulo = destino || "sua viagem (" + estilo + ")";

  const roteiroDias = [];
  for (let d = 1; d <= Math.min(dias, 5); d++) {
    if (d === 1) roteiroDias.push("**Dia 1 — Chegada:** deslocamento, check-in e caminhada leve pela região central para reconhecer mercados e farmácias.");
    else if (d === dias) roteiroDias.push("**Dia " + d + " — Retorno:** café reforçado, passeio curto perto da hospedagem, conferência de documentos e volta.");
    else if (d === 2) roteiroDias.push("**Dia 2 — Atrações principais:** visite os pontos principais cedo, almoce comida típica local e feche com passeio noturno leve.");
    else roteiroDias.push("**Dia " + d + " — Bate-volta:** explore um parque, mirante ou cidade vizinha levando água e lanche.");
  }

  return {
    texto:
      "✈️ **PLANO COMPLETO DE VIAGEM — " + titulo.toUpperCase() + " (" + dias + " dia" + (dias > 1 ? "s" : "") + ")**\n\n" +
      "**1. Preparação & Documentos:** RG/CNH, comprovantes, mapa offline e dinheiro trocado.\n\n" +
      "**2. Roteiro Dia a Dia:**\n" + roteiroDias.join("\n") + "\n\n" +
      "**3. Orçamento:** ~38% hospedagem • ~28% alimentação • ~18% transporte • ~16% passeios/imprevistos.\n\n" +
      "**4. Mala Essencial:** roupas por camadas + capa de chuva, kit farmacinha e powerbank.\n\n" +
      (destino
        ? "Quer adaptar para **moto, carro ou orçamento econômico** em " + destino + "?"
        : "Me diga **qual cidade**, **quantos dias** e como vai viajar para eu personalizar!"),
    origem: "✈️ plano de viagem",
    ultimoTema: "viagem " + titulo
  };
}

/* ================= 5. COMIDAS & RECEITAS ================= */

const RECEITAS_COMPLETAS = [
  {
    k: /\b(miojo|macarrao instantaneo)\b/,
    texto:
      "🍜 **COMO FAZER MIOJO (Clássico + Turbinado)**\n\n" +
      "**1. Clássico (~3 min):** ferva **400 ml de água**, cozinhe o macarrão por **3 minutos**, desligue o fogo (se quiser mais cremoso, tire metade da água) e misture o sachê.\n\n" +
      "**2. Turbinado:** nos últimos 40s, quebre 1 ovo por cima e tampe; depois misture 1 colher de requeijão ou queijo ralado. Sem sachê: refogue alho na manteiga + 1 colher de shoyu + queijo!"
  },
  {
    k: /\b(strogonoff|estrogonofe)\b/,
    texto:
      "🍲 **STROGONOFF COMPLETO**\n\nSele 500 g de frango/carne em cubos em panela quente e reserve. Doure cebola e alho na manteiga, volte a carne, adicione 2 col. de ketchup + 1 de mostarda + 3 de molho de tomate (3–4 min). Abaixe para fogo mínimo/desligue e misture 1 caixinha de creme de leite."
  },
  {
    k: /\b(lamen|ramen)\b/,
    texto:
      "🍜 **LÁMEN CASEIRO**\n\n1. Ovo cremoso: ferva por **6 min 30s** e resfrie na água gelada.\n2. Sele 300 g de carne/lombo fatiado com shoyu.\n3. Caldo: refogue alho e gengibre, junte 1 L de caldo + 3 col. de shoyu e ferva 10 min.\n4. Monte na tigela com o macarrão cozido separado, caldo quente, carne, ovo e cebolinha."
  },
  {
    k: /\bpad thai\b/,
    texto:
      "🥢 **PAD THAI:** hidrate 200 g de macarrão de arroz em água morna (10 min). Frite frango/camarão, mexa 2 ovos com alho, junte o macarrão e o molho (3 col. shoyu + 2 açúcar mascavo + suco de 1 limão + pimenta) e finalize com amendoim e cebolinha."
  },
  {
    k: /\b(shawarma|kebab|esfiha|homus)\b/,
    texto:
      "🥙 **SHAWARMA ÁRABE:** marine 500 g de frango em tiras com limão, azeite, alho, cominho, páprica e canela; grelhe em fogo alto. Enrole no pão sírio/rap10 com molho de alho (iogurte + maionese + alho + limão), tomate e alface."
  },
  {
    k: /\bceviche\b/,
    texto:
      "🐟 **CEVICHE PERUANO:** misture 400 g de peixe branco em cubos com sal, pimenta, coentro, cebola roxa fatiada e suco de 4–5 limões; gele 10–15 min e sirva."
  },
  {
    k: /\b(tacos?|burrito|guacamole|mexican[oa])\b/,
    texto:
      "🌮 **TACOS MEXICANOS + GUACAMOLE:** doure 400 g de carne moída com páprica e cominho; misture 1/2 abacate amassado com tomate, cebola, coentro e limão; sirva em tortilhas tostadas."
  },
  {
    k: /\b(butter chicken|curry indiano|frango ao curry)\b/,
    texto:
      "🍛 **FRANGO AO CURRY:** sele 500 g de frango com curry, páprica e sal; junte cebola, alho, gengibre, 3 col. de molho de tomate e 200 ml de leite de coco em fogo baixo por 10 min."
  },
  {
    k: /\b(baiao de dois|moqueca)\b/,
    texto:
      "🇧🇷 **BAIÃO DE DOIS:** doure queijo coalho, frite bacon/carne seca, refogue cebola/alho/pimentão com 2 xícaras de arroz cru e cozinhe com 2 xícaras de feijão-de-corda e 3 xícaras do caldo até secar; misture o queijo e cheiro-verde."
  },
  {
    k: /\bescondidinho\b/,
    texto:
      "🥧 **ESCONDIDINHO DE CARNE/FRANGO:** cozinhe 600 g de mandioca/batata e amasse com 1 col. de manteiga + 1/2 xícara de leite + sal. Refogue 500 g de carne moída/desfiada com alho, cebola e extrato de tomate. Monte em camadas (purê + recheio + purê + queijo por cima) e leve ao forno a **200 °C por ~20 min** até gratinar."
  },
  {
    k: /\btapioca\b/,
    texto:
      "🫓 **TAPIOCA PERFEITA (sem quebrar):** peneire 4 a 5 colheres de goma hidratada direto na frigideira quente (sem óleo). Espere 1 minuto até unir sem mexer, coloque o recheio (queijo + frango/ovo/banana com canela), dobre ao meio e deixe mais 30 segundos."
  },
  {
    k: /\bbife acebolado\b/,
    texto:
      "🥩 **BIFE ACEBOLADO SUCULENTO:** deixe a frigideira bem quente antes de colocar o bife temperado com alho e sal; sele 2 min de um lado e 1–2 min do outro sem ficar furando. Tire os bifes, jogue cebola fatiada com 1 pingo de água/shoyu na mesma panela para pegar o fundo e cubra os bifes."
  },
  {
    k: /\bbatata rustica|batata na airfryer\b/,
    texto:
      "🍟 **BATATA RÚSTICA NA AIRFRYER:** corte batatas em gomos, seque bem no pano, misture com 1 col. de azeite, páprica, alho em pó, orégano e sal. Coloque a **200 °C por 18–22 min**, sacudindo a cesta na metade do tempo."
  },
  {
    k: /\blasanha\b/,
    texto:
      "🍝 **LASANHA PRÁTICA:** alterne em um refratário: molho de carne moída bem úmido → massa de lasanha pré-cozida/direta ao forno → presunto → muçarela → molho branco/creme de leite. Termine com bastante molho e queijo, cubra com alumínio por 25 min a **190 °C** e destampe 10 min para dourar."
  },
  {
    k: /\bpanqueca\b/,
    texto:
      "🥞 **PANQUECA RECHEADA:** bata no liquidificador 1 xícara de leite + 1 xícara de farinha + 1 ovo + 1 col. de óleo + pitada de sal. Doure discos finos na frigideira untada, recheie com carne moída ou frango cremoso, enrole, cubra com molho de tomate e queijo."
  },
  {
    k: /\bfeijao tropeiro\b/,
    texto:
      "🥘 **FEIJÃO TROPEIRO:** frite bacon e calabresa em cubinhos, junte alho, cebola e couve fatiada fina; misture 2 xícaras de feijão cozido **escorrido (sem caldo)**, 2 ovos mexidos, cheiro-verde e vá colocando farinha de mandioca aos poucos até ficar soltinho e úmido."
  },
  {
    k: /\barroz\b/,
    texto:
      "🍚 **ARROZ SOLTINHO:** refogue 2 dentes de alho no óleo, junte 1 xícara de arroz, despeje 2 xícaras de água fervente + sal, abaixe pro mínimo semi-tampado (~13 min) e deixe 5 min tampado."
  },
  {
    k: /\b(alho e oleo|macarrao)\b/,
    texto:
      "🍝 **MACARRÃO ALHO E ÓLEO:** cozinhe 250 g de espaguete *al dente* (guarde 1 concha da água), doure 4 dentes de alho no azeite em fogo baixo e misture tudo com 1/2 concha da água + queijo ralado."
  },
  {
    k: /\bomelete\b/,
    texto: "🍳 **OMELETE CREMOSO:** bata 2–3 ovos com 1 col. de leite/água e sal, cozinhe em fogo baixo puxando as bordas, recheie e dobre ainda macio."
  },
  {
    k: /\bbrigadeiro\b/,
    texto: "🍫 **BRIGADEIRO:** misture 1 leite condensado + 1 col. manteiga + 3 col. chocolate 50% e mexa em fogo baixo até soltar do fundo."
  }
];

function montarCatalogoComidas(ehDiferente = false) {
  return (
    (ehDiferente
      ? "🍽️ **Sugestões de Comidas Diferentes (do rápido ao especial):**\n\n"
      : "🍽️ **Boas opções de Comidas & Receitas:**\n\n") +
    "1. **Strogonoff** (~20 min) • 2. **Shawarma Árabe** • 3. **Tacos Mexicanos** • 4. **Miojo Turbinado**\n" +
    "5. **Lámen Caseiro** • 6. **Pad Thai** • 7. **Frango ao Curry** • 8. **Baião de Dois**\n" +
    "9. **Escondidinho** • 10. **Tapioca Recheada**\n\n" +
    "Qual dessas você quer fazer? Mande o **número (1 a 10)** ou o **nome** (ou me diga o que tem na geladeira)."
  );
}

function tratarComidas(raw, t) {
  for (const r of RECEITAS_COMPLETAS) {
    if (r.k.test(t) && r.texto) return { texto: r.texto, origem: "🍽️ culinária & receitas", ultimoTema: "receitas de comidas" };
  }
  if (/\b(comidas? diferentes?|pratos? diferentes?|comida exotica|comer algo diferente|o que fazer para comer|o que comer hoje|ideias? de comida|sugestao de comida|janta diferente|almoco diferente|receitas? de comidas?|receitas? boas?|receitas? faceis|receitas? rapidas|recomenda\w* (?:uma )?comida|indica\w* (?:uma )?comida|comida boa|boas comidas|quero comer algo|qual comida)\b/.test(t)) {
    return { texto: montarCatalogoComidas(/diferente|exotic/.test(t)), origem: "🍽️ culinária & receitas", ultimoTema: "receitas de comidas" };
  }
  return null;
}

/* ================= ROTEADORES ================= */

function handleSync(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 450 || (/^===\s*(?:CONVERSA|CENTRAL)/i).test(s) || (/👤 Você:|🧠 BACH:/i).test(s)) return null;
  const t = norm(s);
  if (!t) return null;

  const pend = tratarRespostaPendentePraticas(t, ctx);
  if (pend) return pend;

  const cot = tratarCotidianoPratico(s, t);
  if (cot) return cot;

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
  extrairPedidoLocal,
  detectarVeiculoContexto
};
