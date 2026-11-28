/**
 * Cena · o QUADRO: junta chão, salas, bonecos, balões e placas na ordem certa.
 *
 * Ordem de pintura. As salas vão de trás para a frente. Cada boneco entra ANTES da primeira sala
 * cuja parede do fundo passa na frente dele (o pé dele está acima da base daquela parede e dentro
 * da altura dela); quem não está atrás de parede nenhuma é pintado depois de todas as salas. Assim
 * quem anda no corredor de trás é coberto pela parede e quem está no piso ou na frente aparece inteiro.
 *
 * Só entra no desenho o que está na tela. O quadro devolve o que foi pintado, para o clique.
 */
import type { AgenteResumo, ArteSala, EstadoEscritorio, ManifestoArte } from '../contrato';
import { desenharImagem, pegarImagem } from './arte';
import { FUNDO, balaoDe, contagemFimDoAno, desenharBalao, desenharNome, desenharPlaca, medirPlaca, type Balao, type Retangulo } from './baloes';
import { desenharBoneco, desenharLosango, iniciais } from './bonecos';
import { ZOOM_DETALHE, ZOOM_NOMES, paraTela, type Camera } from './camera';
import { ALTURA_BONECO, projetar, type Lote, type Mundo } from './mundo';
import { aderecosDoPredio, desenharPredio, type Adereco } from './predio';
import { baseDaParede, desenharSala, pontoNaSilhueta, prepararLotes, type LoteNoQuadro } from './salas';
import { CHAVE_DONO, type Boneco, type Simulacao } from './simulacao';

export interface Quadro {
  ctx: CanvasRenderingContext2D;
  vw: number; vh: number; dpr: number;
  cam: Camera; mundo: Mundo; sim: Simulacao;
  estado: EstadoEscritorio; arte: ManifestoArte;
  arteDe: (l: Lote) => ArteSala | null;
  selecao: { tipo: 'setor' | 'agente'; chave: string } | null;
  /** relógio da cena em ms (monotônico) e a hora do aparelho (contagem regressiva). */
  agora: number; relogio: Date;
  /** camada extra entre as salas e as placas (ex.: os fios do córtex passam POR BAIXO dos rótulos). */
  antesDasPlacas?: (lotes: LoteNoQuadro[]) => void;
}

export interface Pintado {
  bonecos: { chave: string; r: Retangulo }[];
  lotes: LoteNoQuadro[];
  placas: { chave: string; r: Retangulo }[];
}

interface BonecoNoQuadro { b: Boneco; a: AgenteResumo | null; x: number; y: number; alt: number; ordem: number; topo: number }
interface AderecoNoQuadro { ad: Adereco; x: number; y: number; alt: number }

