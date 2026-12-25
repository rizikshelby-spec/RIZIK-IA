/* BACH — capacidades profundas v4: fronteira de pesquisa, só a BACH.
 *
 * Regra do mantenedor: nada de outras IAs. Nenhuma API/modelo externo, nenhum
 * modelo pré-treinado de terceiros. As técnicas abaixo vêm da literatura
 * (aprendizado contínuo, predição conformal, MCTS, síntese de programas,
 * regressão simbólica, otimização bayesiana, inferência causal, atenção),
 * mas a implementação e o aprendizado são da própria BACH, locais.
 * Arquivo novo: não toca em mente.js, index.html nem módulos de consciência.
 */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const arred = (v, casas = 4) => Number(Number(v).toFixed(casas));

function rngSemeado(semente = 42) {
  let estado = (semente >>> 0) || 1;
  return () => {
    estado ^= estado << 13;
    estado ^= estado >>> 17;
    estado ^= estado << 5;
    estado >>>= 0;
    return estado / 4294967296;
  };
}

const sigmoide = (z) => 1 / (1 + Math.exp(-clamp(z, -30, 30)));
const produtoEscalar = (a, b) => a.reduce((s, v, i) => s + v * (b[i] || 0), 0);

/* ------------------------------------------------------------------ */
/* Atenção multi-cabeça própria (bloco básico de sequência)            */
/* ------------------------------------------------------------------ */

function softmax(valores) {
  const maximo = Math.max(...valores);
  const exp = valores.map((v) => Math.exp(v - maximo));
  const soma = exp.reduce((s, v) => s + v, 0) || 1;
  return exp.map((v) => v / soma);
}

function projetar(vetor, matriz) {
  if (!matriz) return [...vetor];
  return matriz.map((linha) => produtoEscalar(linha, vetor));
}

/**
 * Atenção escalonada multi-cabeça sobre uma sequência de vetores, com máscara
 * causal opcional. Sem pesos de terceiros: as projeções são fornecidas ou
 * identidade, e os pesos de atenção saem do conteúdo da própria sequência.
 */
export function atencaoMultiCabeca(sequencia = [], {
  cabecas = 2,
  causal = true,
  projecaoConsulta = null,
  projecaoChave = null,
  projecaoValor = null,
} = {}) {
  if (!sequencia.length) return { saida: [], pesosPorCabeca: [] };
  const dimensao = sequencia[0].length;
  if (dimensao % cabecas !== 0) {
    throw new TypeError("A dimensão dos vetores deve ser divisível pelo número de cabeças.");
  }
  const dimensaoCabeca = dimensao / cabecas;
  const consultas = sequencia.map((v) => projetar(v, projecaoConsulta));
  const chaves = sequencia.map((v) => projetar(v, projecaoChave));
  const valores = sequencia.map((v) => projetar(v, projecaoValor));

  const pesosPorCabeca = [];
  const saida = sequencia.map(() => new Array(dimensao).fill(0));
  for (let cabeca = 0; cabeca < cabecas; cabeca++) {
    const inicio = cabeca * dimensaoCabeca;
    const fatia = (vetor) => vetor.slice(inicio, inicio + dimensaoCabeca);
    const pesosCabeca = [];
    sequencia.forEach((_, i) => {
      const notas = sequencia.map((_, j) => {
        if (causal && j > i) return -Infinity;
        return produtoEscalar(fatia(consultas[i]), fatia(chaves[j])) /
          Math.sqrt(dimensaoCabeca);
      });
      const pesos = softmax(notas.map((n) => (n === -Infinity ? -1e9 : n)));
      pesosCabeca.push(pesos.map((p) => arred(p, 4)));
      for (let d = 0; d < dimensaoCabeca; d++) {
        saida[i][inicio + d] = pesos.reduce(
          (s, peso, j) => s + peso * fatia(valores[j])[d], 0);
      }
    });
    pesosPorCabeca.push(pesosCabeca);
  }
  return {
    saida: saida.map((vetor) => vetor.map((v) => arred(v, 4))),
    pesosPorCabeca,
  };
}

/* ------------------------------------------------------------------ */
/* Aprendizado contínuo com EWC: aprender o novo sem esquecer o velho  */
/* ------------------------------------------------------------------ */

