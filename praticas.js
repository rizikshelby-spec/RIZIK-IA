/* BACH AI 7.4 — CONHECIMENTO PRÁTICO COMPLETO
 * - Ignora textos longos ou históricos de chat colados.
 * - Limpa destino de viagem e responde pendências técnicas sem precisar marcar (↩).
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

const COMIDA_RE = /\b(miojo|arroz|feijao|macarrao|comida|comidas|receita|receitas|lamen|ramen|bolo|ovo|frango|carne|strogonoff|estrogonofe|pizza|pao|cafe|cha|suco|doce|tacos|shawarma|ceviche|curry|panqueca|omelete|brigadeiro|pudim|baiao)\b/;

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

/* ================= 0. RESPOSTAS A PERGUNTAS PENDENTES DE PRÁTICAS ================= */

function tratarRespostaPendentePraticas(t, ctx = {}) {
  const qBot = norm(ctx.session?.lastBotQuestion || "");
  const lastIntent = ctx.session?.lastBotIntent || "";
  if (!qBot && lastIntent !== "culinaria") return null;
  if (t.split(" ").length > 8) return null;

  if (/carburada ou injetada|arrancada.*velocidade final/.test(qBot)) {
    if (/\bcarburad[oa]\b/.test(t)) {
      return {
        texto:
          "🔧 **Preparação para Moto 150 Carburada:**\n\n" +
          "• **Acerto obrigatório:** se colocar filtro esportivo ou escape mais aberto, suba o **giclê de alta** em 2–5 pontos para não empobrecer a mistura e superaquecer a cabeça do pistão.\n" +
          "• **Carburador maior (opcional):** trocar pelo carburador da Twister/CRF 230 dá fôlego extra em média/alta quando combinado com comando preparado.\n" +
          "• **Relação:** coroa maior (+2 ou +3 dentes) deixa a saída muito mais esperta na cidade.\n\n" +
          "Quer focar mais em **arrancada** ou **velocidade final**?",
        origem: "🔧 mecânica de motos"
      };
    }
    if (/\binjetad[oa]\b/.test(t)) {
      return {
        texto:
          "🔧 **Preparação para Moto 150 Injetada (Mix / Flex):**\n\n" +
          "• **Sem erro de mistura:** a central ajusta um pouco sozinha em alterações leves (vela Iridium + relação), mas se abrir muito filtro + escape ou aumentar cilindrada (170/190cc), o ideal é **remapear a ECU** ou usar bico de maior vazão.\n" +
          "• **Custo-benefício imediato:** kit relação bem escolhido + pneus novos + revisão de bomba/bico.\n\n" +
          "Você prefere mais **arrancada na cidade** ou **final na estrada**?",
        origem: "🔧 mecânica de motos"
      };
    }
    if (/\barrancada|forca|saida\b/.test(t)) {
      return {
        texto: "⚡ **Foco em Arrancada (CG/150):**\n• Suba **2 a 3 dentes na coroa** (ou reduza 1 dente no pinhão) — a moto sai muito mais forte e sobe ladeiras em marcha mais alta.\n• Só lembre que a rotação na estrada vai ficar um pouco maior.",
        origem: "🔧 mecânica de motos"
      };
    }
    if (/\bvelocidade final|final|estrada\b/.test(t)) {
      return {
        texto: "🛣️ **Foco em Velocidade Final (CG/150):**\n• Diminua **2 dentes na coroa** (ou suba 1 no pinhão) para alongar as marchas e o motor trabalhar mais aliviado na rodovia.\n• Se alongar demais sem força no motor, a 5ª marcha perde fôlego em subida.",
        origem: "🔧 mecânica de motos"
      };
    }
    if (/\bvisual|estetica\b/.test(t)) {
      return {
        texto: "✨ **Foco em Visual (sem dor de cabeça com blitz):**\n• Manetes esportivos reguláveis, retrovisores estilo naked homologados, fita/pintura de roda e farol/setas dentro do padrão permitido.\n• Evite dobrar placa, tirar retrovisor ou rodar com escape aberto demais.",
        origem: "🔧 mecânica de motos"
      };
    }
  }

  if (/raiada.*liga leve|com camara.*sem camara/.test(qBot)) {
    if (/\braiad[oa]|com camara\b/.test(t)) {
      return {
        texto: "🛞 Como é **roda raiada (com câmara)**, vai precisar tirar a roda, descolar o pneu com espátulas e remendar a câmara com cola fria e estrela (ou trocar a câmara). Se estiver na rua sem ferramentas, o melhor é ir empurrando/devagar até a borracharia mais próxima para não rasgar o pneu.",
        origem: "🏍️ mecânica de motos"
      };
    }
    if (/\bliga leve|sem camara|tubeless\b/.test(t)) {
      return {
        texto: "🛞 Como é **roda de liga leve (sem câmara)**, com um **kit macarrão** e uma bomba portátil dá para vedar o furo em 5 minutos sem nem tirar a roda da moto!",
        origem: "🏍️ mecânica de motos"
      };
    }
  }

  if (lastIntent === "culinaria" || /qual dessas voce quer fazer/i.test(qBot)) {
    const mapaNum = {
      "1": "strogonoff", "2": "shawarma", "3": "tacos", "4": "miojo",
      "5": "lamen", "6": "pad thai", "7": "frango ao curry", "8": "baiao de dois"
    };
    const chave = mapaNum[t] || t;
    for (const r of RECEITAS_COMPLETAS) {
      if (r.k.test(chave)) return { texto: r.texto, origem: "🍽️ culinária & receitas" };
    }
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
        "• Se houver sangramento visível, pressione com um **pano limpo** de forma firme e contínua.\n" +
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
        "• Mão ou dedos **frios, roxos, pálidos ou dormentes/formigando**.\n\n" +
        "**✅ Primeiros cuidados seguros até chegar ao médico:**\n" +
        "1. **Não tente colocar o osso ou articulação no lugar.**\n" +
        "2. **Imobilize na posição em que está:** para o braço, use uma tipoia improvisada (lenço ou camiseta) apoiando do punho ao pescoço sem apertar.\n" +
        "3. **Gelo protegido:** aplique bolsa de gelo envolta em pano por 15 minutos se não houver ferida aberta.\n\n" +
        "O membro está inchado, torto ou ele consegue mexer os dedos normalmente?",
      origem: "🩺 primeiros socorros"
    };
  }

  if (/\b(queimadura|queimei|queimou)\b/.test(t) && !/\b(vela|bobina|fusivel|motor|placa|chuveiro)\b/.test(t)) {
    return {
      texto:
        "🔥 **Primeiros Socorros para Queimaduras:**\n\n" +
        "1. **Resfrie imediatamente** com **água corrente em temperatura ambiente/fria** por **15 a 20 minutos** (nunca use gelo direto).\n" +
        "2. **Retire anéis, relógios ou roupas** que não estejam grudadas antes de inchar.\n" +
        "3. **Não passe** pasta de dente, manteiga, óleo ou café, e **não estoure bolhas**.\n" +
        "4. Cubra suavemente com gaze estéril ou plástico filme limpo.\n" +
        "5. **Procure a UPA/192** se for extensa, profunda, elétrica, química ou no rosto/mãos/pés.",
      origem: "🩺 primeiros socorros"
    };
  }

  if (/\b(febre|gripe|resfriado|dor de garganta|dor de cabeca|enxaqueca|dengue|dor de barriga|diarreia|vomito|enjoo|pressao alta|pressao baixa|tontura)\b/.test(t) &&
      !/\b(carro|moto|computador)\b/.test(t)) {
    let tema = "sintomas gerais", esp = "";
    if (/\bdengue\b/.test(t)) {
      tema = "suspeita de dengue";
      esp = "• **Hidratação intensa:** água, soro oral e líquidos.\n• **NUNCA tome AAS (Aspirina), Ibuprofeno ou anti-inflamatórios** por conta própria.\n• **Vá ao hospital na hora se houver:** dor abdominal forte, vômitos persistentes, tontura ao levantar ou sangramentos.";
    } else if (/\bfebre|gripe|resfriado|garganta\b/.test(t)) {
      tema = "febre / quadro gripal";
      esp = "• Repouso, bastante água/chás mornos e ambiente ventilado.\n• **Procure médico se:** febre > 39°C durar mais de 48–72h, ou houver falta de ar / dor no peito.";
    } else if (/\bdiarreia|vomito|dor de barriga|enjoo\b/.test(t)) {
      tema = "desconforto gastrointestinal";
      esp = "• Reidrate em goles pequenos e frequentes de água ou soro oral; evite frituras, leite e café por 24–48h.\n• **Procure atendimento se:** não segurar líquidos, houver sangue ou febre alta.";
    } else if (/\bpressao|tontura\b/.test(t)) {
      tema = "pressão / tontura";
      esp = "• Sente-se/deite-se em local ventilado e confira a pressão se possível.\n• **Ligue 192 imediatamente se houver:** dor no peito, falta de ar, formigamento de um lado do corpo, fala enrolada ou desmaio.";
    } else {
      tema = "dor de cabeça / enxaqueca";
      esp = "• Descanse em lugar silencioso/escuro, beba um copo de água e use compressa fria na testa.\n• **Procure urgência se:** for dor súbita muito forte, vier após pancada ou com febre/visão dupla.";
    }
    return { texto: "🩺 **Orientação sobre " + tema + ":**\n\n" + esp + "\n\nℹ️ *Orientação educativa; não substitui avaliação médica.*", origem: "🩺 saúde" };
  }

  return null;
}