function sobrepoe(a: Retangulo, b: Retangulo): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function desenharQuadro(q: Quadro): Pintado {
  const { ctx, vw, vh, dpr, cam, mundo, sim, estado, arte } = q;
  const t = q.agora / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = FUNDO; ctx.fillRect(0, 0, vw, vh);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const lotes = prepararLotes(mundo, q.arteDe, cam, vw, vh, q.agora);
  // o andar inteiro (piso, corredores, paredes externas): as salas ficam DENTRO dele
  desenharPredio(ctx, mundo, lotes, cam, vw, vh);
  const porChave = new Map<string, AgenteResumo>();
  const porSetor = new Map<string, number>();
  for (const a of estado.agentes) {
    porChave.set(a.chave, a);
    if (a.status === 'ativo') porSetor.set(a.setor_chave, (porSetor.get(a.setor_chave) ?? 0) + 1);
  }

  // índice da primeira sala cuja parede do fundo passa na frente deste ponto do chão
  const atrasDe = (px: number, py: number, alt: number, exceto: string | null): number => {
    for (let i = 0; i < lotes.length; i++) {
      const l = lotes[i];
      if (!l.visivel || l.lote.chave === exceto) continue;
      const base = baseDaParede(l, px, alt * 0.15);
      if (base !== null && py < base - 1 && py > base - l.parede - 2) return i;
    }
    return lotes.length;
  };
  // plantas e bancos dos corredores entram na mesma ordem de pintura dos bonecos
  const baldesAd = new Map<number, AderecoNoQuadro[]>();
  if (cam.zoom > 0.07) {
    for (const ad of aderecosDoPredio(mundo)) {
      const p = paraTela(cam, vw, vh, projetar(ad.x, ad.y));
      const alt = ad.alt * cam.zoom;
      if (p.x < -alt * 2 || p.x > vw + alt * 2 || p.y < -10 || p.y - alt > vh) continue;
      const ordem = atrasDe(p.x, p.y, alt, null);
      const it = { ad, x: p.x, y: p.y, alt };
      const balde = baldesAd.get(ordem);
      if (balde) balde.push(it); else baldesAd.set(ordem, [it]);
    }
  }

  // bonecos visíveis e a sala atrás da qual cada um está
  const baldes = new Map<number, BonecoNoQuadro[]>();
  for (const b of sim.bonecos.values()) {
    const p = paraTela(cam, vw, vh, b);
    const alt = ALTURA_BONECO * b.escala * cam.zoom;
    if (p.x < -alt || p.x > vw + alt || p.y < -10 || p.y - alt * 1.1 > vh) continue;
    const ordem = atrasDe(p.x, p.y, alt, b.sala);
    const item: BonecoNoQuadro = { b, a: porChave.get(b.chave) ?? null, x: p.x, y: p.y, alt, ordem, topo: p.y - alt };
    const balde = baldes.get(ordem);
    if (balde) balde.push(item); else baldes.set(ordem, [item]);
  }

  const pintado: Pintado = { bonecos: [], lotes, placas: [] };
  const nomeDono = estado.ator.tipo === 'dono' ? estado.ator.nome : 'Dono';
  const pintarAdereco = (it: AderecoNoQuadro): void => {
    const spr = arte.props[it.ad.tipo];
    const im = spr ? pegarImagem(spr.src) : null;
    if (!spr || !im) return;
    const h = it.alt; const w = (h * spr.w) / spr.h;
    // sombra de contato: o adereço pisa no chão
    ctx.fillStyle = 'rgba(60, 40, 20, 0.18)';
    ctx.beginPath(); ctx.ellipse(it.x, it.y, w * 0.36, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    desenharImagem(ctx, im, it.x - spr.pe.x * w, it.y - spr.pe.y * h, w, h, w * dpr);
  };
  const pintarBalde = (i: number): void => {
    const balde = baldes.get(i) ?? [];
    const ads = baldesAd.get(i) ?? [];
    if (!balde.length && !ads.length) return;
    balde.sort((m, n) => m.y - n.y);
    ads.sort((m, n) => m.y - n.y);
    let k = 0;
    for (const it of balde) {
      while (k < ads.length && ads[k].y <= it.y) pintarAdereco(ads[k++]);
      const { b, a } = it;
      const chaveArte = b.dono ? 'dono' : a?.arte ?? null;
      const spr = chaveArte ? arte.sprites[chaveArte] ?? null : null;
      const im = spr ? pegarImagem(spr.src) : null;
      const cor = (a && mundo.lotes.get(a.setor_chave)?.setor.cor) || '#c9a96a';
      const r = desenharBoneco(ctx, im, spr, { x: it.x, y: it.y, alt: it.alt, virado: b.virado, andando: b.andando, fase: b.fase, t }, cor, iniciais(b.dono ? nomeDono : a?.nome ?? '?'), dpr);
      it.topo = r.y;
      // o nome é pintado junto com o boneco: numa plateia, quem está na frente cobre o nome de quem está atrás
      const eleito = q.selecao?.tipo === 'agente' && q.selecao.chave === b.chave;
      if (cam.zoom >= ZOOM_NOMES && !b.andando && !eleito) desenharNome(ctx, it.x, it.y, (b.dono ? nomeDono : a?.nome ?? '').split(' ')[0]);
      if (!b.dono) pintado.bonecos.push({ chave: b.chave, r });
    }
    while (k < ads.length) pintarAdereco(ads[k++]);
  };
  for (let i = 0; i < lotes.length; i++) {
    pintarBalde(i);
    const l = lotes[i];
    if (l.visivel) desenharSala(ctx, l, dpr, q.selecao?.tipo === 'setor' && q.selecao.chave === l.lote.chave);
  }
  pintarBalde(lotes.length);
  q.antesDasPlacas?.(lotes);

  // placas: a selecionada e as salas centrais primeiro, para ganharem o lugar quando o zoom aperta
  const pequena = cam.zoom < 0.3;
  const reuniao = estado.reuniao && estado.reuniao.status !== 'concluida' ? estado.reuniao : null;
  const fila = lotes.filter((l) => l.visivel && l.nascendo > 0.5).sort((m, n) => peso(n, q) - peso(m, q));
  for (const l of fila) {
    const s = l.lote.setor;
    const n = porSetor.get(s.chave) ?? 0;
    const aoVivo = !!reuniao && s.especial === (reuniao.tipo === 'sala-dono' ? 'dono' : 'auditorio');
    const titulo = n > 0 ? s.nome + ' · ' + n : s.nome;
    const sub = s.especial === 'convivencia' ? contagemFimDoAno(q.relogio) : aoVivo ? 'AO VIVO' : null;
    const r = medirPlaca(ctx, l.cantos[0].x, l.caixa.y - 4, titulo, sub, pequena);
    if (pintado.placas.some((p) => sobrepoe(p.r, r))) continue;
    const selecionada = q.selecao?.tipo === 'setor' && q.selecao.chave === s.chave;
    desenharPlaca(ctx, r, titulo, sub, s.cor || '#9a9a9a', selecionada || aoVivo, pequena);
    pintado.placas.push({ chave: s.chave, r });
  }

  // balões por cima de tudo. Primeiro os que carregam fato (fala, atividade); a frase de bastidor
  // só entra onde sobra lugar, e de longe nem entra.
  const longe = cam.zoom < ZOOM_DETALHE;
  const prioridade: Record<Balao['tipo'], number> = { vermelho: 0, escuro: 1, digitando: 2, claro: 3 };
  const candidatos: { it: BonecoNoQuadro; balao: Balao }[] = [];
  let selecionado: BonecoNoQuadro | null = null;
  for (const balde of baldes.values()) {
    for (const it of balde) {
      if (q.selecao?.tipo === 'agente' && q.selecao.chave === it.b.chave) selecionado = it;
      const balao = it.b.dono ? null : balaoDe(sim, it.b, it.a, reuniao?.falando_chave === it.b.chave);
      if (!balao || (longe && (balao.tipo === 'claro' || balao.tipo === 'digitando'))) continue;
      candidatos.push({ it, balao });
    }
  }
  candidatos.sort((m, n) => prioridade[m.balao.tipo] - prioridade[n.balao.tipo] || n.it.y - m.it.y);
  const ocupados: Retangulo[] = [];
  let balaoDoSelecionado = false;
  for (const { it, balao } of candidatos) {
    const w = balao.tipo === 'digitando' ? 40 : balao.texto.length * 6.2 + 18;
    const caixa: Retangulo = { x: it.x - w / 2, y: it.topo - 30, w, h: 26 };
    const eleito = it === selecionado;
    const leve = balao.tipo === 'claro' || balao.tipo === 'digitando';
    // o balão do selecionado sempre aparece; os outros cedem quando cairiam em cima de alguém
    if (!eleito && (leve || longe) && (ocupados.some((o) => sobrepoe(o, caixa)) || (longe && pintado.placas.some((o) => sobrepoe(o.r, caixa))))) continue;
    ocupados.push(caixa);
    if (eleito) balaoDoSelecionado = true;
    desenharBalao(ctx, it.x, it.topo - 2, balao, t);
  }
  if (selecionado) {
    const a = selecionado.a;
    desenharNome(ctx, selecionado.x, selecionado.y, selecionado.b.dono ? nomeDono : a?.nome ?? '');
    // com balão, o losango sobe para cima dele
    desenharLosango(ctx, selecionado.x, selecionado.topo - (balaoDoSelecionado ? 30 : 0), t, Math.max(8, Math.min(14, selecionado.alt * 0.16)));
  }
  return pintado;
}

function peso(l: LoteNoQuadro, q: Quadro): number {
  const s = l.lote.setor;
  if (q.selecao?.tipo === 'setor' && q.selecao.chave === s.chave) return 100;
  if (s.especial === 'convivencia') return 50;
  if (s.especial === 'auditorio' || s.especial === 'dono') return 40;
  return l.lote.vao === 2 ? 20 : 10;
}

/** o que está debaixo do ponto da tela: boneco primeiro, depois placa, depois sala (da frente para trás). */
export function acertar(p: Pintado, sx: number, sy: number): { tipo: 'agente' | 'setor'; chave: string } | null {
  for (let i = p.bonecos.length - 1; i >= 0; i--) {
    const r = p.bonecos[i].r;
    // de longe o boneco tem poucos pixels: o alvo do toque nunca fica menor que 22 px
    const fx = Math.max(0, (22 - r.w) / 2); const fy = Math.max(0, (22 - r.h) / 2);
    if (sx >= r.x - fx && sx <= r.x + r.w + fx && sy >= r.y - fy && sy <= r.y + r.h + fy) return { tipo: 'agente', chave: p.bonecos[i].chave };
  }
  for (const pl of p.placas) {
    if (sx >= pl.r.x && sx <= pl.r.x + pl.r.w && sy >= pl.r.y && sy <= pl.r.y + pl.r.h) return { tipo: 'setor', chave: pl.chave };
  }
  for (let i = p.lotes.length - 1; i >= 0; i--) {
    const l = p.lotes[i];
    if (l.visivel && pontoNaSilhueta(l, sx, sy)) return { tipo: 'setor', chave: l.lote.chave };
  }
  return null;
}
