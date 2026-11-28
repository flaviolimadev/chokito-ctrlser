/**
 * Cena · o CÉREBRO que flutua acima do prédio e liga por fios a cada sala real.
 *
 * É a "mente do escritório": memória, agentes e subagentes trabalhando viram neurônios disparando.
 * Desenhado como objeto do MUNDO, ancorado nos lotes que o `desenharQuadro` já projetou para a tela.
 * Por isso acompanha o zoom e o arraste da cena de graça.
 *
 * O corpo é ARTE gerada na mesma receita das salas (diorama 3D, fundo transparente): um
 * cérebro holográfico sobre um projetor, escolhido por júri entre 7 candidatos depois que o desenho
 * vetorial foi reprovado. O que "trabalha" é desenhado por cima, sempre na mesma ordem para o olho
 * acompanhar: o neurônio da arte acende, a luz desce até o disco do projetor, um pulso corre pelo
 * fio até a sala de quem trabalhou e o piso da sala brilha.
 *
 * Duas camadas por quadro: `desenharFiosCortex` entra DENTRO do quadro, depois das salas e antes das
 * placas (fio nunca risca rótulo); `desenharCerebroCortex` entra depois do quadro, por cima de tudo.
 * As duas leem o mesmo `LayoutCortex`, montado uma vez por quadro em `prepararCortex`.
 */
import type { EstadoEscritorio, Evento, TipoEvento } from '../contrato';
import type { LoteNoQuadro } from './salas';
import type { Camera } from './camera';
import type { Mundo } from './mundo';
import { desenharImagem, marcarPixel, pegarImagem, type Imagem } from './arte';
import { arteUi } from '../arteEstilo';

const INK = '#201e1d';
const RED = '#ec3013';
const AMBER = '#e08a00';
const ARDOSIA = '#5f7286';   // memória nos fios e nas salas: neutro escuro, sem virar risco preto
const LUZ_HOLO = '#ff9d8c';  // cor da luz do próprio holograma (onda de memória)
const BRANCO = '#ffffff';

type Neuronio = 'memoria' | 'agente' | 'subagente';

const SRC_PADRAO = '/arte/ui/cerebro-cena.webp';
// no estilo pixel (rodada de pixel art) a arte e a anatomia são outras; sem estilo, nada muda
const SRC_CEREBRO = arteUi(SRC_PADRAO);
const PIXEL = SRC_CEREBRO !== SRC_PADRAO;
if (PIXEL) marcarPixel(SRC_CEREBRO, 5);

/**
 * Anatomia da arte, de 0 a 1 sobre a imagem inteira. Medida por `scripts/arte/medir-cerebro.py`
 * (rodar de novo se a arte mudar): caixa do objeto, pé (de onde saem os fios), centro do disco do
 * projetor, centro do cérebro e as luzinhas da própria arte que viram neurônios.
 */
const ANATOMIA_PADRAO = {
  caixa: [0.0346, 0.0276, 0.9308, 0.9449] as const,
  base: [0.4747, 0.9724] as const,
  disco: [0.483, 0.7908] as const,
  centro: [0.49, 0.33] as const,
  /** até onde vai o holograma (abaixo disso é o corpo do projetor, que não tinge no clarão). */
  fimHolograma: 0.74,
  neuronios: [
    [0.6154, 0.5299], [0.8077, 0.3292], [0.2827, 0.4732], [0.7115, 0.3706], [0.6481, 0.3216],
    [0.6154, 0.2389], [0.7269, 0.1501], [0.2173, 0.3323], [0.3096, 0.5253], [0.3212, 0.1348],
    [0.3692, 0.4885], [0.6385, 0.124], [0.3404, 0.2083], [0.5538, 0.4119], [0.5731, 0.1041],
    [0.4212, 0.1822], [0.8788, 0.441], [0.4885, 0.1761], [0.4788, 0.2358], [0.1519, 0.2802],
  ] as const,
};
/** Mesma anatomia medida na arte pixel (`medir-cerebro.py`, neurônios da borda descartados à mão). */
const ANATOMIA_PIXEL = {
  caixa: [0, 0, 1, 1] as const,
  base: [0.468, 0.985] as const,
  disco: [0.467, 0.797] as const,
  centro: [0.5, 0.3] as const,
  fimHolograma: 0.74,
  neuronios: [
    [0.2769, 0.4732], [0.9096, 0.4313], [0.8385, 0.33], [0.6423, 0.5818], [0.6192, 0.521], [0.8, 0.2779],
    [0.1846, 0.2779], [0.7538, 0.3517], [0.4808, 0.2185], [0.1192, 0.4038], [0.6808, 0.1447], [0.3788, 0.3329],
    [0.4385, 0.1346], [0.6942, 0.2735], [0.1192, 0.4674], [0.5731, 0.0897], [0.675, 0.466],
  ] as const,
};
const ANATOMIA = PIXEL ? ANATOMIA_PIXEL : ANATOMIA_PADRAO;