/**
 * Classificador logístico que aprende tarefas em sequência protegendo os
 * pesos importantes das tarefas anteriores (EWC: penalidade quadrática
 * ponderada pela diagonal de Fisher). É a resposta clássica ao esquecimento
 * catastrófico — a BACH pode continuar aprendendo sem apagar o que já sabe.
 */
export function criarClassificadorContinuo(dimensao, { taxa = 0.5 } = {}) {
  let pesos = new Array(dimensao).fill(0);
  let vies = 0;
  let ancora = null;
  let fisher = new Array(dimensao).fill(0);
  let tarefasAprendidas = 0;

  const prever = (x) => sigmoide(vies + produtoEscalar(pesos, x));
  const acuracia = (dados = []) => (dados.length
    ? arred(dados.filter((d) => (prever(d.x) >= 0.5) === Boolean(d.y)).length / dados.length, 3)
    : 0);

  return {
    prever,
    acuracia,
    get pesos() { return pesos.map((p) => arred(p, 4)); },
    get tarefasAprendidas() { return tarefasAprendidas; },
    treinarTarefa(dados = [], { epocas = 200, lambdaEWC = 5 } = {}) {
      if (!dados.length) throw new TypeError("Tarefa sem dados.");
      for (let epoca = 0; epoca < epocas; epoca++) {
        const grad = new Array(dimensao).fill(0);
        let gradVies = 0;
        for (const dado of dados) {
          const erro = prever(dado.x) - (dado.y ? 1 : 0);
          dado.x.forEach((v, j) => { grad[j] += erro * v; });
          gradVies += erro;
        }
        pesos = pesos.map((peso, j) => {
          let g = grad[j] / dados.length;
          if (ancora) g += lambdaEWC * fisher[j] * (peso - ancora[j]);
          return peso - taxa * g;
        });
        vies -= taxa * (gradVies / dados.length);
      }
      // Fisher diagonal empírica da tarefa recém-aprendida vira a nova âncora.
      const novoFisher = new Array(dimensao).fill(0);
      for (const dado of dados) {
        const p = prever(dado.x);
        const escala = p * (1 - p);
        dado.x.forEach((v, j) => { novoFisher[j] += escala * v * v; });
      }
      fisher = fisher.map((f, j) => f + novoFisher[j] / dados.length);
      ancora = [...pesos];
      tarefasAprendidas++;
      return { acuraciaTarefa: acuracia(dados), tarefasAprendidas };
    },
  };
}

/** Buffer de replay priorizado: guarda o que mais surpreendeu para revisar. */
export function criarBufferReplay(capacidade = 200) {
  const itens = [];
  return {
    adicionar(item, prioridade = 1) {
      itens.push({ item, prioridade: Math.max(0.01, prioridade) });
      if (itens.length > capacidade) {
        itens.sort((a, b) => b.prioridade - a.prioridade);
        itens.length = capacidade;
      }
    },
    amostrar(quantidade, semente = 7) {
      const aleatorio = rngSemeado(semente);
      const copia = [...itens];
      const escolhidos = [];
      while (escolhidos.length < quantidade && copia.length) {
        const total = copia.reduce((s, i) => s + i.prioridade, 0);
        let sorteio = aleatorio() * total;
        let indice = 0;
        while (sorteio > copia[indice].prioridade) {
          sorteio -= copia[indice].prioridade;
          indice++;
        }
        escolhidos.push(copia.splice(indice, 1)[0].item);
      }
      return escolhidos;
    },
    get tamanho() { return itens.length; },
  };
}

/* ------------------------------------------------------------------ */
/* Incerteza honesta: predição conformal e calibração                  */
/* ------------------------------------------------------------------ */

/**
 * Predição conformal dividida: a partir de exemplos de calibração, devolve
 * conjuntos de respostas com cobertura garantida (ex.: 90%) em vez de uma
 * resposta única fingindo certeza. Quando o conjunto vem grande, a BACH sabe
 * que não sabe — e pode se abster ou perguntar.
 */
