/* BACH AI 7.9 — SABEDORIA UNIVERSAL & RACIOCÍNIO COTIDIANO TURBINADO (Módulo 6)
 * - Protege URLs e e-mails em corrigirTextoComum para não quebrar links.
 * - Multiplica faixas de preço, segurança elétrica, biologia animal e tutoriais do dia a dia.
 * - Mantém 100% das funções e respostas originais.
 */

function corrigirTextoComum(texto) {
  const s = String(texto || "");
  if (!s || s.length > 500 || (/^\//).test(s.trim()) || (/\b(const|let|var|function|import|export)\b|<\/?[a-z]+>/i).test(s)) {
    return s;
  }

  const protegidos = [];
  const mascarado = s.replace(/(?:https?:\/\/\S+|www\.\S+|[^\s@]+@[^\s@]+\.[^\s@]+)/gi, m => {
    const idx = protegidos.length;
    protegidos.push(m);
    return "__U" + idx + "__";
  });

  const ajustado = mascarado
    .replace(/\beo\b/g, "e o")
    .replace(/\beos\b/g, "e os")
    .replace(/\beas\b/g, "e as")
    .replace(/\bea\s+(?=(?:minha|sua|nossa|outra|mesma|casa|moto|agua|água|luz|vida|hora|parte|gente|coisa|pessoa|musica|música|foto|historia|história|diferenca|diferença)\b)/gi, "e a ")
    .replace(/\b(?:este[cç][aã]o|exte[cç][aã]o|exten[sç][aã]o)\b/gi, "extensão")
    .replace(/\b(levar|tomar|dar|sem)\s+chique\b/gi, "$1 choque")
    .replace(/\boara\b/gi, "para")
    .replace(/\bcomorar\b/gi, "comprar")
    .replace(/\bassuto\b/gi, "assunto")
    .replace(/\bprecos\b/gi, "preços")
    .replace(/\baviao\b/gi, "avião")
    .replace(/\btelevisao\b/gi, "televisão")
    .replace(/\bcartao\b/gi, "cartão")
    .replace(/\bonibus\b/gi, "ônibus")
    .replace(/\binformacao\b/gi, "informação");

  return ajustado.replace(/__U(\d+)__/g, (_, i) => protegidos[Number(i)] || "");
}

const norm = t => corrigirTextoComum(t)
  .slice(0, 900)
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const FAIXAS_PRECO = [
  {
    k: /\b(geladeira|refrigerador)\b/,
    nome: "Geladeira (Brasil — média atual)",
    texto:
      "🧊 **Faixa de preços de Geladeira no Brasil:**\n\n" +
      "• **Simples / 1 porta (240–300 L):** R$ 1.700 a R$ 2.300 (ideal para 1 pessoa).\n" +
      "• **Duplex Frost Free (340–400 L — melhor custo-benefício):** R$ 2.500 a R$ 3.600 (Consul, Electrolux, Brastemp).\n" +
      "• **Inverse / Inverter (400–480 L — mais econômica na conta de luz):** R$ 3.500 a R$ 5.200 (Panasonic, Samsung, Electrolux).\n" +
      "• **Side by Side / French Door (500 L+):** R$ 5.500 a R$ 11.000+.\n\n" +
      "💡 **Dica rápida:** se puder, priorize **Frost Free** (não precisa descongelar) e selo **Procel A** para economizar energia.\n\nQuer que eu recomende modelos específicos para **quantas pessoas** moram na casa?"
  },
  {
    k: /\b(tv|televisao|smart tv)\b/,
    nome: "Smart TV (Brasil — média atual)",
    texto:
      "📺 **Faixa de preços de Smart TV:**\n\n" +
      "• **32\" HD (quarto / básica):** R$ 950 a R$ 1.350.\n" +
      "• **43\" Full HD ou 4K (sala pequena):** R$ 1.500 a R$ 2.200.\n" +
      "• **50\" a 55\" 4K (custo-benefício principal):** R$ 2.100 a R$ 3.400 (Samsung Crystal/QLED, LG UHD, TCL).\n" +
      "• **65\" 4K+ / Mini LED / OLED:** R$ 3.600 a R$ 8.500+.\n\n" +
      "Quer comparar algum tamanho específico ou buscar ofertas de hoje?"
  },
  {
    k: /\b(celular|smartphone|iphone|samsung|motorola|xiaomi)\b/,
    nome: "Celulares (Brasil — média atual)",
    texto:
      "📱 **Faixa de preços de Celulares:**\n\n" +
      "• **Básicos (WhatsApp, banco, uso leve):** R$ 700 a R$ 1.100.\n" +
      "• **Intermediários custo-benefício (bom conjunto e câmera):** R$ 1.300 a R$ 2.400 (Linha Galaxy A, Redmi Note, Moto G).\n" +
      "• **Avançados / Topo de linha:** R$ 3.200 a R$ 7.500+ (Galaxy S, iPhone).\n\n" +
      "Qual faixa de valor você tem em mente?"
  },
  {
    k: /\b(notebook|laptop|computador|pc)\b/,
    nome: "Notebooks e PCs",
    texto:
      "💻 **Faixa de preços de Notebook / PC:**\n\n" +
      "• **Estudos e escritório (i3 / Ryzen 3 + SSD + 8 GB RAM):** R$ 2.000 a R$ 2.800.\n" +
      "• **Programação e uso intenso (i5 / Ryzen 5 + 16 GB RAM):** R$ 3.000 a R$ 4.500.\n" +
      "• **Gamer / Edição pesada (placa de vídeo dedicada):** R$ 4.800 a R$ 9.000+."
  },
  {
    k: /\b(fogao|cooktop)\b/,
    nome: "Fogão / Cooktop",
    texto:
      "🔥 **Faixa de preços de Fogão:**\n\n" +
      "• **4 bocas tradicional:** R$ 700 a R$ 1.300.\n" +
      "• **5 bocas mesa de vidro:** R$ 1.300 a R$ 2.300.\n" +
      "• **Cooktop a gás (4–5 bocas):** R$ 450 a R$ 950 • **Por indução:** R$ 1.200 a R$ 3.000."
  },
  {
    k: /\b(maquina de lavar|lavadora)\b/,
    nome: "Máquina de lavar",
    texto:
      "🧺 **Faixa de preços de Máquina de Lavar:**\n\n" +
      "• **Tanquinho semiautomático:** R$ 450 a R$ 750.\n" +
      "• **Automática 11–13 kg:** R$ 1.600 a R$ 2.400.\n" +
      "• **Lava e Seca (Inverter):** R$ 3.000 a R$ 4.800."
  },
  {
    k: /\b(moto|motocicleta|cg\s*160|titan|fan\s*160|factor|biz|bros)\b/,
    nome: "Motos (Brasil — média atual)",
    texto:
      "🏍️ **Faixa de preços de Motos no Brasil:**\n\n" +
      "• **Usadas econômicas (CG 125/150, Factor 125/150, Biz antiga em bom estado):** R$ 7.500 a R$ 13.500.\n" +
      "• **Novas de entrada / trabalho (Pop 110i, Mottu/Start 160, Factor 150):** R$ 11.500 a R$ 18.500.\n" +
      "• **Street 160–250 cc novas (CG Titan, Fazer 250, Twister 300F):** R$ 19.500 a R$ 27.000.\n\n" +
      "💡 *Além da compra, reserve verba para capacete bom, documentação/IPVA e seguro contra roubo.*"
  },
  {
    k: /\b(carro usado|carro popular|carros usados|automovel)\b/,
    nome: "Carros usados (Brasil — média atual)",
    texto:
      "🚗 **Faixa de preços de Carros Usados no Brasil:**\n\n" +
      "• **Econômicos mais antigos (2008–2013: Gol, Uno, Celta, Palio, Corsa):** R$ 20.000 a R$ 34.000.\n" +
      "• **Intermediários custo-benefício (2015–2020: Onix, HB20, Ka, Sandero):** R$ 42.000 a R$ 62.000.\n" +
      "• **Seminovos completos (2021+):** a partir de R$ 65.000.\n\n" +
      "💡 Sempre confira tabela FIPE e faça vistoria cautelar antes de fechar!"
  },
  {
    k: /\b(ar condicionado|ar-condicionado|split|btus)\b/,
    nome: "Ar-condicionado",
    texto:
      "❄️ **Faixa de preços de Ar-condicionado Split:**\n\n" +
      "• **9.000 BTUs Inverter (quarto até ~12–15 m²):** R$ 1.850 a R$ 2.500.\n" +
      "• **12.000 BTUs Inverter (quarto grande / sala pequena ~20 m²):** R$ 2.100 a R$ 2.900.\n" +
      "• **18.000–24.000 BTUs Inverter (salas amplas):** R$ 3.300 a R$ 5.200.\n\n" +
      "💡 *Considere também R$ 450 a R$ 800 da instalação profissional com tubulação de cobre.*"
  },
  {
    k: /\b(airfryer|air fryer|fritadeira eletrica)\b/,
    nome: "Airfryer",
    texto:
      "🍟 **Faixa de preços de Airfryer:**\n\n" +
      "• **Compacta (3,5–4 L — 1 a 2 pessoas):** R$ 230 a R$ 380.\n" +
      "• **Grande (5–6,5 L — família):** R$ 380 a R$ 650.\n" +
      "• **Oven / com visor e grelhas (10–12 L):** R$ 550 a R$ 950."
  },
  {
    k: /\b(microondas|micro-ondas)\b/,
    nome: "Micro-ondas",
    texto:
      "♨️ **Faixa de preços de Micro-ondas:**\n\n" +
      "• **20–23 litros (básico):** R$ 480 a R$ 650.\n" +
      "• **30–34 litros (família):** R$ 680 a R$ 980."
  },
  {
    k: /\b(colchao|cama box)\b/,
    nome: "Colchão / Cama Box",
    texto:
      "🛏️ **Faixa de preços de Colchão:**\n\n" +
      "• **Solteiro espuma D28/D33:** R$ 400 a R$ 850.\n" +
      "• **Casal espuma D33 ou molas ensacadas:** R$ 900 a R$ 2.200.\n" +
      "• **Queen / King molas ensacadas:** R$ 1.600 a R$ 4.000+."
  },
  {
    k: /\b(bicicleta|bike)\b/,
    nome: "Bicicleta",
    texto:
      "🚲 **Faixa de preços de Bicicleta:**\n\n" +
      "• **Urbana / passeio simples:** R$ 700 a R$ 1.300.\n" +
      "• **Mountain Bike aro 29 de entrada (Shimano básico):** R$ 1.300 a R$ 2.400.\n" +
      "• **Intermediária / trilha séria ou speed:** R$ 3.000 a R$ 7.000+."
  },
  {
    k: /\b(monitor|tela pc)\b/,
    nome: "Monitor de PC",
    texto:
      "🖥️ **Faixa de preços de Monitor:**\n\n" +
      "• **21,5\"–24\" Full HD IPS (trabalho/estudo):** R$ 550 a R$ 850.\n" +
      "• **24\"–27\" 144Hz–180Hz IPS (gamer / fluido):** R$ 850 a R$ 1.500.\n" +
      "• **Ultrawide ou QHD/4K:** R$ 1.500 a R$ 3.200+."
  },
  {
    k: /\b(cadeira ergonomica|cadeira gamer|cadeira escritorio)\b/,
    nome: "Cadeira ergonômica / gamer",
    texto:
      "🪑 **Faixa de preços de Cadeiras para PC:**\n\n" +
      "• **Escritório simples:** R$ 300 a R$ 550.\n" +
      "• **Ergonômica em tela mesh com apoio lombar e braços ajustáveis:** R$ 750 a R$ 1.600 (melhor para passar horas estudando/programando)."
  },
  {
    k: /\b(ps5|playstation 5|xbox series|nintendo switch|videogame)\b/,
    nome: "Consoles (videogames)",
    texto:
      "🎮 **Faixa de preços de Consoles:**\n\n" +
      "• **Xbox Series S:** R$ 2.300 a R$ 2.900.\n" +
      "• **Nintendo Switch (OLED):** R$ 2.000 a R$ 2.500.\n" +
      "• **PlayStation 5 (Digital / Disco):** R$ 3.300 a R$ 4.200."
  }
];

function tratarDecisaoCompra(t) {
  if (/\b(geladeira|refrigerador)\b/.test(t) && /\b(preciso|precisa|devo|vale a pena|necessario|comprar|ter)\b/.test(t)) {
    return {
      texto:
        "🧊 **É preciso comprar uma geladeira?**\n\n" +
        "**Na maioria das casas, sim — é um dos primeiros itens essenciais**, porque sem ela você fica refém de comprar comida todo dia e não consegue guardar leite, carnes, frios ou sobras sem estragar.\n\n" +
        "**Quando dá para adiar por pouco tempo:**\n" +
        "• Se você mora sozinho(a), come fora quase todo dia e passa pouco tempo em casa, um **frigobar** ou esperar 1–2 meses pode quebrar o galho.\n\n" +
        "**Resumo:** se você cozinha ou faz compras da semana, vale priorizar uma geladeira (mesmo usada em bom estado ou 1 porta simples de **R$ 1.700–2.300**, ou Frost Free de **R$ 2.500–3.500**).\n\nVocê está montando casa agora ou quer comparar tamanhos e preços?",
      origem: "🏠 decisão prática",
      ultimoTema: "geladeira"
    };
  }

  const mCompra = t.match(/^(?:e\s+|mas\s+)?(?:preciso|e preciso|vale a pena|devo|compensa)\s+comprar\s+(?:um|uma|o|a)?\s*(.+)$/);
  if (mCompra) {
    const item = mCompra[1].trim();
    if (item.length >= 2 && item.length <= 50) {
      return {
        texto:
          "🤔 **Vale a pena comprar " + item + "?**\n\n" +
          "Para saber se é prioridade agora, pense em 3 pontos:\n" +
          "1. **Uso real na semana:** resolve uma necessidade diária ou vai ser usado só de vez em quando?\n" +
          "2. **Alternativa temporária:** você consegue substituir sem gastar agora ou está te dando prejuízo/trabalho dobrado sem ele?\n" +
          "3. **Orçamento:** cabe sem apertar contas essenciais?\n\n" +
          "Se quiser, me conta sua situação (ou peça **`preço de " + item + "`**) que eu te ajudo a decidir!",
        origem: "🧠 decisão prática",
        ultimoTema: item
      };
    }
  }
  return null;
}

function tratarPrecos(t, temaAtivo = "", ctx = {}) {
  const perguntaPreco = /\b(preco|precos|valor|valores|quanto custa|quanto ta|quanto esta|media de preco|faixa de preco)\b/.test(t) ||
    /^(?:e\s+)?(?:o|os)\s+preco\w*$/.test(t);
  if (!perguntaPreco) return null;

  const extraCtx = [temaAtivo, ctx.alvo, ctx.ultimoBot].filter(Boolean).join(" ").slice(0, 500);
  const contexto = (t + " " + norm(extraCtx)).trim();

  for (const item of FAIXAS_PRECO) {
    if (item.k.test(contexto)) {
      return {
        texto: item.texto,
        origem: "💰 preços médios",
        ultimoTema: item.nome.split(" ")[0].toLowerCase()
      };
    }
  }

  const mItem = t.match(/\b(?:precos?|valores?|quanto custa)\s+(?:d[eoa]s?|para|um|uma)?\s*(.+)$/);
  const alvo = (mItem && !/^(?:isso|ele|ela|deles|delas)$/.test(mItem[1].trim())) ? mItem[1].trim() : norm(temaAtivo);
  if (alvo && alvo.length >= 2) {
    return {
      pesquisarTema: "preço médio " + alvo + " Brasil " + new Date().getFullYear(),
      ultimoTema: alvo,
      aprofundarOpts: { semResumir: true }
    };
  }
  return null;
}

function tratarSegurancaEletrica(t) {
  if (/\b(extensao|tomada|fio|fios|eletricidade|energia|disjuntor|benjamin|regua|filtro de linha|estecao)\b/.test(t) &&
      /\b(choque|chique|mexer|ligar|consertar|arrumar|desencapado|faisca|queimou|seguro|cuidado)\b/.test(t)) {
    return {
      texto:
        "⚡ **Como mexer em uma extensão ou tomada SEM levar choque:**\n\n" +
        "**1. Regra nº 1 — Corte a energia antes de tocar:**\n" +
        "• **Extensão:** tire o plugue completamente da tomada antes de abrir, cortar ou isolar qualquer fio.\n" +
        "• **Tomada na parede:** **desligue o disjuntor** do circuito no quadro de luz e teste antes ligando um carregador/abajur para ter 100% de certeza que não há energia.\n\n" +
        "**2. Cuidados obrigatórios:**\n" +
        "• Trabalhe com **mãos e pés secos** e calçado de borracha (nunca descalço em piso molhado).\n" +
        "• Use ferramentas com **cabo isolado** (alicate/chave com borracha).\n" +
        "• Se o fio estiver **descascado, derretido ou dando faísca**, não faça remendo fraco: corte o trecho ruim ou troque o cabo/plugue e use **fita isolante de boa qualidade**.\n" +
        "• Nunca ligue aparelho forte (micro-ondas, airfryer, ferro, aquecedor) em extensão fina — o fio derrete e pode causar incêndio.\n\n" +
        "Você quer consertar uma extensão com fio solto/quebrado ou só usar um aparelho nela?",
      origem: "⚡ segurança elétrica",
      ultimoTema: "segurança elétrica com extensão"
    };
  }

  if (/\b(disjuntor|chave geral)\b/.test(t) && /\b(caindo|desarmando|desligando|caiu)\b/.test(t)) {
    return {
      texto:
        "⚡ **Por que o disjuntor fica caindo (desarmando)?**\n\n" +
        "• **Sobrecarga:** muitos aparelhos fortes ligados juntos no mesmo circuito (ex.: chuveiro + torneira elétrica + micro-ondas).\n" +
        "• **Curto-circuito:** fios encostando dentro de tomada, chuveiro ou aparelho com defeito.\n" +
        "• **Disjuntor velho/frouxo:** contato frouxo esquenta e desarma mesmo com carga normal.\n\n" +
        "**O que fazer seguro:** desligue o último aparelho ligado antes de rearmar. Se cair imediatamente sem nada ligado ou houver **cheiro de queimado**, chame um eletricista.",
      origem: "⚡ segurança elétrica"
    };
  }

  if (/\b(cheiro de queimado|fio derretendo|faisca na tomada)\b/.test(t)) {
    return {
      texto:
        "🚨 **Cheiro de queimado ou faísca elétrica:**\n\n" +
        "1. **Desligue o disjuntor** do cômodo ou o geral imediatamente.\n" +
        "2. Tire os aparelhos daquela tomada (sem tocar em partes metálicas ou fios expostos).\n" +
        "3. **Nunca jogue água** em fogo ou faísca elétrica.\n" +
        "4. Chame um eletricista para trocar tomada/fiação derretida antes de religar.",
      origem: "🚨 segurança elétrica"
    };
  }

  return null;
}

function tratarAnimaisBiologia(t, temaAtivo = "") {
  const falandoDeMacaco = /\b(macaco|macacos|primata|primatas|mico|sagui|chipanze|chimpanze|gorila)\b/.test(t) ||
    (/\bmacac/.test(norm(temaAtivo)) && /\b(filho|filhos|filhote|filhotes|vive|expectativa|come|alimenta|idade|tempo)\b/.test(t));

  if (falandoDeMacaco) {
    if (/\b(filho|filhos|filhote|filhotes|cria|crias|gestacao|nasce|nascem|reproducao)\b/.test(t)) {
      return {
        texto:
          "🐒 **Quantos filhotes um macaco tem por vez?**\n\n" +
          "• **Maioria das espécies (prego, bugio, chimpanzé, gorila, orangotango):** nasce **1 filhote por gestação** (gêmeos são raros).\n" +
          "• **Saguis e micos-leões:** são a grande exceção — costumam ter **2 filhotes (gêmeos)** na maioria das gestações!\n" +
          "• **Tempo de gestação:** varia conforme o porte — cerca de **4,5 a 6 meses** em macacos pequenos/médios, e **7,5 a 9 meses** nos grandes primatas (como chimpanzés e gorilas).\n\n" +
          "Os filhotes costumam ficar agarrados nas costas ou no peito da mãe nos primeiros meses até aprenderem a se locomover e comer sozinhos.",
        origem: "🐒 biologia animal",
        ultimoTema: "macacos"
      };
    }

    if (/\b(vive|expectativa|anos|idade|tempo de vida)\b/.test(t)) {
      return {
        texto: "🐒 **Quanto tempo vive um macaco?**\n• Espécies pequenas (como saguis): cerca de **10 a 16 anos**.\n• Macacos médios (como macaco-prego): **25 a 40 anos**.\n• Grandes primatas (chimpanzés e gorilas): **35 a 50+ anos**.",
        origem: "🐒 biologia animal",
        ultimoTema: "macacos"
      };
    }

    if (/\b(fala|fale|conta|conte|explica|explique|sobre|o que e|curiosidades|come|vive)\b/.test(t) || /^macacos?$/.test(t)) {
      return {
        texto:
          "🐒 **Sobre os Macacos (Primatas):**\n\n" +
          "• **Onde vivem:** a maioria habita florestas tropicais (América do Sul/Central, África e Ásia); alguns vivem em savanas e montanhas.\n" +
          "• **Alimentação:** são onívoros/frugívoros — comem frutas, folhas, sementes, insetos e pequenos animais.\n" +
          "• **Inteligência e vida em grupo:** têm cérebro desenvolvido, usam sons/expressões para se comunicar e muitos (como o macaco-prego) usam pedras e gravetos como ferramentas.\n" +
          "• **Curiosidade:** macacos das Américas costumam ter **cauda preênsil** (que segura nos galhos como uma quinta mão), enquanto muitos da África/Ásia têm cauda curta ou não têm.\n\n" +
          "Quer saber sobre alguma espécie específica (como sagui, macaco-prego ou gorila), alimentação ou expectativa de vida?",
        origem: "🐒 biologia animal",
        ultimoTema: "macacos"
      };
    }
  }

  if (/\b(cachorro|caes|cao)\b/.test(t) && /\b(nao pode comer|proibido|faz mal|toxico|chocolate|uva)\b/.test(t)) {
    return {
      texto:
        "🐶 **Alimentos PERIGOSOS para Cachorros (Nunca dê):**\n\n" +
        "• **Chocolate e cafeína** (teobromina ataca coração e sistema nervoso).\n" +
        "• **Uva e uva-passa** (podem causar falência renal aguda).\n" +
        "• **Cebola, alho e alho-poró** (destroem glóbulos vermelhos).\n" +
        "• **Abacate, xilitol (adoçante), álcool e ossos cozidos** (lascam e perfuram).",
      origem: "🐾 cuidados com pets"
    };
  }

  if (/\b(gato|gatos)\b/.test(t) && /\b(nao pode comer|proibido|faz mal|toxico|leite|planta)\b/.test(t)) {
    return {
      texto:
        "🐱 **Cuidados Alimentares e Tóxicos para Gatos:**\n\n" +
        "• **Leite de vaca comum:** a maioria dos gatos adultos tem intolerância à lactose e dá diarreia.\n" +
        "• **Proibidos:** cebola, alho, chocolate, uva, cafeína e **lírios** (a flor/pólen do lírio é altamente letal para gatos).\n" +
        "• **Água:** gatos preferem água fresca corrente (fontes ajudam a evitar problemas renais).",
      origem: "🐾 cuidados com pets"
    };
  }

  if (/\b(picada de cobra|cobra picou|serpente picou|escorpiao picou)\b/.test(t)) {
    return {
      texto:
        "🚨 **Picada de Cobra ou Escorpião — O que fazer JÁ:**\n\n" +
        "1. **Vá imediatamente ao hospital / UPA ou ligue 192 (SAMU)** (soro antiofídico/antiescorpiônico só existe no hospital).\n" +
        "2. Lave o local só com **água e sabão** e mantenha a pessoa em **repouso**.\n" +
        "3. **NUNCA faça torniquete**, não corte o local e não tente sugar o veneno.\n" +
        "4. Se possível com segurança, tire uma foto do animal à distância para ajudar o médico.",
      origem: "🚨 emergência"
    };
  }

  return null;
}

function tratarTutoriaisDiaADia(t) {
  if (/\baviao de papel\b/.test(t)) {
    return {
      texto:
        "✈️ **Como fazer um Avião de Papel Clássico (voa longe e reto):**\n\n" +
        "1. Pegue uma folha **A4** na vertical e **dobre ao meio** no sentido do comprimento (só para marcar a linha central) e abra.\n" +
        "2. Dobre os **dois cantos de cima** para dentro, encostando exatamente na linha do meio (formando um triângulo na ponta).\n" +
        "3. Dobre novamente as **duas bordas inclinadas** para a linha do meio, deixando o bico bem fino e pontudo.\n" +
        "4. Feche o avião dobrando ao meio pela marca original (com as dobras para fora).\n" +
        "5. Crie as **asas** dobrando cada lado para baixo, alinhado com a parte de baixo da 'barriga' do avião.\n\n" +
        "💡 **Dica:** dê uma leve levantada nas pontas traseiras das asas para ele planar mais tempo!",
      origem: "📄 passo a passo",
      ultimoTema: "avião de papel"
    };
  }

  if (/\b(fazer cafe|passar cafe|cafe coado perfeito|cafe bom)\b/.test(t)) {
    return {
      texto:
        "☕ **Como Fazer um Café Coado Muito Bom:**\n\n" +
        "• **Proporção base:** cerca de **1 colher (sopa) cheia (~10 g)** de pó para cada **100–120 ml de água**.\n" +
        "• **Água:** desligue assim que começar a formar bolinhas antes de ferver forte (~92–96 °C) — água fervendo demais queima e amarga.\n" +
        "• **Pré-infusão:** molhe o filtro de papel antes (tira o gosto de papel), coloque o pó, jogue só um pouquinho de água para hidratar 20 segundos e depois despeje o restante em movimentos circulares.",
      origem: "☕ passo a passo"
    };
  }

  if (/\b(economizar bateria|bateria acabando rapido|durar mais a bateria|cuidar da bateria)\b/.test(t)) {
    return {
      texto:
        "🔋 **Como Fazer a Bateria do Celular Durar Mais:**\n\n" +
        "• Reduza o brilho automático em excesso e use **tema escuro** (em telas OLED/AMOLED economiza bastante).\n" +
        "• Desative 5G/Bluetooth/GPS quando não estiver usando em áreas de sinal fraco.\n" +
        "• **Evite calor:** carregar jogando ou no sol degrada a bateria rápido.\n" +
        "• Manter a carga geralmente entre **20% e 85%** reduz desgaste a longo prazo.",
      origem: "📱 dicas práticas"
    };
  }

  if (/\b(limpar tela|limpar monitor|limpar tv|tirar mancha da tela)\b/.test(t)) {
    return {
      texto:
        "🖥️ **Como Limpar Tela de Celular, Notebook ou TV Sem Estragar:**\n\n" +
        "• **Desligue a tela** (ajuda a ver manchas e evita curto).\n" +
        "• Use **pano de microfibra macio** levemente umedecido com água filtrada (ou álcool isopropílico próprio — **nunca** álcool comum 70% em gel, veja ou limpa-vidros com amônia, pois removem a camada antirreflexo).\n" +
        "• Seque suavemente com o lado seco do pano.",
      origem: "🧼 dicas práticas"
    };
  }

  if (/\b(tirar mofo|cheiro de mofo|umidade no guarda roupa|cheiro de fechado)\b/.test(t)) {
    return {
      texto:
        "🧺 **Como Tirar Cheiro de Mofo e Umidade de Armários:**\n\n" +
        "• Esvazie o armário e passe pano úmido com **vinagre branco de álcool** (não deixa cheiro depois de seco e combate fungos).\n" +
        "• Deixe as portas abertas arejando por algumas horas.\n" +
        "• Coloque potinhos com **bicarbonato de sódio** ou giz escolar / carvão vegetal para absorver umidade contínua.",
      origem: "🏠 dicas práticas"
    };
  }

  return null;
}

function tratarMultiTemas(raw, t) {
  const palavras = t.split(" ").filter(Boolean);
  const semVerboPerg = !(/^(?:qual|quais|quem|como|onde|quando|porque|por que|quanto|o que|me |pesquis)/).test(t);
  const saudacaoInicial = /^(?:oi|ola|opa|e ai|bom dia|boa tarde|boa noite)\b/.test(t);
  const segmentos = String(raw || "").split(/[;,]/).map(x => x.trim()).filter(Boolean);
  const segmentosCurtos = segmentos.length >= 2 && segmentos.every(x => x.split(/\s+/).filter(Boolean).length <= 4);
  const ultimaParteComConjuncao = /\b(?:e|etc|entre outros|entre outras)\b/i.test(segmentos[segmentos.length - 1] || "");
  const listaExplicita = segmentosCurtos && (segmentos.length >= 3 || ultimaParteComConjuncao);
  const mencionaEtc = /\betc\b/.test(t) && palavras.length >= 5;
  if (!saudacaoInicial && semVerboPerg && ((palavras.length >= 3 && listaExplicita) || mencionaEtc)) {
    const limpos = palavras.filter(w => w.length >= 3 && w !== "etc" && w !== "com" && w !== "para").slice(0, 8);
    if (limpos.length >= 3) {
      return {
        texto:
          "Você mandou vários assuntos juntos (**" + limpos.join(", ") + "**)!\n\n" +
          "Eu consigo conversar e responder sobre qualquer um deles (ciências, corpo humano, carros, motos, comidas, filmes, tecnologia e curiosidades) — só me diga **por qual tema você quer começar** ou faça uma pergunta direta sobre um deles!",
        origem: "🧠 diálogo aberto",
        ultimoTema: ""
      };
    }
  }
  return null;
}
function handle(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 500 || (/^===\s*(?:CONVERSA|CENTRAL)/i).test(s) || (/👤 Você:|🧠 BACH:/i).test(s)) {
    return null;
  }
  const t = norm(s);
  if (!t) return null;

  const temaAtivo = ctx.ultimoTema || ctx.session?.lastTopic || "";

  const seg = tratarSegurancaEletrica(t);
  if (seg) return seg;

  const tut = tratarTutoriaisDiaADia(t);
  if (tut) return tut;

  const dec = tratarDecisaoCompra(t);
  if (dec) return dec;

  const preco = tratarPrecos(t, temaAtivo, ctx);
  if (preco) return preco;

  const multi = tratarMultiTemas(s, t);
  if (multi) return multi;

  const anim = tratarAnimaisBiologia(t, temaAtivo);
  if (anim) return anim;

  return null;
}

export const SabedoriaUniversal = {
  handle,
  detectarListaTemas: raw => tratarMultiTemas(raw, norm(raw)),
  corrigirTextoComum
};