/** meia-largura de referência do cérebro no mundo (vira px ao multiplicar pelo zoom). */
const SC_MUNDO = 560;   // ~1/4 da largura do prédio: o cérebro cresce e encolhe junto com ele
const SC_MIN = 58;     // piso só de legibilidade (fixo alto demais, em janela baixa o cérebro engolia o prédio)
const SC_MAX = 170;

// linha do tempo de cada disparo (ms)
const T_DESCE = 120;            // luz sai do neurônio rumo ao projetor
const T_FIO = 400;              // pulso sai do pé do projetor
const DUR_VIAGEM = 1150;        // pulso pelo fio até a sala
const DUR_FLASH = 1150;         // brilho no piso da sala
const VIDA = T_FIO + DUR_VIAGEM + DUR_FLASH;
const MAX_DISPAROS = 28;

export interface Disparo { tipo: Neuronio; setor: string | null; t0: number }
export interface CortexCena { disparos: Disparo[] }

export function criarCortexCena(): CortexCena {
  return { disparos: [] };
}

function classificar(tipo: TipoEvento): Neuronio | null {
  if (tipo === 'memoria.registrada') return 'memoria';
  if (tipo === 'claude.subagente') return 'subagente';
  if (tipo.startsWith('demanda.') || tipo.startsWith('conversa.') || tipo === 'arquivo.salvo') return 'agente';
  return null;
}

/** de qual sala real é este evento (ou null: aí o disparo só acende o próprio cérebro). */
function setorDoEvento(e: Evento, estado: EstadoEscritorio, mundo: Mundo): string | null {
  if (e.setor_chave && mundo.lotes.has(e.setor_chave)) return e.setor_chave;
  if (e.agente_chave) {
    const a = estado.agentes.find((x) => x.chave === e.agente_chave);
    if (a && mundo.lotes.has(a.setor_chave)) return a.setor_chave;
  }
  return null;
}

export function registrarEventoCortex(cx: CortexCena, mundo: Mundo, estado: EstadoEscritorio, e: Evento, agora: number): void {
  const tipo = classificar(e.tipo);
  if (!tipo) return;
  const d = e.dados ?? {};
  if (e.tipo === 'claude.subagente' && (d.fim === true || d.status === 'fim')) return;
  cx.disparos.push({ tipo, setor: setorDoEvento(e, estado, mundo), t0: agora });
  const vivos = cx.disparos.filter((x) => agora - x.t0 < VIDA);
  cx.disparos = vivos.length > MAX_DISPAROS ? vivos.slice(vivos.length - MAX_DISPAROS) : vivos;
}

function corAlfa(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, a)) + ')';
}

function meiaLargura(zoom: number, vw: number): number {
  const resp = vw < 560 ? 0.8 : 1; // no celular o piso de legibilidade é um pouco menor
  return Math.max(SC_MIN * resp, Math.min(SC_MAX, SC_MUNDO * resp * zoom));
}
/** espaço entre o pé do projetor e o topo do prédio (deixa o rótulo da sala de cima respirar). */
function folgaTelhado(zoom: number): number { return 14 * zoom + 30; }

/**
 * Quantos pixels de tela o cérebro ocupa ACIMA do telhado neste zoom. O "Encaixar" da câmera soma
 * isso à caixa do prédio, senão o cérebro nasce cortado na borda de cima.
 */
export function alturaDoCerebroNaTela(zoom: number, vw: number): number {
  return 2.35 * meiaLargura(zoom, vw) * 1.04 + folgaTelhado(zoom) + 10;
}

/** 0 → 1 → 0: sobe em `sobe` ms a partir de `ini` e apaga em `desce` ms. */
function envelope(life: number, ini: number, sobe: number, desce: number): number {
  const x = life - ini;
  if (x <= 0) return 0;
  if (x < sobe) return x / sobe;
  return Math.max(0, 1 - (x - sobe) / desce);
}