export function calibrarConformal(calibracao = [], { alfa = 0.1 } = {}) {
  if (!calibracao.length) throw new TypeError("Calibração conformal precisa de exemplos.");
  const escores = calibracao
    .map((exemplo) => 1 - (exemplo.probabilidades[exemplo.rotulo] ?? 0))
    .sort((a, b) => a - b);
  const indice = Math.min(
    escores.length - 1,
    Math.ceil((escores.length + 1) * (1 - alfa)) - 1);
  const qhat = escores[Math.max(0, indice)];
  return {
    qhat: arred(qhat, 4),
    coberturaAlvo: arred(1 - alfa, 3),
    conjunto(probabilidades = {}, rotulos = Object.keys(probabilidades)) {
      const incluidos = rotulos.filter((rotulo) => (probabilidades[rotulo] ?? 0) >= 1 - qhat);
      return {
        rotulos: incluidos.length ? incluidos : [rotulos.sort(
          (a, b) => (probabilidades[b] ?? 0) - (probabilidades[a] ?? 0))[0]],
        tamanho: incluidos.length || 1,
        incerto: (incluidos.length || 1) > 1,
      };
    },
  };
}

/** Erro de calibração esperado (ECE): confiança declarada vs acerto real. */
export function erroCalibracaoEsperado(previsoes = [], { faixas = 10 } = {}) {
  if (!previsoes.length) return 0;
  let ece = 0;
  for (let faixa = 0; faixa < faixas; faixa++) {
    const grupo = previsoes.filter((p) =>
      p.confianca >= faixa / faixas && p.confianca < (faixa + 1) / faixas);
    if (!grupo.length) continue;
    const confiancaMedia = grupo.reduce((s, p) => s + p.confianca, 0) / grupo.length;
    const acertoMedio = grupo.filter((p) => p.correto).length / grupo.length;
    ece += (grupo.length / previsoes.length) * Math.abs(confiancaMedia - acertoMedio);
  }
  return arred(ece, 4);
}

/* ------------------------------------------------------------------ */
/* MCTS (UCT): decidir explorando futuros possíveis                    */
/* ------------------------------------------------------------------ */

/**
 * Busca em árvore de Monte Carlo genérica. O chamador descreve o mundo
 * (ações, transição, recompensa); a BACH explora futuros com UCT e escolhe
 * a ação com melhor histórico — planejamento de verdade, não chute.
 */
export function buscarMCTS(estadoInicial, {
  acoes,
  aplicar,
  recompensa,
  terminal = () => false,
  simulacoes = 300,
  exploracao = 1.41,
  profundidadeMaxima = 12,
  semente = 42,
} = {}) {
  const aleatorio = rngSemeado(semente);
  const criarNo = (estado, pai = null, acao = null) => ({
    estado, pai, acao,
    filhos: new Map(),
    naoTentadas: terminal(estado) ? [] : [...acoes(estado)],
    visitas: 0,
    valorTotal: 0,
  });
  const raiz = criarNo(estadoInicial);

  const selecionar = (no) => {
    let atual = no;
    while (!atual.naoTentadas.length && atual.filhos.size) {
      let melhor = null;
      let melhorNota = -Infinity;
      for (const filho of atual.filhos.values()) {
        const media = filho.valorTotal / filho.visitas;
        const nota = media + exploracao *
          Math.sqrt(Math.log(atual.visitas + 1) / filho.visitas);
        if (nota > melhorNota) {
          melhorNota = nota;
          melhor = filho;
        }
      }
      atual = melhor;
    }
    return atual;
  };

  for (let simulacao = 0; simulacao < simulacoes; simulacao++) {
    let no = selecionar(raiz);
    if (no.naoTentadas.length) {
      const acao = no.naoTentadas.splice(
        Math.floor(aleatorio() * no.naoTentadas.length), 1)[0];
      const filho = criarNo(aplicar(no.estado, acao), no, acao);
      no.filhos.set(acao, filho);
      no = filho;
    }
    // Rollout aleatório até o fim ou profundidade máxima.
    let estado = no.estado;
    let profundidade = 0;
    while (!terminal(estado) && profundidade < profundidadeMaxima) {
      const disponiveis = acoes(estado);
      if (!disponiveis.length) break;
      estado = aplicar(estado, disponiveis[Math.floor(aleatorio() * disponiveis.length)]);
      profundidade++;
    }
    const valor = recompensa(estado);
    for (let atual = no; atual; atual = atual.pai) {
      atual.visitas++;
      atual.valorTotal += valor;
    }
  }

  const estatisticas = [...raiz.filhos.values()]
    .map((filho) => ({
      acao: filho.acao,
      visitas: filho.visitas,
      valorMedio: arred(filho.valorTotal / filho.visitas, 4),
    }))
    .sort((a, b) => b.visitas - a.visitas);
  return {
    melhorAcao: estatisticas[0]?.acao ?? null,
    estatisticas,
    simulacoes,
  };
}

