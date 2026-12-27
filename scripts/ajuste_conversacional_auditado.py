"""Ajuste conversacional auditado da BACH 23M.

Receita: pacote auditado 40.000 exemplos (treino 34.000, dev 6.000),
composição 65% factual_curta, 25% abstencao_auditada, 10% reformulacao_curta;
perda só na resposta+eos; 2 épocas (teto 3); LR pico 2e-5 até 2e-6,
aquecimento 80 passos; parada se dev piorar >0,02 nat por 3 medições ou
abstenção cair 5 pontos; escolha só pelo dev, sem avaliação de 200.
Campo real dos exemplos: "categoria" (não "tipo").
Uso (Kaggle/local com GPU, nunca GitHub Actions):
  python scripts/ajuste_conversacional_auditado.py \
    --treino ajuste_train.jsonl --dev ajuste_dev.jsonl \
    --checkpoint checkpoint_best.pt --tokenizer tokenizer.json --saida saida_ajuste
"""
import argparse, collections, json, math, os, random, shutil, time
import torch, torch.nn as nn, torch.nn.functional as F
from tokenizers import Tokenizer

def carregar(caminho):
    with open(caminho, encoding='utf-8') as f: dados = [json.loads(l) for l in f if l.strip()]; [x.update(prompt=next((m['content'] for m in x.get('messages', []) if m['role'] == 'user'), ''), resposta=next((m['content'] for m in x.get('messages', []) if m['role'] == 'assistant'), '')) for x in dados]; return dados
      
        

class Bloco(nn.Module):
    def __init__(self):
        super().__init__()
        self.ln1 = nn.LayerNorm(384); self.qkv = nn.Linear(384, 1152)
        self.proj = nn.Linear(384, 384); self.ln2 = nn.LayerNorm(384)
        self.ff = nn.Sequential(nn.Linear(384, 1536), nn.GELU(), nn.Linear(1536, 384))
    def forward(self, x):
        h = self.ln1(x); B, T, C = h.shape
        q, k, v = self.qkv(h).chunk(3, dim=-1)
        q = q.view(B, T, 8, 48).transpose(1, 2)
        k = k.view(B, T, 8, 48).transpose(1, 2)
        v = v.view(B, T, 8, 48).transpose(1, 2)
        a = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.proj(a.transpose(1, 2).reshape(B, T, C))
        return x + self.ff(self.ln2(x))