/* ================= 2. MECÂNICA (MOTO E CARRO) ================= */

function tratarMecanica(t, ctx = {}) {
  if (COMIDA_RE.test(t)) return null;
  const veic = detectarVeiculoContexto(t, ctx);

  if ((/\b(tunar|aumentar potencia|fazer motor)\b/.test(t) && (veic === "moto" || /\b150\b|\b160\b/.test(t))) ||
      (/\b(preparar|melhorar|mexer)\b/.test(t) && /\b(moto|motor|cg|titan|fan|150|160)\b/.test(t))) {
    return {
      texto:
        "🏍️ **Guia Completo para Tunar / Melhorar uma Moto 150 (Honda CG/Titan/Fan ou Yamaha):**\n\n" +
        "**1. Revisão Base (antes de mexer):**\n" +
        "• Válvulas reguladas, vela nova, filtro limpo, embreagem firme e óleo na viscosidade correta.\n\n" +
        "**2. Ganho Leve e Seguro (sem abrir motor):**\n" +
        "• **Kit Relação:** mais dentes na coroa = mais **arrancada**; menos dentes na coroa = mais **velocidade final**.\n" +
        "• **Vela de Iridium + filtro esportivo + escape esportivo (com DB Killer)**.\n" +
        "• **Carburação / Injeção:** em **carburada**, acerte o giclê de alta ao abrir filtro/escape; em **injetada**, remapeamento em preparação maior.\n\n" +
        "**3. Preparação Pesada (abrindo motor):**\n" +
        "• Kit cilindro **170cc/190cc** + comando preparado + retrabalho de cabeçote (exige troca de óleo a cada 1.000 km).\n\n" +
        "A sua 150 é **carburada ou injetada**? E você quer mais **arrancada, velocidade final ou visual**?",
      origem: "🔧 mecânica de motos"
    };
  }

  if (/\bcarburador\b/.test(t) || (/\b(falhando|engasgando|afogando|morrendo na lenta|excesso de combustivel)\b/.test(t) && veic)) {
    const tipo = veic === "moto" ? "Moto" : "Carro";
    const ehMoto = veic === "moto";
    return {
      texto:
        "🔧 **Problema no Carburador (" + tipo + ") — Diagnóstico e Solução:**\n\n" +
        "• **Morre na lenta:** giclê da lenta entupido, parafuso da lenta desregulado ou entrada de ar falso.\n" +
        "• **Afogando / vazando gasolina:** agulha da bóia travada ou bóia encharcada (se estiver pingando no motor quente, **NÃO dê partida** pelo risco de fogo!).\n" +
        "• **Engasga ao acelerar:** giclê principal sujo ou filtro entupido.\n\n" +
        "**O que checar e limpar:**\n" +
        "1. Confira afogador, mangueiras e " + (ehMoto ? "dreno da cuba + torneirinha/reserva" : "filtro de combustível + bomba") + ".\n" +
        "2. Limpe os giclês com **descarbonizante (CAR 80)** e ar comprimido — **nunca enfie arame duro** nos furinhos.\n\n" +
        "O que exatamente ele está fazendo agora: **não pega, morre na lenta, engasga ou está vazando gasolina**?",
      origem: "🔧 mecânica"
    };
  }

  if ((/\bpneu\b/.test(t) && /\b(furado|furou|vazio|murchou|esvaziou|arrumar|consertar|remendar|plugar|trocar)\b/.test(t)) ||
      /\b(minha moto|meu carro)\s+(furou|esvaziou)\b/.test(t)) {
    if (veic === "moto") {
      return {
        texto:
          "🏍️ **Como arrumar Pneu Furado de MOTO em casa:**\n\n" +
          "**✅ Pneu SEM CÂMARA (roda liga leve — Kit Macarrão):**\n" +
          "1. Apoie firme no cavalete, ache o furo com água e sabão e só tire o prego com a ferramenta pronta.\n" +
          "2. Passe o escareador, aplique o macarrão com a agulha deixando ~1,5 cm fora, gire 1/4 de volta e puxe.\n" +
          "3. Corte o excesso (~3 mm) e calibre (~28–33 PSI).\n\n" +
          "**✅ Pneu COM CÂMARA (roda raiada):**\n" +
          "• Não use macarrão. Solte o eixo, descole o pneu com 2 espátulas sem morder a câmara, ache o furo na água, lixe, passe cola fria, espere 3–5 min e aplique o remendo. Passe a mão por dentro do pneu antes de remontar!\n\n" +
          "Sua moto é de roda **raiada (com câmara)** ou **liga leve (sem câmara)**?",
        origem: "🏍️ mecânica de motos"
      };
    }

    return {
      texto:
        "🚗 **Como trocar ou consertar Pneu Furado de CARRO:**\n\n" +
        "1. Estacione em piso plano e firme, puxe o freio de mão, engate a 1ª (ou P) e calce a roda oposta.\n" +
        "2. Afrouxe 1/2 volta os parafusos antes de erguer no macaco (apoie na longarina reforçada).\n" +
        "3. Troque pelo **estepe**, encoste em cruz (X), abaixe e dê o aperto final.\n" +
        "*(Só use kit macarrão na banda de rodagem, nunca na lateral do pneu.)*\n\n" +
        "Você está com o estepe no carro ou precisa achar uma **borracharia** aberta perto de você?",
      origem: "🚗 mecânica automotiva"
    };
  }

  if (veic && /\b(nao pega|nao liga|morreu|bateria|arranque|partida|freio|fervendo|esquentando|temperatura)\b/.test(t)) {
    if (/\b(fervendo|esquentando|temperatura)\b/.test(t)) {
      return { texto: "🌡️ **Motor Fervendo:** pare imediatamente, desligue o motor e **NUNCA abra a tampa do radiador quente** (risco grave de queimadura). Espere 30–40 min esfriar e cheque ventoinha, mangueiras e nível do líquido.", origem: "🔧 mecânica" };
    }
    if (/\b(nao pega|nao liga|bateria|arranque|partida)\b/.test(t)) {
      return { texto: "🔋 **Não pega:** se o painel acende fraco ou faz 'tec-tec' → **bateria/polos**; se acende forte sem barulho → **arranque/relé/fusível** (ou sensor de pezinho/corta-corrente na moto); se gira forte e não pega → **vela/faísca ou combustível**. O painel chega a acender normal?", origem: "🔧 mecânica" };
    }
    if (/\bfreio\b/.test(t)) {
      return { texto: "🛑 **Problema no Freio:** chiado metálico = pastilha/lona no ferro; pedal/manete esponjoso = ar ou vazamento no fluido. Use freio motor e revise antes de pegar rodovia.", origem: "🔧 mecânica" };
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
  if (s.length > 260) return null;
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
  if (achados.length) out += "**Locais encontrados no mapa:**\n" + achados.join("\n\n") + "\n\n";
  out += "**Abrir busca por distância em tempo real:**\n" +
    "• 🗺️ [Abrir no Google Maps (" + busca + ")](" + gmapsUrl + ")\n" +
    "• 🚗 [Abrir rota no Waze](" + wazeUrl + ")\n" +
    "• 🌐 [Ver no OpenStreetMap](" + osmUrl + ")";
  if (!info.cidade) out += "\n\n💡 *Me diga sua cidade (ex.: `moro em Nova Esperança`) para filtrar automaticamente!*";
  return { texto: out, origem: "📍 localização & mapas" };
}

/* ================= 4. PLANO DE VIAGEM COMPLETO ================= */

function tratarViagem(raw, t) {
  if (String(raw || "").length > 320) return null;
  if (!/\b(plano|roteiro|planejar|organizar|checklist|mala|viajar|viagem)\b/.test(t)) return null;
  if (!/\b(viajar|viagem|ferias|passeio|turismo|roteiro|destino|praia|serra|estrada|mochila|mala)\b/.test(t)) return null;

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
    else if (d === dias) roteiroDias.push("**Dia " + d + " — Retorno:** café reforçado, passeio curto perto da hospedagem, conferência de documentos/tomadas e volta.");
    else if (d === 2) roteiroDias.push("**Dia 2 — Atrações principais:** visite os pontos principais cedo, almoce comida típica local e feche com passeio noturno leve.");
    else roteiroDias.push("**Dia " + d + " — Bate-volta:** explore um parque, mirante ou cidade vizinha levando água e lanche.");
  }

  return {
    texto:
      "✈️ **PLANO COMPLETO DE VIAGEM — " + titulo.toUpperCase() + " (" + dias + " dia" + (dias > 1 ? "s" : "") + ")**\n\n" +
      "**1. Preparação & Documentos:** RG/CNH, comprovantes de hospedagem, mapa offline no Google Maps e dinheiro trocado.\n\n" +
      "**2. Roteiro Dia a Dia:**\n" + roteiroDias.join("\n") + "\n\n" +
      "**3. Divisão de Orçamento:** ~38% hospedagem • ~28% alimentação • ~18% transporte • ~16% passeios e imprevistos.\n\n" +
      "**4. Mala Essencial:** roupas por camadas + casaco/capa de chuva, kit farmacinha (analgésico, antialérgico, protetor solar, repelente) e powerbank.\n\n" +
      (destino
        ? "Quer adaptar para **moto, carro ou orçamento econômico** em " + destino + "?"
        : "Me diga **qual cidade**, **quantos dias** e se vai de **moto, carro, ônibus ou avião** para eu personalizar!"),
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
      "1. Coloque **400 ml de água** (~2 xícaras) em uma panela e leve ao fogo alto até ferver.\n" +
      "2. Quando ferver, coloque o bloco de macarrão e cozinhe por **3 minutos**, mexendo com um garfo na metade para soltar os fios.\n" +
      "3. **Desligue o fogo** (se quiser mais cremoso e menos aguado, tire metade da água antes), misture o sachê de tempero e sirva quente.\n\n" +
      "**🔥 2. Modo Turbinado (fica muito melhor!):**\n" +
      "• **Com ovo e queijo:** nos últimos 40 segundos, quebre 1 ovo por cima e tampe a panela; desligue e misture o tempero + 1 colher de requeijão ou queijo ralado.\n" +
      "• **Sem o sachê (mais natural):** escorra o macarrão, refogue 1 dente de alho na manteiga, junte 1 colher de shoyu ou molho de tomate, orégano e queijo!"
  },
  {
    k: /\b(strogonoff|estrogonofe)\b/,
    texto:
      "🍲 **STROGONOFF DE FRANGO OU CARNE COMPLETO — Passo a Passo**\n\n" +
      "**Ingredientes:** 500 g de peito de frango (ou alcatra) em cubos • 1 cebola • 2 dentes de alho • 2 colheres (sopa) de ketchup + 1 de mostarda + 3 de molho/extrato de tomate • 1 caixinha (200 g) de creme de leite • manteiga/óleo, sal e pimenta.\n\n" +
      "**Preparo:**\n" +
      "1. Tempere e sele o frango/carne em panela bem quente até dourar (aos poucos para não juntar água) e reserve.\n" +
      "2. Doure cebola e alho na manteiga, volte a carne, adicione ketchup, mostarda e molho de tomate e cozinhe 3–4 min.\n" +
      "3. **Abaixe para fogo mínimo (ou desligue)** e misture o creme de leite sem deixar ferver forte.\n" +
      "4. Sirva com arroz branco e batata palha!"
  },
  {
    k: /\b(lamen|ramen)\b/,
    texto:
      "🍜 **LÁMEN (RAMEN) CASEIRO COMPLETO — Passo a Passo**\n\n" +
      "**Ingredientes:** 2 pacotes de macarrão lámen (sem o sachê) • 1 L de caldo de frango/carne • 300 g de carne/lombo/frango fatiado fino • 3 colheres de shoyu • 2 dentes de alho + gengibre ralado • 2 ovos • cebolinha e gergelim.\n\n" +
      "**Preparo:**\n" +
      "1. **Ovo cremoso:** cozinhe em água fervente por **6 min 30 seg**, resfrie na água gelada e descasque.\n" +
      "2. **Carne:** sele em frigideira quente com sal e 1 colher de shoyu.\n" +
      "3. **Caldo:** refogue alho e gengibre por 30s, junte o caldo + 2 colheres de shoyu e ferva 10 min.\n" +
      "4. Cozinhe o macarrão separado, monte na tigela com caldo quente, carne, ovo ao meio e cebolinha."
  },
  {
    k: /\bpad thai\b/,
    texto:
      "🥢 **PAD THAI (Macarrão Tailandês) — Receita Completa**\n\n" +
      "1. Hidrate **200 g de macarrão de arroz** em água morna por 10 min.\n" +
      "2. Misture o molho: 3 colheres de shoyu + 2 de açúcar mascavo + suco de 1 limão + pimenta.\n" +
      "3. Frite 250 g de frango/camarão em frigideira quente, empurre pro lado, mexa 2 ovos com alho, junte o macarrão e o molho por 2–3 min.\n" +
      "4. Finalize com amendoim torrado picado, cebolinha e limão."
  },
  {
    k: /\b(shawarma|kebab|esfiha|homus)\b/,
    texto:
      "🥙 **SHAWARMA DE FRANGO ÁRABE — Receita Completa**\n\n" +
      "1. Marine 500 g de frango em tiras por 20 min com limão, azeite, alho, cominho, páprica, canela em pó, sal e pimenta.\n" +
      "2. Grelhe em fogo alto até dourar.\n" +
      "3. Molho de alho: 4 colheres de iogurte natural + 2 de maionese + 1 dente de alho bem ralado + limão e sal.\n" +
      "4. Monte no pão sírio/rap10 com tomate, cebola roxa, alface e picles, enrole e toste 30s."
  },
  {
    k: /\bceviche\b/,
    texto:
      "🐟 **CEVICHE PERUANO — Receita Completa**\n\n" +
      "1. Deixe 1 cebola roxa fatiada fina em água gelada por 10 min.\n" +
      "2. Misture 400 g de peixe branco fresco em cubos com sal, alho amassado, pimenta dedo-de-moça e suco de **4–5 limões**.\n" +
      "3. Gele por **10–15 min**, junte coentro e a cebola escorrida e sirva com milho e batata-doce."
  },
  {
    k: /\b(tacos?|burrito|guacamole|mexican[oa])\b/,
    texto:
      "🌮 **TACOS MEXICANOS + GUACAMOLE — Receita Completa**\n\n" +
      "1. Doure 400 g de carne moída com cebola, alho, páprica defumada, cominho, extrato de tomate e sal.\n" +
      "2. **Guacamole:** amasse 1/2 abacate firme e misture tomate sem semente, cebola roxa, coentro, sal e suco de 1 limão.\n" +
      "3. Toste tortilhas/rap10 20s, recheie com a carne, queijo, alface e guacamole."
  },
  {
    k: /\b(butter chicken|curry indiano|frango ao curry)\b/,
    texto:
      "🍛 **FRANGO AO CURRY CREMOSO — Receita Completa**\n\n" +
      "1. Sele 500 g de frango temperado com sal, curry e páprica na manteiga.\n" +
      "2. Doure cebola, alho e gengibre, junte 3 colheres de molho de tomate + 200 ml de leite de coco e volte o frango por 10–12 min em fogo baixo.\n" +
      "3. Sirva com arroz branco."
  },
  {
    k: /\b(baiao de dois|moqueca)\b/,
    texto:
      "🇧🇷 **BAIÃO DE DOIS COMPLETO — Receita Passo a Passo**\n\n" +
      "1. Doure cubos de queijo coalho na manteiga e reserve.\n" +
      "2. Frite bacon/carne seca dessalgada, junte cebola, alho, pimentão e 2 xícaras de arroz cru.\n" +
      "3. Adicione 2 xícaras de feijão-de-corda cozido + 3 xícaras do caldo quente do feijão, cozinhe em fogo baixo até secar e misture o queijo e cheiro-verde."
  },
  {
    k: /\barroz\b/,
    texto:
      "🍚 **ARROZ BRANCO SOLTINHO — Passo a Passo**\n\n" +
      "1. Refogue 2 dentes de alho em 1 colher de óleo/azeite (sem queimar).\n" +
      "2. Junte 1 xícara de arroz, mexa 1 min, despeje **2 xícaras de água fervente** + 1 colher (chá) rasa de sal.\n" +
      "3. Quando ferver, abaixe pro mínimo com a panela **semi-tampada**. Secou (~13 min), desligue, tampe 5 min e solte com garfo."
  },
  {
    k: /\b(alho e oleo|macarrao)\b/,
    texto:
      "🍝 **MACARRÃO ALHO E ÓLEO TURBINADO (~15 min)**\n\n" +
      "1. Cozinhe 250 g de espaguete em água fervente com sal até ficar *al dente* (guarde 1 concha da água do cozimento!).\n" +
      "2. Em fogo baixo, doure 4 dentes de alho fatiados em 4 colheres de azeite (não deixe escurecer demais para não amargar).\n" +
      "3. Junte o macarrão escorrido + meia concha da água do cozimento, pimenta, cheiro-verde e queijo ralado!"
  },
  {
    k: /\bomelete\b/,
    texto:
      "🍳 **OMELETE CREMOSO (~5 min)**\n\n" +
      "Bata 2–3 ovos com 1 colher (sopa) de leite/água, sal e pimenta. Despeje na frigideira untada em fogo baixo, puxe as bordas para o centro, adicione queijo/tomate/presunto de um lado e dobre ao meio ainda macio."
  },
  {
    k: /\bbrigadeiro\b/,
    texto:
      "🍫 **BRIGADEIRO TRADICIONAL (~10 min)**\n\n" +
      "Misture 1 lata de leite condensado + 1 colher (sopa) de manteiga + 3 colheres (sopa) de chocolate em pó 50% com o fogo desligado. Cozinhe em fogo baixo mexendo sem parar até soltar totalmente do fundo ao inclinar a panela."
  }
];

function montarCatalogoComidas(ehDiferente = false) {
  return (
    (ehDiferente
      ? "🍽️ **Sugestões de Comidas Diferentes (do rápido ao especial):**\n\n"
      : "🍽️ **Boas opções de Comidas & Receitas (práticas e saborosas):**\n\n") +
    "**⚡ Rápidas e fáceis (10–25 min):**\n" +
    "1. **Strogonoff de Frango/Carne** — cremoso, clássico e rápido com arroz e batata palha.\n" +
    "2. **Shawarma Árabe Caseiro** — frango bem temperado no pão sírio com molho de alho.\n" +
    "3. **Tacos Mexicanos com Guacamole** — carne temperada + creme fresco de abacate.\n" +
    "4. **Miojo Turbinado** — com ovo, queijo e alho na manteiga (ou shoyu).\n\n" +
    "**🔥 Especiais & Diferentes (30–45 min):**\n" +
    "5. **Lámen (Ramen) Caseiro** — caldo aromático, ovo de gema cremosa e carne selada.\n" +
    "6. **Pad Thai Tailandês** — macarrão de arroz agridoce com ovo, limão e amendoim.\n" +
    "7. **Frango ao Curry Indiano** — molho cremoso condimentado com leite de coco.\n" +
    "8. **Baião de Dois Completo** — arroz, feijão-de-corda, queijo coalho e carne seca.\n\n" +
    "Qual dessas você quer fazer? Mande o **número (1 a 8)** ou o **nome** (ou me diga **o que tem na geladeira**)."
  );
}

function tratarComidas(raw, t) {
  for (const r of RECEITAS_COMPLETAS) {
    if (r.k.test(t) && r.texto) {
      return { texto: r.texto, origem: "🍽️ culinária & receitas" };
    }
  }

  if (/\b(comidas? diferentes?|pratos? diferentes?|comida exotica|comer algo diferente|o que fazer para comer|o que comer hoje|ideias? de comida|sugestao de comida|janta diferente|almoco diferente|receitas? de comidas?|receitas? boas?|receitas? faceis|receitas? rapidas|recomenda\w* (?:uma )?comida|indica\w* (?:uma )?comida|comida boa|boas comidas|quero comer algo|qual comida)\b/.test(t)) {
    return { texto: montarCatalogoComidas(/diferente|exotic/.test(t)), origem: "🍽️ culinária & receitas" };
  }

  const mIng = raw.match(/\b(?:tenho|so tem|na geladeira tem)\s+(.+?)(?:\s+o que (?:faco|fazer|posso fazer)|$)/i);
  if (mIng && /\b(ovo|frango|carne|arroz|batata|queijo|macarrao|tomate|leite|farinha|pao|atum|banana)\b/.test(t)) {
    const itens = mIng[1].trim();
    return {
      texto:
        "🍳 **Ideias práticas usando o que você tem (" + itens + "):**\n\n" +
        "1. **Shakshuka / Caçarola na frigideira:** refogue cebola/tomate com temperos, abra espaços e quebre os ovos por cima tampando até a clara firmar.\n" +
        "2. **Arroz frito estilo Yakimeshi:** salteie em fogo alto com arroz cozido frio, proteína/legumes picados, ovo mexido e um toque de shoyu ou alho.\n" +
        "3. **Tortilha ou Panqueca recheada:** faça a base dourada na frigideira e dobre com o recheio temperado.\n\n" +
        "Quer o passo a passo completo de uma dessas?",
      origem: "🍳 cozinha prática"
    };
  }

  return null;
}

/* ================= ROTEADORES ================= */

function handleSync(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 450 || /^===\s*(?:CONVERSA|CENTRAL)/i.test(s) || /👤 Você:|🧠 BACH:/i.test(s)) return null;
  const t = norm(s);
  if (!t) return null;

  const pend = tratarRespostaPendentePraticas(t, ctx);
  if (pend) return pend;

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