/* ------------------------------------------------------------------ */
/* Síntese de programa por exemplos e regressão simbólica              */
/* ------------------------------------------------------------------ */

/**
 * Síntese enumerativa: dado exemplos entrada->saída, encontra a menor
 * expressão (x, y, constantes, +, -, *) que acerta todos. É a BACH
 * descobrindo a regra em vez de decorar os exemplos.
 */
export function sintetizarPrograma(exemplos = [], { tamanhoMaximo = 7 } = {}) {
  if (!exemplos.length) throw new TypeError("Síntese precisa de exemplos.");
  const assinatura = (valores) => valores.map((v) => Math.round(v * 1e6) / 1e6).join(",");
  const alvo = assinatura(exemplos.map((e) => e.saida));
  const terminais = [
    { texto: "x", valores: exemplos.map((e) => e.entrada[0] ?? 0), tamanho: 1 },
    { texto: "y", valores: exemplos.map((e) => e.entrada[1] ?? 0), tamanho: 1 },
    ...[-2, -1, 1, 2, 3].map((c) => ({
      texto: String(c),
      valores: exemplos.map(() => c),
      tamanho: 1,
    })),
  ];
  const banco = new Map();
  const registrar = (candidato) => {
    const chave = assinatura(candidato.valores);
    if (candidato.valores.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) return null;
    if (!banco.has(chave) || banco.get(chave).tamanho > candidato.tamanho) {
      banco.set(chave, candidato);
    }
    return chave === alvo ? candidato : null;
  };
  for (const terminal of terminais) {
    const achado = registrar(terminal);
    if (achado) return resultadoSintese(achado);
  }
  const operacoes = [
    ["+", (a, b) => a + b],
    ["-", (a, b) => a - b],
    ["*", (a, b) => a * b],
  ];
  for (let tamanho = 3; tamanho <= tamanhoMaximo; tamanho += 2) {
    const existentes = [...banco.values()];
    for (const a of existentes) {
      for (const b of existentes) {
        if (a.tamanho + b.tamanho + 1 !== tamanho) continue;
        for (const [simbolo, fn] of operacoes) {
          const candidato = {
            texto: `(${a.texto} ${simbolo} ${b.texto})`,
            valores: a.valores.map((v, i) => fn(v, b.valores[i])),
            tamanho,
          };
          const achado = registrar(candidato);
          if (achado) return resultadoSintese(achado);
        }
      }
    }
  }
  return { encontrada: false, motivo: `Nenhuma expressão até tamanho ${tamanhoMaximo} acerta todos os exemplos.` };

  function resultadoSintese(candidato) {
    return {
      encontrada: true,
      expressao: candidato.texto,
      tamanho: candidato.tamanho,
      // Avalia a expressão sintetizada com parser próprio, sem eval.
      avaliar: (x, y = 0) => avaliarExpressao(candidato.texto, x, y),
    };
  }
}

function avaliarExpressao(texto, x, y) {
  // Constantes negativas antes dos operadores: "(x - -1)" precisa ler -1 inteiro.
  const tokens = texto.match(/\(|\)|-?\d+(?:\.\d+)?|[+\-*]|[xy]/g) || [];
  let posicao = 0;
  const primario = () => {
    const token = tokens[posicao++];
    if (token === "(") {
      const valor = expressao();
      posicao++; // fecha parêntese
      return valor;
    }
    if (token === "x") return x;
    if (token === "y") return y;
    return Number(token);
  };
  const expressao = () => {
    let valor = primario();
    while (["+", "-", "*"].includes(tokens[posicao])) {
      const operador = tokens[posicao++];
      const direita = primario();
      valor = operador === "+" ? valor + direita
        : operador === "-" ? valor - direita
        : valor * direita;
    }
    return valor;
  };
  return expressao();
}

/**
 * Regressão simbólica por programação genética: evolui expressões que
 * explicam dados ruidosos, penalizando complexidade (navalha de Occam).
 */