class Modelo(nn.Module):
    def __init__(self):
        super().__init__()
        self.token = nn.Embedding(4096, 384); self.pos = nn.Embedding(512, 384)
        self.blocks = nn.ModuleList([Bloco() for _ in range(12)])
        self.norm = nn.LayerNorm(384); self.head = nn.Linear(384, 4096, bias=False)
    def forward(self, ids):
        x = self.token(ids) + self.pos(torch.arange(ids.shape[1], device=ids.device))
        for b in self.blocks:
            x = b(x)
        return self.head(self.norm(x))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--treino', required=True); ap.add_argument('--dev', required=True)
    ap.add_argument('--checkpoint', required=True); ap.add_argument('--tokenizer', required=True)
    ap.add_argument('--saida', default='saida_ajuste')
    ap.add_argument('--epocas', type=int, default=2)
    args = ap.parse_args()
    assert 1 <= args.epocas <= 3, 'teto de 3 épocas'
    random.seed(20261227); torch.manual_seed(20261227)
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    os.makedirs(args.saida, exist_ok=True)
    tok = Tokenizer.from_file(args.tokenizer); EOS = tok.token_to_id('<eos>')
    treino = carregar(args.treino); devset = carregar(args.dev)
    print('EXEMPLOS treino', len(treino), 'dev', len(devset), flush=True)
    print('CATEGORIAS treino', collections.Counter(x['categoria'] for x in treino),
          'dev', collections.Counter(x['categoria'] for x in devset), flush=True)
    def preparar(dados):
        out = []
        for x in dados:
            p = tok.encode('Usuário: ' + x['prompt'].strip() + '\nBACH:').ids
            r = tok.encode(' ' + x['resposta'].strip()).ids + [EOS]
            out.append(((p + r)[:512], ([0] * len(p) + [1] * len(r))[:512], x['categoria']))
        return out
    TR = preparar(treino); DV = preparar(devset)
    modelo = Modelo()
    sd = torch.load(args.checkpoint, map_location='cpu', weights_only=False)
    faltando, inesp = modelo.load_state_dict(sd, strict=False)
    print('CARREGADO faltando', faltando, 'inesperado', inesp, flush=True)
    assert not inesp
    modelo.to(dev)
    def lote(itens):
        T = max(len(i[0]) for i in itens)
        ids = torch.full((len(itens), T), EOS, dtype=torch.long)
        alvo = torch.full((len(itens), T), -100, dtype=torch.long)
        for n, (seq, masc, _) in enumerate(itens):
            ids[n, :len(seq)] = torch.tensor(seq)
            for j in range(1, len(seq)):
                if masc[j]:
                    alvo[n, j - 1] = seq[j]
        return ids.to(dev), alvo.to(dev)
    @torch.no_grad()
    def avaliar(dados):
        modelo.eval(); soma = 0.0; ntok = 0
        por = collections.defaultdict(lambda: [0.0, 0])
        for i in range(0, len(dados), 64):
            itens = dados[i:i + 64]; ids, alvo = lote(itens)
            with torch.autocast('cuda', dtype=torch.float16, enabled=dev == 'cuda'):
                logits = modelo(ids)
            perdas = F.cross_entropy(logits.reshape(-1, 4096).float(), alvo.reshape(-1),
                                     reduction='none', ignore_index=-100).reshape(alvo.shape)
            soma += perdas.sum().item(); ntok += (alvo != -100).sum().item()
            for n, (_, _, cat) in enumerate(itens):
                por[cat][0] += perdas[n].sum().item()
                por[cat][1] += (alvo[n] != -100).sum().item()
        return soma / ntok, {t: v[0] / v[1] for t, v in por.items()}
    @torch.no_grad()
    def gerar(prompt, maximo=96, amostra=False):
        modelo.eval()
        ids = tok.encode('Usuário: ' + prompt.strip() + '\nBACH:').ids; gerados = []
        for _ in range(maximo):
            entrada = torch.tensor([ids[-512:]], device=dev)
            with torch.autocast('cuda', dtype=torch.float16, enabled=dev == 'cuda'):
                logits = modelo(entrada)[0, -1].float()
            for t in set(gerados):
                logits[t] /= 1.12
            if amostra:
                probs = torch.softmax(logits / 0.8, dim=-1)
                topv, topi = torch.topk(probs, 40)
                prox = int(topi[torch.multinomial(topv / topv.sum(), 1)])
            else:
                prox = int(torch.argmax(logits))
            if prox == EOS:
                break
            gerados.append(prox); ids.append(prox)
        return tok.decode(gerados).strip()
    abst_dev = [x for x in devset if x['categoria'] == 'abstencao_auditada'][:200]
    def taxa_abstencao():
        frases = ('não sei', 'nao sei', 'não tenho', 'não posso confirmar',
                  'não consigo confirmar', 'sem fonte', 'não há informação',
                  'não tenho informação', 'não posso responder')
        acertos = sum(any(f in gerar(x['prompt'], 48).lower() for f in frases) for x in abst_dev)
        return acertos / len(abst_dev)
    dev0, por0 = avaliar(DV); abst0 = taxa_abstencao()
    print(f'ANTES dev {dev0:.4f} por_categoria {por0} abstencao {abst0:.3f}', flush=True)
    MICRO, ACUM, WARM, LR_MAX, LR_MIN = 32, 4, 80, 2e-5, 2e-6
    passos_epoca = math.ceil(len(TR) / (MICRO * ACUM)); TOTAL = passos_epoca * args.epocas
    opt = torch.optim.AdamW(modelo.parameters(), lr=LR_MAX, weight_decay=0.0, betas=(0.9, 0.95))
    scaler = torch.amp.GradScaler('cuda', enabled=dev == 'cuda')
    def lr_em(passo):
        if passo < WARM:
            return LR_MAX * (passo + 1) / WARM
        t = (passo - WARM) / max(1, TOTAL - WARM)
        return LR_MIN + 0.5 * (LR_MAX - LR_MIN) * (1 + math.cos(math.pi * t))
    melhor, melhor_passo, melhor_abst = dev0, 0, abst0
    piores = passo = 0; parar = False; motivo = 'épocas concluidas'; historico = []
    torch.save(modelo.state_dict(), os.path.join(args.saida, 'checkpoint_best_sft.pt'))
    inicio = time.time()
    for epoca in range(args.epocas):
        ordem = list(range(len(TR))); random.Random(20261227 + epoca).shuffle(ordem)
        dados = [TR[i] for i in ordem]
        for i in range(0, len(dados), MICRO * ACUM):
            if parar:
                break
            grupo = dados[i:i + MICRO * ACUM]
            for g in opt.param_groups:
                g['lr'] = lr_em(passo)
            opt.zero_grad(set_to_none=True); perda_passo = 0.0; tokens_passo = 0
            for j in range(0, len(grupo), MICRO):
                ids, alvo = lote(grupo[j:j + MICRO])
                with torch.autocast('cuda', dtype=torch.float16, enabled=dev == 'cuda'):
                    perda = F.cross_entropy(modelo(ids).reshape(-1, 4096), alvo.reshape(-1), ignore_index=-100)
                scaler.scale(perda / ACUM).backward()
                perda_passo += perda.item() / ACUM; tokens_passo += ids.numel()
            scaler.unscale_(opt); torch.nn.utils.clip_grad_norm_(modelo.parameters(), 1.0)
            scaler.step(opt); scaler.update(); passo += 1
            if passo % 25 == 0 or passo == TOTAL:
                dvl, por = avaliar(DV); abst = taxa_abstencao()
                melhor_abst = max(melhor_abst, abst)
                historico.append({'passo': passo, 'treino': perda_passo, 'dev': dvl,
                                  'por_categoria': por, 'abstencao': abst, 'tokens_lote': tokens_passo})
                print(f'passo {passo}/{TOTAL} treino {perda_passo:.4f} dev {dvl:.4f} '
                      f'abstencao {abst:.3f} tokens_lote {tokens_passo}', flush=True)
                if dvl < melhor:
                    melhor, melhor_passo, piores = dvl, passo, 0
                    torch.save(modelo.state_dict(), os.path.join(args.saida, 'checkpoint_best_sft.pt'))
                elif dvl > melhor + 0.02:
                    piores += 1
                    if piores >= 3:
                        parar, motivo = True, 'dev piorou mais de 0,02 nat por 3 medições'
                else:
                    piores = 0
                torch.save({'passo': passo, 'modelo': modelo.state_dict(),
                            'otimizador': opt.state_dict(), 'melhor_dev': melhor,
                            'melhor_passo': melhor_passo, 'historico': historico},
                           os.path.join(args.saida, 'checkpoint_latest_sft.pt'))
                if abst < melhor_abst - 0.05:
                    parar, motivo = True, 'abstenção caiu 5 pontos ou mais do melhor'
                modelo.train()
        if parar:
            break
    modelo.load_state_dict(torch.load(os.path.join(args.saida, 'checkpoint_best_sft.pt'),
                                      map_location=dev, weights_only=False))
    devf, porf = avaliar(DV); abstf = taxa_abstencao()
    torch.save(modelo.state_dict(), os.path.join(args.saida, 'bachgpt_23m_candidate_ajuste_auditado.pt'))
    shutil.copy(args.tokenizer, os.path.join(args.saida, 'tokenizer.json'))
    exemplos = []
    for x in devset[:10]:
        r = gerar(x['prompt'], 128, amostra=True)
        exemplos.append({'prompt': x['prompt'], 'resposta_esperada': x['resposta'],
                         'resposta_gerada': r, 'categoria': x['categoria']})
        print('EXEMPLO', x['categoria'], '|', x['prompt'], '=>', r, flush=True)
    with open(os.path.join(args.saida, 'exemplos_gerados.jsonl'), 'w', encoding='utf-8') as f:
        for e in exemplos:
            f.write(json.dumps(e, ensure_ascii=False) + '\n')
    rel = {'status': 'completed', 'passo_final': passo, 'total_planejado': TOTAL,
           'motivo_parada': motivo, 'dev_antes': dev0, 'abstencao_antes': abst0,
           'melhor_dev': melhor, 'melhor_passo': melhor_passo,
           'dev_melhor_reavaliado': devf, 'dev_por_categoria_melhor': porf,
           'abstencao_melhor': abstf, 'historico': historico, 'tempo_s': time.time() - inicio}
    with open(os.path.join(args.saida, 'relatorio_ajuste_auditado.json'), 'w', encoding='utf-8') as f:
        json.dump(rel, f, ensure_ascii=False, indent=2)
    print('AJUSTE_CONVERSACIONAL_CONCLUIDO', json.dumps(
        {k: rel[k] for k in ['passo_final', 'melhor_dev', 'melhor_passo', 'dev_antes',
                             'abstencao_melhor', 'motivo_parada']}, ensure_ascii=False), flush=True)

if __name__ == '__main__':
    main()
  
        





    