// ── silhueta tingida (clarão uniforme, sem estourar onde a arte já é clara) ──
const tintas = new Map<string, HTMLCanvasElement | null>();
function tinta(im: Imagem, cor: string): HTMLCanvasElement | null {
  const ch = cor;
  if (tintas.has(ch)) return tintas.get(ch) ?? null;
  const nivel = im.niveis[Math.min(1, im.niveis.length - 1)];
  const c = document.createElement('canvas');
  c.width = nivel.w; c.height = nivel.h;
  const g = c.getContext('2d');
  if (!g) { tintas.set(ch, null); return null; }
  g.drawImage(nivel.fonte, 0, 0, nivel.w, nivel.h);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = cor; g.fillRect(0, 0, nivel.w, nivel.h);
  tintas.set(ch, c);
  return c;
}

type Sala = { cx: number; cy: number; w: number; piso: [number, number][] };
type Curva = { p0: number[]; c1: number[]; c2: number[]; p3: number[] };

export interface LayoutCortex {
  im: Imagem; t: number; dpr: number;
  salas: Sala[]; fios: Curva[];
  // geometria da arte na tela
  ox: number; oy: number; W: number; H: number; objW: number;
  pe: [number, number]; pDisco: [number, number]; pCentro: [number, number];
  // estado dos disparos neste quadro
  wireLit: number[]; wireCol: string[];
  pulsos: [number, string, number][]; halos: [number, string, number][];
  acesos: { t0: number; tipo: Neuronio; forca: number }[];
  descidas: { col: string; fase: number; semente: number }[];
  clarao: number; claraoCol: string; disco: number; discoCol: string; memoria: number;
}

const corDo = (tp: Neuronio) => (tp === 'agente' ? RED : tp === 'subagente' ? AMBER : ARDOSIA);
const luzDo = (tp: Neuronio) => (tp === 'memoria' ? BRANCO : tp === 'agente' ? RED : AMBER);