export function regressaoSimbolica(pontos = [], {
  geracoes = 90,
  populacao: tamanhoPopulacao = 220,
  semente = 42,
} = {}) {
  if (pontos.length < 3) throw new TypeError("Regressão simbólica precisa de pelo menos 3 pontos.");
  const aleatorio = rngSemeado(semente);
  const constantes = [-2, -1, 0.5, 1, 2, 3];
  const arvoreAleatoria = (profundidade) => {
    if (!profundidade || aleatorio() < 0.35) {
      return aleatorio() < 0.65
        ? { tipo: "x" }
        : { tipo: "const", valor: constantes[Math.floor(aleatorio() * constantes.length)] };
    }
    const operadores = ["+", "-", "*", "/"];
    return {
      tipo: "op",
      op: operadores[Math.floor(aleatorio() * operadores.length)],
      esquerda: arvoreAleatoria(profundidade - 1),
      direita: arvoreAleatoria(profundidade - 1),
    };
  };
  const avaliar = (arvore, x) => {
    if (arvore.tipo === "x") return x;
    if (arvore.tipo === "const") return arvore.valor;
    const a = avaliar(arvore.esquerda, x);
    const b = avaliar(arvore.direita, x);
    if (arvore.op === "+") return a + b;
    if (arvore.op === "-") return a - b;
    if (arvore.op === "*") return a * b;
    return Math.abs(b) < 1e-6 ? a : a / b;
  };
  const tamanhoArvore = (arvore) => (arvore.tipo === "op"
    ? 1 + tamanhoArvore(arvore.esquerda) + tamanhoArvore(arvore.direita)
    : 1);
  const textoArvore = (arvore) => (arvore.tipo === "x" ? "x"
    : arvore.tipo === "const" ? String(arvore.valor)
    : `(${textoArvore(arvore.esquerda)} ${arvore.op} ${textoArvore(arvore.direita)})`);
  const aptidao = (arvore) => {
    let mse = 0;
    for (const ponto of pontos) {
      const previsto = avaliar(arvore, ponto.x);
      if (!Number.isFinite(previsto)) return Infinity;
      mse += (previsto - ponto.y) ** 2;
    }
    return mse / pontos.length + 0.002 * tamanhoArvore(arvore);
  };
  const clonar = (arvore) => JSON.parse(JSON.stringify(arvore));
  const nos = (arvore, lista = []) => {
    lista.push(arvore);
    if (arvore.tipo === "op") {
      nos(arvore.esquerda, lista);
      nos(arvore.direita, lista);
    }
    return lista;
  };
  const substituirAleatorio = (arvore, novo) => {
    const copia = clonar(arvore);
    const lista = nos(copia);
    const alvo = lista[Math.floor(aleatorio() * lista.length)];
    Object.keys(alvo).forEach((chave) => delete alvo[chave]);
    Object.assign(alvo, clonar(novo));
    return copia;
  };

  let populacao = Array.from({ length: tamanhoPopulacao }, () => arvoreAleatoria(3));
  // Semeia candidatos simples prováveis (a evolução refina a partir daí).
  populacao.push({ tipo: "x" });
  populacao.push({ tipo: "op", op: "*", esquerda: { tipo: "x" }, direita: { tipo: "x" } });
  let melhor = null;
  let melhorAptidao = Infinity;
  for (let geracao = 0; geracao < geracoes; geracao++) {
    const avaliados = populacao
      .map((arvore) => ({ arvore, aptidao: aptidao(arvore) }))
      .sort((a, b) => a.aptidao - b.aptidao);
    if (avaliados[0].aptidao < melhorAptidao) {
      melhorAptidao = avaliados[0].aptidao;
      melhor = clonar(avaliados[0].arvore);
    }
    if (melhorAptidao < 1e-6) break;
    const elite = avaliados.slice(0, 12).map((a) => clonar(a.arvore));
    const torneio = () => {
      let vencedor = avaliados[Math.floor(aleatorio() * avaliados.length)];
      for (let i = 0; i < 3; i++) {
        const desafiante = avaliados[Math.floor(aleatorio() * avaliados.length)];
        if (desafiante.aptidao < vencedor.aptidao) vencedor = desafiante;
      }
      return vencedor.arvore;
    };
    const proxima = [...elite];
    while (proxima.length < tamanhoPopulacao) {
      const pai = torneio();
      if (aleatorio() < 0.65) {
        const mae = torneio();
        const pedaco = nos(clonar(mae))[Math.floor(aleatorio() * nos(mae).length)];
        proxima.push(substituirAleatorio(pai, pedaco));
      } else {
        proxima.push(substituirAleatorio(pai, arvoreAleatoria(2)));
      }
    }
    populacao = proxima;
  }
  const rmse = Math.sqrt(Math.max(0,
    pontos.reduce((s, p) => s + (avaliar(melhor, p.x) - p.y) ** 2, 0) / pontos.length));
  return {
    expressao: textoArvore(melhor),
    rmse: arred(rmse, 4),
    tamanho: tamanhoArvore(melhor),
    avaliar: (x) => avaliar(melhor, x),
  };
}