/** Monta tudo que as duas camadas precisam neste quadro. null = arte ainda não chegou ou nada na tela. */
export function prepararCortex(cortex: CortexCena, lotes: LoteNoQuadro[], cam: Camera, vw: number, dpr: number, agora: number): LayoutCortex | null {
  const vis = lotes.filter((l) => l.visivel);
  if (!vis.length) return null;
  const im = pegarImagem(SRC_CEREBRO);
  if (!im) return null; // a arte ainda não chegou: a cena segue sem o cérebro por um instante
  const A = ANATOMIA;
  const t = agora;

  // caixa do prédio na tela, para pousar o cérebro no topo
  let minX = Infinity, maxX = -Infinity, minY = Infinity;
  for (const l of vis) {
    minX = Math.min(minX, l.caixa.x);
    maxX = Math.max(maxX, l.caixa.x + l.caixa.w);
    minY = Math.min(minY, l.caixa.y);
  }
  const salas: Sala[] = [];
  const indice = new Map<string, number>();
  for (const l of vis) {
    const c = l.cantos;
    indice.set(l.lote.chave, salas.length);
    salas.push({
      cx: (c[0].x + c[1].x + c[2].x + c[3].x) / 4, cy: (c[0].y + c[1].y + c[2].y + c[3].y) / 4, w: Math.max(14, l.caixa.w),
      piso: [[c[0].x, c[0].y], [c[1].x, c[1].y], [c[2].x, c[2].y], [c[3].x, c[3].y]],
    });
  }

  // estado dos disparos (mais novo primeiro)
  const nR = salas.length;
  const wireLit = new Array<number>(nR).fill(0);
  const wireCol = new Array<string>(nR).fill(RED);
  const pulsos: [number, string, number][] = [];
  const halos: [number, string, number][] = [];
  const acesos: LayoutCortex['acesos'] = [];
  const descidas: LayoutCortex['descidas'] = [];
  let clarao = 0, claraoCol = RED, disco = 0, discoCol = RED, memoria = 0;
  for (let k = cortex.disparos.length - 1; k >= 0; k--) {
    const d = cortex.disparos[k], life = t - d.t0;
    if (life < 0) continue;
    if (life > VIDA) break;
    const col = corDo(d.tipo), luz = luzDo(d.tipo);
    const idx = d.setor != null && indice.has(d.setor) ? indice.get(d.setor)! : -1;
    acesos.push({ t0: d.t0, tipo: d.tipo, forca: envelope(life, 0, 110, 820) });
    const cl = envelope(life, 0, 140, 560);
    if (cl > clarao) { clarao = cl; claraoCol = luz; }
    if (d.tipo === 'memoria') memoria = Math.max(memoria, envelope(life, 60, 160, 1250));
    if (life >= T_DESCE && life < T_FIO) descidas.push({ col: luz, fase: (life - T_DESCE) / (T_FIO - T_DESCE), semente: d.t0 });
    const dc = envelope(life, T_FIO - 80, 120, 520);
    if (dc > disco) { disco = dc; discoCol = luz; }
    if (idx >= 0 && life >= T_FIO) {
      const l2 = life - T_FIO;
      const fade = Math.max(0, 1 - l2 / (DUR_VIAGEM + DUR_FLASH));
      if (fade > wireLit[idx]) { wireLit[idx] = fade; wireCol[idx] = col; }
      if (l2 < DUR_VIAGEM) pulsos.push([idx, col, l2 / DUR_VIAGEM]);
      else { const fa = 1 - (l2 - DUR_VIAGEM) / DUR_FLASH; if (fa > 0) halos.push([idx, col, fa]); }
    }
  }

  // geometria da arte na tela
  const sc = meiaLargura(cam.zoom, vw);
  const cx = (minX + maxX) / 2;
  const pisoY = minY - folgaTelhado(cam.zoom);
  const objWpx = A.caixa[2] * im.w, objHpx = A.caixa[3] * im.h;
  const respira = 1 + 0.01 * Math.sin(t * 0.0011) + 0.015 * clarao;
  const esc = Math.min((2 * sc) / objWpx, (2.35 * sc) / objHpx) * respira;
  const flutua = Math.sin(t * 0.0013) * Math.max(1.5, sc * 0.02); // boia devagar
  const W = im.w * esc, H = im.h * esc;
  const ox = cx - (A.caixa[0] + A.caixa[2] / 2) * W;
  const oy = pisoY - (A.caixa[1] + A.caixa[3]) * H + flutua;
  const P = (u: number, v: number): [number, number] => [ox + u * W, oy + v * H];
  const objW = A.caixa[2] * W;
  const pe = P(A.base[0], A.base[1]);

  // fios: saem do pé do projetor em leque e pousam no CENTRO DO PISO de cada sala
  const ordem = Array.from({ length: nR }, (_, r) => r).sort((a, b) => salas[a].cx - salas[b].cx);
  const fios: Curva[] = new Array(nR);
  for (let w0 = 0; w0 < nR; w0++) {
    const ri = ordem[w0];
    const leque = nR > 1 ? -0.5 + w0 / (nR - 1) : 0;
    const p0 = [pe[0] + leque * objW * 0.18, pe[1] - 3];
    const s = salas[ri];
    const p3 = [s.cx, s.cy];
    const c1 = [p0[0] + leque * objW * 0.4, p0[1] + (p3[1] - p0[1]) * 0.35];
    const c2 = [p3[0], p0[1] + (p3[1] - p0[1]) * 0.62];
    fios[ri] = { p0, c1, c2, p3 };
  }

  return {
    im, t, dpr, salas, fios, ox, oy, W, H, objW,
    pe, pDisco: P(A.disco[0], A.disco[1]), pCentro: P(A.centro[0], A.centro[1]),
    wireLit, wireCol, pulsos, halos, acesos, descidas, clarao, claraoCol, disco, discoCol, memoria,
  };
}

const TAU = 6.2831853;

function bez(c: Curva, tt: number): [number, number] {
  const u = 1 - tt, a = u * u * u, b = 3 * u * u * tt, k = 3 * u * tt * tt, d = tt * tt * tt;
  return [a * c.p0[0] + b * c.c1[0] + k * c.c2[0] + d * c.p3[0], a * c.p0[1] + b * c.c1[1] + k * c.c2[1] + d * c.p3[1]];
}

function brilho(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, k: number, nucleo = true): void {
  if (k <= 0.005 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  if (nucleo) g.addColorStop(0, 'rgba(255,250,244,' + Math.min(1, 0.95 * k) + ')');
  g.addColorStop(nucleo ? 0.2 : 0, corAlfa(col, 0.8 * k));
  g.addColorStop(1, corAlfa(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** Camada de BAIXO (dentro do quadro, antes das placas): fio aceso, pulso e o piso da sala acendendo. */
export function desenharFiosCortex(ctx: CanvasRenderingContext2D, L: LayoutCortex): void {
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // fio só existe enquanto há evento: em repouso ele cruzaria o céu vazio fora do prédio feito arranhão
  const n = L.fios.length;
  for (let r = 0; r < n; r++) {
    const k = L.wireLit[r];
    if (k <= 0.001) continue;
    const f = L.fios[r];
    ctx.beginPath();
    ctx.moveTo(f.p0[0], f.p0[1]);
    ctx.bezierCurveTo(f.c1[0], f.c1[1], f.c2[0], f.c2[1], f.p3[0], f.p3[1]);
    ctx.strokeStyle = corAlfa(L.wireCol[r], 0.2 * k); ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = corAlfa(L.wireCol[r], 0.88 * k); ctx.lineWidth = 2.6; ctx.stroke();
  }
  for (const [idx, col, fase] of L.pulsos) {
    const f = L.fios[idx];
    for (let td = 6; td >= 1; td--) {
      const tp = fase - td * 0.028; if (tp < 0) continue;
      const q = bez(f, tp);
      ctx.fillStyle = corAlfa(col, (1 - td / 7) * 0.6);
      ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1, 4.6 - td * 0.6), 0, TAU); ctx.fill();
    }
    const ph = bez(f, fase);
    brilho(ctx, ph[0], ph[1], 20, col, 0.95);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ph[0], ph[1], 2.6, 0, TAU); ctx.fill();
  }
  // a sala de quem trabalhou acende: o losango exato do piso, pulsando, com contorno e brilho
  for (const [idx, col, k0] of L.halos) {
    const s = L.salas[idx];
    const k = k0 * (0.82 + 0.18 * Math.sin(L.t * 0.011));
    const R = s.w * 0.95;
    ctx.save();
    ctx.translate(s.cx, s.cy); ctx.scale(1, 0.55);
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    hg.addColorStop(0, corAlfa(col, 0.4 * k)); hg.addColorStop(0.65, corAlfa(col, 0.14 * k)); hg.addColorStop(1, corAlfa(col, 0));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath();
    s.piso.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = corAlfa(col, 0.38 * k); ctx.fill();
    ctx.strokeStyle = corAlfa(col, 0.9 * k); ctx.lineWidth = 2.5; ctx.stroke();
    // chegada: um losango que se abre a partir do piso no primeiro instante (a chegada com a força da saída)
    if (k0 > 0.55) {
      const abre = 1 + (1 - k0) * 1.6;
      const a = (k0 - 0.55) / 0.45;
      ctx.beginPath();
      s.piso.forEach(([x, y], i) => {
        const px = s.cx + (x - s.cx) * abre, py = s.cy + (y - s.cy) * abre;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = corAlfa(col, 0.8 * a); ctx.lineWidth = 3; ctx.stroke();
    }
  }
  ctx.restore();
}

/** Camada de CIMA (depois do quadro): sombra, aura, onda de memória, a arte, o clarão e os neurônios. */
export function desenharCerebroCortex(ctx: CanvasRenderingContext2D, L: LayoutCortex): void {
  const A = ANATOMIA;
  const { im, t, ox, oy, W, H, objW, pe, pDisco, pCentro, dpr } = L;
  const P = (u: number, v: number): [number, number] => [ox + u * W, oy + v * H];
  ctx.save();

  // sombra de contato sob o projetor (assenta o objeto no prédio)
  {
    const rw = objW * 0.36, rh = rw * 0.2;
    ctx.save();
    ctx.translate(pe[0], pe[1] - rh * 0.3); ctx.scale(1, rh / rw);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, rw);
    sg.addColorStop(0, corAlfa(INK, 0.2)); sg.addColorStop(1, corAlfa(INK, 0));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, rw, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // aura atrás do holograma: quase nada em repouso, acende no disparo (sempre na matiz da luz)
  {
    const k = Math.max(L.clarao, L.memoria * 0.6);
    const repouso = 0.04 + 0.02 * Math.sin(t * 0.0016);
    const R = objW * (0.5 + 0.1 * k);
    const col = L.claraoCol === BRANCO ? LUZ_HOLO : L.claraoCol;
    const ag = ctx.createRadialGradient(pCentro[0], pCentro[1], objW * 0.22, pCentro[0], pCentro[1], R);
    ag.addColorStop(0, corAlfa(col, repouso + 0.22 * k));
    ag.addColorStop(1, corAlfa(col, 0));
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.ellipse(pCentro[0], pCentro[1], R, R * 0.9, 0, 0, TAU); ctx.fill();
  }

  // onda de memória: sai do disco do projetor, achatada no plano dele, na cor da luz do holograma
  if (L.memoria > 0.01) {
    for (let o = 0; o < 2; o++) {
      const m = Math.max(0, L.memoria - o * 0.22);
      if (m <= 0.01) continue;
      const abre = 1 - m;
      const R = objW * (0.14 + abre * 0.62), banda = objW * 0.05;
      const ext = R + banda;
      ctx.save();
      ctx.translate(pDisco[0], pDisco[1]); ctx.scale(1, 0.3);
      const og = ctx.createRadialGradient(0, 0, 0, 0, 0, ext);
      const a = 0.5 * m * (o === 0 ? 1 : 0.6);
      og.addColorStop(Math.max(0, (R - banda) / ext), corAlfa(LUZ_HOLO, 0));
      og.addColorStop(R / ext, corAlfa(LUZ_HOLO, a));
      og.addColorStop(1, corAlfa(LUZ_HOLO, 0));
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, ext, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  // a arte
  desenharImagem(ctx, im, ox, oy, W, H, W * dpr);

  // clarão: a silhueta do holograma tingida por igual (o corpo do projetor fica de fora)
  if (L.clarao > 0.02) {
    const tc = tinta(im, L.claraoCol === BRANCO ? '#fff6f2' : L.claraoCol);
    if (tc) {
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, oy, W, A.fimHolograma * H); ctx.clip();
      ctx.globalAlpha = (L.claraoCol === BRANCO ? 0.26 : 0.3) * L.clarao;
      ctx.drawImage(tc, ox, oy, W, H);
      ctx.restore();
    }
  }

  // neurônios
  const NEU = A.neuronios;
  const nn = NEU.length;
  const rBase = Math.max(5, objW * 0.06);
  // repouso: uma ou duas luzinhas cintilam devagar (o cérebro nunca parece desligado)
  for (let i = 0; i < nn; i++) {
    const fase = Math.sin(t * 0.0021 + i * 2.39);
    if (fase > 0.78) {
      const [x, y] = P(NEU[i][0], NEU[i][1]);
      brilho(ctx, x, y, rBase * 0.95, RED, ((fase - 0.78) / 0.22) * 0.55);
    }
  }
  const grupo = (semente: number, qtd: number) => {
    const s = Math.abs(Math.floor(semente * 7.31)) % nn;
    return Array.from({ length: qtd }, (_, j) => (s + j * 7) % nn);
  };
  const corDaLuz = (c: string) => (c === BRANCO ? '#ffd9cc' : c);
  // disparos: cada evento acende um grupo de neurônios (escolhido pelo instante do evento)
  for (const a of L.acesos) {
    if (a.forca < 0.02) continue;
    const ids = grupo(a.t0, a.tipo === 'memoria' ? 6 : 3);
    ids.forEach((i, j) => {
      const [x, y] = P(NEU[i][0], NEU[i][1]);
      const k = a.forca * (0.88 + 0.12 * Math.sin(t * 0.03 + i)) * (j === 0 ? 1 : 0.7);
      brilho(ctx, x, y, rBase * (1 + 1.2 * k), corDaLuz(luzDo(a.tipo)), k);
    });
  }
  // a luz desce do neurônio principal até o disco do projetor
  for (const d of L.descidas) {
    const i = grupo(d.semente, 1)[0];
    const [nx, ny] = P(NEU[i][0], NEU[i][1]);
    const f = d.fase * d.fase * (3 - 2 * d.fase); // suaviza a largada e a chegada
    brilho(ctx, nx + (pDisco[0] - nx) * f, ny + (pDisco[1] - ny) * f, rBase * 1.1, corDaLuz(d.col), 0.85);
  }
  // o disco do projetor acende quando a luz chega e manda o pulso para o fio
  if (L.disco > 0.01) brilho(ctx, pDisco[0], pDisco[1], objW * 0.2, corDaLuz(L.discoCol), L.disco);

  ctx.restore();
}