/* ------------------------------------------------------------------ */
/* Modelo de mundo: prever consequências e medir surpresa              */
/* ------------------------------------------------------------------ */

/**
 * Modelo de mundo tabular: aprende transições (estado, ação) -> próximo
 * estado a partir da experiência, prevê distribuições, mede surpresa do que
 * aconteceu e aponta onde há mais incerteza (curiosidade útil).
 */
export function criarModeloMundo({ suavizacao = 0.5 } = {}) {
  const transicoes = new Map();
  const chave = (estado, acao) => `${estado}␟${acao}`;
  const distribuicao = (estado, acao) => {
    const contagens = transicoes.get(chave(estado, acao));
    if (!contagens) return [];
    const total = [...contagens.values()].reduce((s, n) => s + n, 0);
    const estados = [...contagens.keys()];
    return estados
      .map((proximo) => ({
        estado: proximo,
        probabilidade: arred(
          (contagens.get(proximo) + suavizacao) /
          (total + suavizacao * estados.length), 4),
        observacoes: contagens.get(proximo),
      }))
      .sort((a, b) => b.probabilidade - a.probabilidade);
  };
  return {
    observar(estado, acao, proximoEstado) {
      const k = chave(estado, acao);
      if (!transicoes.has(k)) transicoes.set(k, new Map());
      const contagens = transicoes.get(k);
      contagens.set(proximoEstado, (contagens.get(proximoEstado) || 0) + 1);
    },
    prever: distribuicao,
    surpresa(estado, acao, proximoEstado) {
      const dist = distribuicao(estado, acao);
      const entrada = dist.find((d) => d.estado === proximoEstado);
      const probabilidade = entrada?.probabilidade ?? 0.01;
      return arred(-Math.log(probabilidade), 3);
    },
    incerteza(estado, acao) {
      const dist = distribuicao(estado, acao);
      if (!dist.length) return 1;
      return arred(-dist.reduce(
        (s, d) => s + d.probabilidade * Math.log(d.probabilidade), 0), 3);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Otimização bayesiana: experimentar onde vale a pena                 */
/* ------------------------------------------------------------------ */

function resolverSistema(matriz, vetor) {
  const n = vetor.length;
  const a = matriz.map((linha, i) => [...linha, vetor[i]]);
  for (let coluna = 0; coluna < n; coluna++) {
    let pivo = coluna;
    for (let linha = coluna + 1; linha < n; linha++) {
      if (Math.abs(a[linha][coluna]) > Math.abs(a[pivo][coluna])) pivo = linha;
    }
    [a[coluna], a[pivo]] = [a[pivo], a[coluna]];
    const divisor = a[coluna][coluna] || 1e-9;
    for (let linha = 0; linha < n; linha++) {
      if (linha === coluna) continue;
      const fator = a[linha][coluna] / divisor;
      for (let k = coluna; k <= n; k++) a[linha][k] -= fator * a[coluna][k];
    }
  }
  return a.map((linha, i) => linha[n] / (linha[i] || 1e-9));
}

/**
 * Otimização bayesiana 1D com processo gaussiano (kernel RBF) e melhoria
 * esperada: sugere o próximo experimento equilibrando explorar e aproveitar.
 * Serve para ajustar qualquer parâmetro da BACH com poucos testes caros.
 */
export function otimizarBayesiano(observacoes = [], {
  intervalo = [0, 1],
  comprimentoEscala = 0.25,
  ruido = 1e-4,
  grade = 201,
} = {}) {
  if (observacoes.length < 2) throw new TypeError("Otimização bayesiana precisa de pelo menos 2 observações.");
  const kernel = (a, b) => Math.exp(-((a - b) ** 2) / (2 * comprimentoEscala ** 2));
  const xs = observacoes.map((o) => o.x);
  const ys = observacoes.map((o) => o.y);
  const mediaY = ys.reduce((s, v) => s + v, 0) / ys.length;
  const matrizK = xs.map((xi, i) => xs.map((xj, j) => kernel(xi, xj) + (i === j ? ruido : 0)));
  const alfa = resolverSistema(matrizK, ys.map((y) => y - mediaY));
  const melhorY = Math.max(...ys);

  const posterior = (x) => {
    const k = xs.map((xi) => kernel(x, xi));
    const media = mediaY + produtoEscalar(k, alfa);
    const v = resolverSistema(matrizK, k);
    const variancia = Math.max(0, 1 - produtoEscalar(k, v));
    return { media, desvio: Math.sqrt(variancia) };
  };
  const melhoriaEsperada = (x) => {
    const { media, desvio } = posterior(x);
    if (desvio < 1e-9) return 0;
    const z = (media - melhorY) / desvio;
    const cdf = 0.5 * (1 + Math.tanh(z * 0.7978845608 * (1 + 0.044715 * z * z)));
    const pdf = Math.exp(-(z ** 2) / 2) / Math.sqrt(2 * Math.PI);
    return (media - melhorY) * cdf + desvio * pdf;
  };

  let sugestao = intervalo[0];
  let melhorEI = -Infinity;
  for (let i = 0; i < grade; i++) {
    const x = intervalo[0] + ((intervalo[1] - intervalo[0]) * i) / (grade - 1);
    const ei = melhoriaEsperada(x);
    if (ei > melhorEI) {
      melhorEI = ei;
      sugestao = x;
    }
  }
  const posteriorSugestao = posterior(sugestao);
  return {
    sugestao: arred(sugestao, 4),
    melhoriaEsperada: arred(melhorEI, 5),
    mediaPrevista: arred(posteriorSugestao.media, 4),
    incerteza: arred(posteriorSugestao.desvio, 4),
    melhorObservado: { x: xs[ys.indexOf(melhorY)], y: melhorY },
    posterior: (x) => {
      const p = posterior(x);
      return { media: arred(p.media, 4), desvio: arred(p.desvio, 4) };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Inferência causal: efeito de verdade, não só correlação             */
/* ------------------------------------------------------------------ */

/**
 * Estima o efeito causal de um tratamento ajustando confundidores por
 * estratificação (critério backdoor simplificado) e contrasta com a
 * diferença ingênua — que pode até inverter o sinal (paradoxo de Simpson).
 */
export function estimarEfeitoCausal(dados = [], {
  tratamento,
  resultado,
  confundidores = [],
} = {}) {
  if (!dados.length) throw new TypeError("Inferência causal precisa de dados.");
  const media = (lista) => (lista.length
    ? lista.reduce((s, d) => s + Number(d[resultado]), 0) / lista.length
    : null);
  const tratados = dados.filter((d) => d[tratamento]);
  const controles = dados.filter((d) => !d[tratamento]);
  const efeitoIngenuo = media(tratados) - media(controles);

  const estratos = new Map();
  for (const dado of dados) {
    const chave = confundidores.map((c) => String(dado[c])).join("|");
    if (!estratos.has(chave)) estratos.set(chave, []);
    estratos.get(chave).push(dado);
  }
  let efeitoAjustado = 0;
  let pesoTotal = 0;
  const detalheEstratos = [];
  for (const [chave, grupo] of estratos) {
    const t = grupo.filter((d) => d[tratamento]);
    const c = grupo.filter((d) => !d[tratamento]);
    if (!t.length || !c.length) continue;
    const peso = grupo.length / dados.length;
    const diferenca = media(t) - media(c);
    efeitoAjustado += peso * diferenca;
    pesoTotal += peso;
    detalheEstratos.push({
      estrato: chave || "(sem confundidor)",
      tratados: t.length,
      controles: c.length,
      diferenca: arred(diferenca, 4),
    });
  }
  if (pesoTotal) efeitoAjustado /= pesoTotal;
  return {
    efeitoIngenuo: arred(efeitoIngenuo, 4),
    efeitoAjustado: arred(efeitoAjustado, 4),
    confundidoresAjustados: confundidores,
    estratos: detalheEstratos,
    leitura: Math.sign(efeitoIngenuo) !== Math.sign(efeitoAjustado)
      ? "A correlação ingênua inverte o sinal do efeito ajustado (confundimento forte)."
      : "Efeito ajustado e ingênuo apontam na mesma direção.",
  };
}

/* ------------------------------------------------------------------ */
/* Busca por interação tardia (MaxSim) sobre embeddings próprios       */
/* ------------------------------------------------------------------ */

/** Pontuação MaxSim: cada termo da pergunta casa com sua melhor parte do documento. */
export function pontuarInteracaoTardia(vetoresConsulta = [], vetoresDocumento = []) {
  if (!vetoresConsulta.length || !vetoresDocumento.length) return 0;
  const cosseno = (a, b) => {
    const normaA = Math.sqrt(produtoEscalar(a, a)) || 1;
    const normaB = Math.sqrt(produtoEscalar(b, b)) || 1;
    return produtoEscalar(a, b) / (normaA * normaB);
  };
  const soma = vetoresConsulta.reduce(
    (s, consulta) => s + Math.max(...vetoresDocumento.map((doc) => cosseno(consulta, doc))),
    0);
  return arred(soma / vetoresConsulta.length, 4);
}

/* ------------------------------------------------------------------ */
/* Meta-aprendizado (Reptile): aprender a aprender rápido              */
/* ------------------------------------------------------------------ */

/**
 * Meta-aprendizado de primeira ordem (Reptile): encontra uma inicialização
 * da qual pouquíssimos passos adaptam a BACH a uma tarefa nova parecida.
 */
export function metaAprender(tarefas = [], {
  dimensao,
  rodadas = 60,
  passosInternos = 8,
  taxaInterna = 0.5,
  taxaMeta = 0.35,
} = {}) {
  if (!tarefas.length || !dimensao) throw new TypeError("Meta-aprendizado precisa de tarefas e dimensão.");
  let inicializacao = new Array(dimensao).fill(0);
  const adaptar = (dados, passos = passosInternos, partida = inicializacao) => {
    let pesos = [...partida];
    let vies = 0;
    for (let passo = 0; passo < passos; passo++) {
      const grad = new Array(dimensao).fill(0);
      let gradVies = 0;
      for (const dado of dados) {
        const erro = sigmoide(vies + produtoEscalar(pesos, dado.x)) - (dado.y ? 1 : 0);
        dado.x.forEach((v, j) => { grad[j] += erro * v; });
        gradVies += erro;
      }
      pesos = pesos.map((peso, j) => peso - taxaInterna * (grad[j] / dados.length));
      vies -= taxaInterna * (gradVies / dados.length);
    }
    return { pesos, vies };
  };
  for (let rodada = 0; rodada < rodadas; rodada++) {
    for (const tarefa of tarefas) {
      const { pesos } = adaptar(tarefa);
      inicializacao = inicializacao.map(
        (peso, j) => peso + taxaMeta * (pesos[j] - peso));
    }
  }
  return {
    inicializacao: inicializacao.map((p) => arred(p, 4)),
    adaptar(dados, { passos = passosInternos } = {}) {
      const { pesos, vies } = adaptar(dados, passos);
      const prever = (x) => sigmoide(vies + produtoEscalar(pesos, x));
      return {
        prever,
        acuracia: (conjunto = dados) => arred(
          conjunto.filter((d) => (prever(d.x) >= 0.5) === Boolean(d.y)).length /
          Math.max(1, conjunto.length), 3),
      };
    },
  };
}

export const BACHCapacidadesProfundas = {
  atencaoMultiCabeca,
  criarClassificadorContinuo,
  criarBufferReplay,
  calibrarConformal,
  erroCalibracaoEsperado,
  buscarMCTS,
  sintetizarPrograma,
  regressaoSimbolica,
  criarModeloMundo,
  otimizarBayesiano,
  estimarEfeitoCausal,
  pontuarInteracaoTardia,
  metaAprender,
};
